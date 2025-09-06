import helmet from 'helmet';
import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { env, isProduction, isDevelopment } from '../env';

// Nonce storage for CSP
const nonceStore = new Map<string, string>();

/**
 * Generate CSP nonce for inline scripts/styles
 */
export function generateNonce(req: Request): string {
  const requestId = req.requestId || 'fallback';
  
  if (nonceStore.has(requestId)) {
    return nonceStore.get(requestId)!;
  }
  
  const nonce = crypto.randomBytes(16).toString('base64');
  nonceStore.set(requestId, nonce);
  
  // Clean up old nonces (prevent memory leak)
  if (nonceStore.size > 1000) {
    const firstKey = nonceStore.keys().next().value;
    nonceStore.delete(firstKey);
  }
  
  return nonce;
}

/**
 * Nonce middleware
 */
export function nonceMiddleware(req: Request, res: Response, next: NextFunction): void {
  const nonce = generateNonce(req);
  (req as any).nonce = nonce;
  res.locals.nonce = nonce;
  next();
}

/**
 * Content Security Policy configuration
 */
function getCSPDirectives(nonce: string) {
  const baseDirectives = {
    defaultSrc: ["'self'"],
    scriptSrc: [
      "'self'",
      `'nonce-${nonce}'`,
      ...(isDevelopment() ? ["'unsafe-eval'"] : []),
      'https://www.googletagmanager.com',
      'https://www.google-analytics.com',
    ],
    styleSrc: [
      "'self'",
      `'nonce-${nonce}'`,
      "'unsafe-inline'",
      'https://fonts.googleapis.com',
    ],
    fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
    imgSrc: [
      "'self'",
      'data:',
      'https:',
      ...(isDevelopment() ? ['http://localhost:*'] : []),
    ],
    connectSrc: [
      "'self'",
      'https://api.heeko.app',
      'https://*.supabase.co',
      'https://*.sentry.io',
      ...(isDevelopment() ? [
        'http://localhost:*',
        'ws://localhost:*',
        'wss://localhost:*'
      ] : []),
    ],
    mediaSrc: ["'self'", 'data:'],
    objectSrc: ["'none'"],
    frameSrc: ["'none'"],
    frameAncestors: ["'none'"],
    formAction: ["'self'"],
    baseUri: ["'self'"],
    ...(isProduction() ? { upgradeInsecureRequests: [] } : {}),
  };
  
  return baseDirectives;
}

/**
 * Helmet configuration
 */
export function createHelmetConfig(req: Request): helmet.HelmetOptions {
  const nonce = (req as any).nonce || generateNonce(req);
  
  return {
    contentSecurityPolicy: {
      directives: getCSPDirectives(nonce),
      reportOnly: isDevelopment(),
    },
    dnsPrefetchControl: { allow: false },
    frameguard: { action: 'deny' },
    hidePoweredBy: true,
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true
    },
    ieNoOpen: true,
    noSniff: true,
    originAgentCluster: true,
    permittedCrossDomainPolicies: { permittedPolicies: "none" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    crossOriginEmbedderPolicy: { policy: "credentialless" },
    crossOriginOpenerPolicy: { policy: "same-origin" },
    crossOriginResourcePolicy: { policy: "same-origin" },
    xssFilter: true,
  };
}

/**
 * Dynamic Helmet middleware
 */
export function helmetMiddleware(req: Request, res: Response, next: NextFunction): void {
  const helmetConfig = createHelmetConfig(req);
  helmet(helmetConfig)(req, res, next);
}

/**
 * Additional security headers middleware
 */
export function additionalSecurityHeaders(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Server', 'Heeko-QMS');
  res.setHeader('Permissions-Policy', [
    'accelerometer=()',
    'camera=()',
    'geolocation=()',
    'gyroscope=()',
    'magnetometer=()',
    'microphone=()',
    'payment=()',
    'usb=()'
  ].join(', '));
  
  res.setHeader('Timing-Allow-Origin', "'self'");
  
  if (req.path === '/api/logout') {
    res.setHeader('Clear-Site-Data', '"cache", "cookies", "storage"');
  }
  
  next();
}

/**
 * Security audit middleware
 */
export function securityAuditMiddleware(req: Request, res: Response, next: NextFunction): void {
  const suspiciousPatterns = [
    /\bunion\b.*\bselect\b/i,
    /\bor\b.*\b1=1\b/i,
    /<script/i,
    /javascript:/i,
    /\.\.\//,
    /\0/,
    /\bexec\b/i,
    /\beval\b/i,
  ];
  
  const fullUrl = req.originalUrl || req.url;
  const bodyString = JSON.stringify(req.body || {});
  const queryString = JSON.stringify(req.query || {});
  
  const isSuspicious = suspiciousPatterns.some(pattern => 
    pattern.test(fullUrl) || pattern.test(bodyString) || pattern.test(queryString)
  );
  
  if (isSuspicious) {
    const suspiciousData = {
      requestId: req.requestId,
      ip: req.ip,
      method: req.method,
      url: fullUrl,
      userAgent: req.headers['user-agent'],
      referer: req.headers.referer,
      timestamp: new Date().toISOString()
    };
    
    console.warn('🚨 SECURITY: Suspicious request detected:', suspiciousData);
  }
  
  next();
}

/**
 * Log security configuration
 */
export function logSecurityConfig(): void {
  console.log('🛡️  Security Configuration:');
  console.log(`  • Environment: ${env.NODE_ENV}`);
  console.log(`  • CSP: ${isProduction() ? 'Enforced' : 'Report-Only'}`);
  console.log(`  • HSTS: ${isProduction() ? 'Enabled' : 'Disabled'}`);
  console.log('  • Frame Protection: Deny');
  console.log('  • XSS Protection: Enabled');
  console.log('  • MIME Sniffing: Disabled');
  console.log('  • Referrer Policy: strict-origin-when-cross-origin');
}