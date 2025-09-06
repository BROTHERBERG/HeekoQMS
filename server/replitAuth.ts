import * as client from "openid-client";
import { Strategy, type VerifyFunction } from "openid-client/passport";

import passport from "passport";
import session from "express-session";
import type { Express, RequestHandler } from "express";
import memoize from "memoizee";
import connectPg from "connect-pg-simple";
import { storage } from "./storage";
import { env, isDemoMode, isProduction } from "./env";
import crypto from "crypto";

// Validate authentication configuration at startup
if (!isDemoMode() && !env.REPLIT_DOMAINS && !env.NEXT_PUBLIC_SUPABASE_URL) {
  throw new Error("Authentication not configured: Either set DEMO_MODE=true, configure Replit OIDC, or configure Supabase");
}

const getOidcConfig = memoize(
  async () => {
    return await client.discovery(
      new URL(env.ISSUER_URL ?? "https://replit.com/oidc"),
      env.REPL_ID!
    );
  },
  { maxAge: 3600 * 1000 }
);

// Generate session rotation token
function generateSessionRotationToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtl,
    tableName: "sessions",
  });
  return session({
    secret: env.SESSION_SECRET,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    name: 'heeko-qms-session', // Custom session name
    cookie: {
      httpOnly: true,
      secure: isProduction(), // Only secure in production
      sameSite: 'lax', // CSRF protection
      maxAge: sessionTtl,
    },
    rolling: true, // Reset expiry on activity
  });
}

function updateUserSession(
  user: any,
  tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers
) {
  user.claims = tokens.claims();
  user.access_token = tokens.access_token;
  user.refresh_token = tokens.refresh_token;
  user.expires_at = user.claims?.exp;
  user.sessionRotationToken = generateSessionRotationToken(); // Add session rotation
}

async function upsertUser(
  claims: any,
) {
  await storage.upsertUser({
    id: claims["sub"],
    email: claims["email"],
    firstName: claims["first_name"],
    lastName: claims["last_name"],
    profileImageUrl: claims["profile_image_url"],
  });
}

export async function setupAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getSession());
  app.use(passport.initialize());
  app.use(passport.session());

  const config = await getOidcConfig();

  const verify: VerifyFunction = async (
    tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers,
    verified: passport.AuthenticateCallback
  ) => {
    const user = {};
    updateUserSession(user, tokens);
    await upsertUser(tokens.claims());
    verified(null, user);
  };

  if (!env.REPLIT_DOMAINS) {
    console.warn('⚠️  Replit OIDC not configured, skipping OIDC setup');
    return;
  }

  for (const domain of env.REPLIT_DOMAINS.split(",")) {
    const strategy = new Strategy(
      {
        name: `replitauth:${domain}`,
        config,
        scope: "openid email profile offline_access",
        callbackURL: `https://${domain}/api/callback`,
      },
      verify,
    );
    passport.use(strategy);
  }

  passport.serializeUser((user: Express.User, cb) => cb(null, user));
  passport.deserializeUser((user: Express.User, cb) => cb(null, user));

  app.get("/api/login", (req, res, next) => {
    passport.authenticate(`replitauth:${req.hostname}`, {
      prompt: "login consent",
      scope: ["openid", "email", "profile", "offline_access"],
    })(req, res, next);
  });

  app.get("/api/callback", (req, res, next) => {
    passport.authenticate(`replitauth:${req.hostname}`, {
      successReturnToOrRedirect: "/",
      failureRedirect: "/api/login",
    })(req, res, next);
  });

  app.get("/api/logout", (req, res) => {
    const sessionId = req.sessionID;
    req.logout(() => {
      // Destroy session completely
      req.session.destroy((err) => {
        if (err) {
          console.error('Error destroying session:', err);
        }
        
        // Clear session cookie
        res.clearCookie('heeko-qms-session');
        
        if (env.REPLIT_DOMAINS) {
          res.redirect(
            client.buildEndSessionUrl(config, {
              client_id: env.REPL_ID!,
              post_logout_redirect_uri: `${req.protocol}://${req.hostname}`,
            }).href
          );
        } else {
          res.redirect('/');
        }
      });
    });
  });
}

export const isAuthenticated: RequestHandler = async (req, res, next) => {
  // CRITICAL SECURITY FIX: Only allow demo mode if explicitly enabled
  if (isDemoMode()) {
    console.warn('⚠️  Running in DEMO MODE - authentication bypassed');
    
    // Mock user for demo with limited permissions
    req.user = {
      claims: {
        sub: 'demo-user-123',
        email: 'demo@heeko.app',
        first_name: 'Demo',
        last_name: 'User'
      }
    };
    return next();
  }

  // Production authentication required
  if (isProduction() && (!env.REPLIT_DOMAINS && !env.NEXT_PUBLIC_SUPABASE_URL)) {
    console.error('🚨 CRITICAL: No authentication configured in production!');
    return res.status(500).json({ 
      message: "Authentication not configured",
      error: "Server configuration error" 
    });
  }

  const user = req.user as any;

  if (!req.isAuthenticated() || !user?.expires_at) {
    return res.status(401).json({ 
      message: "Unauthorized",
      code: "AUTH_REQUIRED" 
    });
  }

  const now = Math.floor(Date.now() / 1000);
  if (now <= user.expires_at) {
    return next();
  }

  // Token expired, try to refresh
  const refreshToken = user.refresh_token;
  if (!refreshToken) {
    return res.status(401).json({ 
      message: "Session expired",
      code: "TOKEN_EXPIRED" 
    });
  }

  try {
    const config = await getOidcConfig();
    const tokenResponse = await client.refreshTokenGrant(config, refreshToken);
    updateUserSession(user, tokenResponse);
    
    // Regenerate session ID after token refresh for security
    req.session.regenerate((err) => {
      if (err) {
        console.error('Error regenerating session:', err);
      }
      return next();
    });
  } catch (error) {
    console.error('Token refresh failed:', error);
    return res.status(401).json({ 
      message: "Authentication failed",
      code: "REFRESH_FAILED" 
    });
  }
};
