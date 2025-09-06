import cors from 'cors';
import { env, getAllowedOrigins, isProduction, isDevelopment } from '../env';

/**
 * CORS Configuration for Heeko QMS
 * Implements secure cross-origin resource sharing policies
 */

// Get allowed origins based on environment
const allowedOrigins = getAllowedOrigins();

// CORS options
const corsOptions: cors.CorsOptions = {
  // Dynamic origin validation
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl requests) in development
    if (!origin && isDevelopment()) {
      return callback(null, true);
    }
    
    // Check if origin is in allowed list
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      console.warn(`🚫 CORS blocked origin: ${origin}`);
      callback(new Error(`Origin ${origin} not allowed by CORS policy`), false);
    }
  },
  
  // Allow credentials (cookies, authorization headers)
  credentials: true,
  
  // Allowed HTTP methods
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  
  // Allowed headers
  allowedHeaders: [
    'Origin',
    'X-Requested-With',
    'Content-Type',
    'Accept',
    'Authorization',
    'X-CSRF-Token',
    'X-Request-ID',
    'Cache-Control',
  ],
  
  // Headers exposed to the client
  exposedHeaders: [
    'X-Request-ID',
    'X-Response-Time',
    'X-RateLimit-Limit',
    'X-RateLimit-Remaining',
    'X-RateLimit-Reset',
  ],
  
  // Preflight cache duration
  maxAge: isProduction() ? 86400 : 3600, // 24 hours in prod, 1 hour in dev
  
  // Handle preflight requests
  preflightContinue: false,
  optionsSuccessStatus: 204, // For legacy browser support
};

// Export configured CORS middleware
export const corsMiddleware = cors(corsOptions);

/**
 * Security headers for CORS preflight
 * Additional security for OPTIONS requests
 */
export function corsSecurityHeaders(req: any, res: any, next: any) {
  // Add security headers for preflight requests
  if (req.method === 'OPTIONS') {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    
    // Strict CORS for production
    if (isProduction()) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    }
  }
  
  next();
}

/**
 * Log CORS information for debugging
 */
export function logCorsConfig() {
  console.log('🌐 CORS Configuration:');
  console.log(`  • Allowed Origins: ${allowedOrigins.join(', ')}`);
  console.log(`  • Credentials Allowed: ${corsOptions.credentials}`);
  console.log(`  • Methods: ${corsOptions.methods?.join(', ')}`);
  console.log(`  • Max Age: ${corsOptions.maxAge}s`);
  console.log(`  • Production Mode: ${isProduction()}`);
}