import rateLimit from 'express-rate-limit';
import { Request, Response, NextFunction } from 'express';

// Rate limiting configurations
export const createRateLimit = (windowMs: number, max: number, message?: string) => {
  return rateLimit({
    windowMs,
    max,
    message: message || 'Too many requests from this IP, please try again later',
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req: Request, res: Response) => {
      console.warn(`Rate limit exceeded for IP: ${req.ip}, Path: ${req.path}`);
      res.status(429).json({
        error: 'Too Many Requests',
        message: 'Rate limit exceeded. Please try again later.',
        retryAfter: Math.ceil(windowMs / 1000)
      });
    },
    skip: (req: Request) => {
      // Skip rate limiting for health checks
      return req.path === '/health' || req.path === '/api/health';
    }
  });
};

// Different rate limits for different routes
export const generalRateLimit = createRateLimit(
  15 * 60 * 1000, // 15 minutes
  100, // 100 requests per window
  'Too many requests, please try again later'
);

export const authRateLimit = createRateLimit(
  15 * 60 * 1000, // 15 minutes
  10, // 10 login attempts per window
  'Too many authentication attempts, please try again later'
);

export const apiRateLimit = createRateLimit(
  1 * 60 * 1000, // 1 minute
  60, // 60 requests per minute
  'API rate limit exceeded'
);

export const uploadRateLimit = createRateLimit(
  60 * 60 * 1000, // 1 hour
  10, // 10 uploads per hour
  'Upload rate limit exceeded'
);

// CSRF protection middleware
export function csrfProtection(req: Request, res: Response, next: NextFunction) {
  // Skip CSRF for GET requests and API endpoints that don't modify data
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return next();
  }

  const token = req.headers['x-csrf-token'] as string;
  const sessionToken = req.session?.csrfToken;

  if (!sessionToken) {
    // Generate CSRF token if not exists
    const csrfToken = generateSecureToken();
    if (req.session) {
      req.session.csrfToken = csrfToken;
    }
    
    return res.status(403).json({
      error: 'CSRF Token Missing',
      message: 'CSRF token is required for this request',
      csrfToken
    });
  }

  if (!token || token !== sessionToken) {
    console.warn(`CSRF token mismatch for IP: ${req.ip}, Path: ${req.path}`);
    return res.status(403).json({
      error: 'CSRF Token Invalid',
      message: 'Invalid CSRF token'
    });
  }

  next();
}

// Generate secure random token
function generateSecureToken(): string {
  const crypto = require('crypto');
  return crypto.randomBytes(32).toString('hex');
}

// Input sanitization middleware
export function sanitizeInput(req: Request, res: Response, next: NextFunction) {
  // Sanitize query parameters
  if (req.query) {
    for (const key in req.query) {
      if (typeof req.query[key] === 'string') {
        req.query[key] = (req.query[key] as string)
          .replace(/[<>]/g, '') // Remove potential XSS
          .trim();
      }
    }
  }

  // Sanitize request body
  if (req.body && typeof req.body === 'object') {
    sanitizeObject(req.body);
  }

  next();
}

function sanitizeObject(obj: any): void {
  for (const key in obj) {
    if (typeof obj[key] === 'string') {
      // Basic XSS prevention
      obj[key] = obj[key]
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/javascript:/gi, '')
        .replace(/on\w+\s*=/gi, '');
    } else if (typeof obj[key] === 'object' && obj[key] !== null) {
      sanitizeObject(obj[key]);
    }
  }
}

// Request size limiting
export function limitRequestSize(maxSize: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const contentLength = parseInt(req.headers['content-length'] || '0');
    
    if (contentLength > maxSize) {
      return res.status(413).json({
        error: 'Payload Too Large',
        message: `Request body too large. Maximum size is ${maxSize} bytes`
      });
    }
    
    next();
  };
}

// IP whitelist middleware (for admin operations)
export function ipWhitelist(allowedIPs: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const clientIP = req.ip || req.connection.remoteAddress;
    
    if (!clientIP || !allowedIPs.includes(clientIP)) {
      console.warn(`Access denied for IP: ${clientIP}, Path: ${req.path}`);
      return res.status(403).json({
        error: 'Access Denied',
        message: 'Your IP address is not authorized to access this resource'
      });
    }
    
    next();
  };
}

// Security headers middleware
export function securityHeaders(req: Request, res: Response, next: NextFunction) {
  // Content Security Policy
  res.setHeader('Content-Security-Policy', 
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com; " +
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src 'self' https://fonts.gstatic.com; " +
    "img-src 'self' data: https:; " +
    "connect-src 'self' https:; " +
    "frame-ancestors 'none';"
  );
  
  // Prevent MIME type sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');
  
  // Prevent clickjacking
  res.setHeader('X-Frame-Options', 'DENY');
  
  // Enable XSS protection
  res.setHeader('X-XSS-Protection', '1; mode=block');
  
  // Force HTTPS
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  
  // Prevent information disclosure
  res.removeHeader('X-Powered-By');
  res.setHeader('Server', 'Heeko-QMS');
  
  // Referrer policy
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // Permissions policy
  res.setHeader('Permissions-Policy', 
    'camera=(), microphone=(), geolocation=(), interest-cohort=()');
  
  next();
}

// Request logging middleware for security monitoring
export function securityLogger(req: Request, res: Response, next: NextFunction) {
  const startTime = Date.now();
  
  // Log suspicious patterns
  const suspiciousPatterns = [
    /\bunion\b.*\bselect\b/i,
    /\bor\b.*\b1=1\b/i,
    /<script/i,
    /javascript:/i,
    /\.\.\//,
    /\0/,
    /\bexec\b/i,
    /\beval\b/i
  ];
  
  const requestData = {
    ip: req.ip,
    method: req.method,
    url: req.url,
    userAgent: req.headers['user-agent'],
    referer: req.headers.referer,
    timestamp: new Date().toISOString()
  };
  
  // Check for suspicious patterns in URL and body
  const fullUrl = req.originalUrl || req.url;
  const bodyString = JSON.stringify(req.body || {});
  
  const isSuspicious = suspiciousPatterns.some(pattern => 
    pattern.test(fullUrl) || pattern.test(bodyString)
  );
  
  if (isSuspicious) {
    console.warn('🚨 Suspicious request detected:', requestData);
    
    // Could send alert to monitoring system here
    // alertingService.sendSecurityAlert('Suspicious request detected', requestData);
  }
  
  // Log response
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    
    if (res.statusCode >= 400) {
      console.warn(`⚠️  HTTP ${res.statusCode} - ${req.method} ${req.url} - ${duration}ms - IP: ${req.ip}`);
    }
  });
  
  next();
}

// File upload security
export function secureFileUpload(req: Request, res: Response, next: NextFunction) {
  // Check file type from headers
  const contentType = req.headers['content-type'];
  
  if (contentType && contentType.includes('multipart/form-data')) {
    // Additional file upload security checks would go here
    // For now, we'll add basic validation
    
    const maxFileSize = 10 * 1024 * 1024; // 10MB
    const contentLength = parseInt(req.headers['content-length'] || '0');
    
    if (contentLength > maxFileSize) {
      return res.status(413).json({
        error: 'File Too Large',
        message: 'File size exceeds maximum allowed size of 10MB'
      });
    }
  }
  
  next();
}

// Database connection security
export function validateDatabaseConnection() {
  const dbUrl = process.env.DATABASE_URL;
  
  if (!dbUrl) {
    throw new Error('DATABASE_URL is required');
  }
  
  // Validate SSL in production
  if (process.env.NODE_ENV === 'production' && !dbUrl.includes('sslmode=require')) {
    console.warn('⚠️  Database connection should use SSL in production');
  }
  
  return true;
}