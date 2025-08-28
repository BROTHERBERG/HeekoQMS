import { z } from 'zod';
import { Response } from 'express';

// HTML sanitization
export function sanitizeHtml(input: string): string {
  if (!input || typeof input !== 'string') return '';
  
  return input
    // Remove potential XSS vectors
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '')
    .replace(/<embed\b[^<]*(?:(?!<\/embed>)<[^<]*)*<\/embed>/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/vbscript:/gi, '')
    .replace(/on\w+\s*=\s*["'][^"']*["']/gi, '') // Remove event handlers with quotes
    .replace(/on\w+\s*=[^>\s]+/gi, '') // Remove event handlers without quotes
    // Remove SQL injection attempts
    .replace(/('|(\\%27)|(\\')|(\\%2527))/gi, '')
    .replace(/("|(\\\%22)|(\\\"))/gi, '')
    .replace(/(\;|\|\||&&|\|)/gi, '')
    // Trim and normalize whitespace
    .trim()
    .replace(/\s+/g, ' ');
}

// SQL injection prevention for search terms
export function sanitizeSqlString(input: string): string {
  if (!input || typeof input !== 'string') return '';
  
  return input
    .replace(/'/g, "''") // Escape single quotes
    .replace(/;/g, '') // Remove semicolons
    .replace(/--/g, '') // Remove SQL comments
    .replace(/\/\*/g, '') // Remove block comment start
    .replace(/\*\//g, '') // Remove block comment end
    .replace(/\bUNION\b/gi, '')
    .replace(/\bSELECT\b/gi, '')
    .replace(/\bINSERT\b/gi, '')
    .replace(/\bUPDATE\b/gi, '')
    .replace(/\bDELETE\b/gi, '')
    .replace(/\bDROP\b/gi, '')
    .replace(/\bCREATE\b/gi, '')
    .replace(/\bALTER\b/gi, '')
    .replace(/\bFROM\b/gi, '')
    .trim();
}

// File path sanitization
export function sanitizeFilePath(input: string): string {
  if (!input || typeof input !== 'string') return '';
  
  return input
    .replace(/\.\./g, '') // Remove directory traversal
    .replace(/[<>:"|?*]/g, '') // Remove invalid filename characters
    .replace(/\0/g, '') // Remove null bytes
    .replace(/^\/+/, '') // Remove leading slashes
    .trim();
}

// URL sanitization
export function sanitizeUrl(input: string): string {
  if (!input || typeof input !== 'string') return '';
  
  try {
    const url = new URL(input);
    
    // Only allow safe protocols
    if (!['http:', 'https:', 'mailto:'].includes(url.protocol)) {
      return '';
    }
    
    return url.toString();
  } catch {
    return '';
  }
}

// Enhanced Zod schemas with sanitization
export const createSanitizedStringSchema = (options?: {
  min?: number;
  max?: number;
  allowHtml?: boolean;
  allowUrls?: boolean;
}) => {
  const { min = 0, max = 10000, allowHtml = false, allowUrls = false } = options || {};
  
  return z.string()
    .min(min)
    .max(max)
    .transform((val) => {
      if (!allowHtml) {
        val = sanitizeHtml(val);
      }
      if (allowUrls) {
        // For fields that might contain URLs, validate them
        const urlPattern = /(https?:\/\/[^\s]+)/g;
        val = val.replace(urlPattern, (match) => sanitizeUrl(match) || '');
      }
      return val;
    });
};

// Email validation with sanitization
export const emailSchema = z.string()
  .email('Invalid email address')
  .max(254) // RFC 5321 limit
  .transform((val) => val.toLowerCase().trim());

// File upload validation
export const fileUploadSchema = z.object({
  filename: z.string()
    .max(255)
    .transform(sanitizeFilePath)
    .refine((val) => val.length > 0, 'Invalid filename'),
  mimetype: z.string()
    .refine((type) => {
      const allowedTypes = [
        'image/jpeg',
        'image/png',
        'image/gif',
        'application/pdf',
        'text/plain',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ];
      return allowedTypes.includes(type);
    }, 'File type not allowed'),
  size: z.number()
    .max(10 * 1024 * 1024) // 10MB limit
});

// Date validation
export const dateSchema = z.union([
  z.string().datetime(),
  z.string().date(),
  z.date()
]).transform((val) => {
  if (typeof val === 'string') {
    const date = new Date(val);
    if (isNaN(date.getTime())) {
      throw new Error('Invalid date');
    }
    return date;
  }
  return val;
});

// Enhanced risk register validation
export const enhancedRiskRegisterSchema = z.object({
  title: createSanitizedStringSchema({ min: 1, max: 200 }),
  hazard: createSanitizedStringSchema({ max: 2000 }).optional(),
  situation: createSanitizedStringSchema({ max: 2000 }).optional(),
  harm: createSanitizedStringSchema({ max: 2000 }).optional(),
  severity: z.enum(['S1', 'S2', 'S3', 'S4', 'S5']),
  probability: z.enum(['P1', 'P2', 'P3', 'P4', 'P5']),
  mitigations: createSanitizedStringSchema({ max: 5000 }).optional(),
  verificationEvidence: createSanitizedStringSchema({ max: 500, allowUrls: true }).optional(),
  residualSeverity: z.enum(['S1', 'S2', 'S3', 'S4', 'S5']).optional(),
  residualProbability: z.enum(['P1', 'P2', 'P3', 'P4', 'P5']).optional(),
  acceptable: z.boolean().default(false),
  status: z.enum(['Open', 'Mitigated', 'Verified', 'Closed']).default('Open'),
});

// Validation middleware
export function validateBody<T>(schema: z.ZodSchema<T>) {
  return (req: any, res: Response, next: any) => {
    try {
      const validatedData = schema.parse(req.body);
      req.validatedData = validatedData;
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          message: 'Validation failed',
          errors: error.errors.map(err => ({
            field: err.path.join('.'),
            message: err.message,
            code: err.code
          }))
        });
      }
      
      console.error('Validation error:', error);
      return res.status(500).json({
        message: 'Internal validation error'
      });
    }
  };
}

// Query parameter validation
export function validateQuery<T>(schema: z.ZodSchema<T>) {
  return (req: any, res: Response, next: any) => {
    try {
      const validatedQuery = schema.parse(req.query);
      req.validatedQuery = validatedQuery;
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          message: 'Invalid query parameters',
          errors: error.errors.map(err => ({
            field: err.path.join('.'),
            message: err.message
          }))
        });
      }
      
      return res.status(500).json({
        message: 'Internal validation error'
      });
    }
  };
}

// Search query validation
export const searchQuerySchema = z.object({
  q: z.string()
    .max(100)
    .transform(sanitizeSqlString)
    .optional(),
  page: z.string()
    .regex(/^\d+$/, 'Page must be a number')
    .transform(Number)
    .pipe(z.number().min(1).max(1000))
    .default('1'),
  limit: z.string()
    .regex(/^\d+$/, 'Limit must be a number')
    .transform(Number)
    .pipe(z.number().min(1).max(100))
    .default('10'),
  sort: z.string()
    .regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/, 'Invalid sort field')
    .optional(),
  order: z.enum(['asc', 'desc'])
    .default('desc')
});

// Rate limiting validation
export const rateLimitSchema = z.object({
  windowMs: z.number().min(1000).max(24 * 60 * 60 * 1000), // 1 second to 24 hours
  maxRequests: z.number().min(1).max(10000),
  skipSuccessfulRequests: z.boolean().default(false),
  skipFailedRequests: z.boolean().default(false)
});

// Content Security Policy validation
export function validateContentSecurityPolicy(req: any, res: Response, next: any) {
  // Set security headers
  res.setHeader('Content-Security-Policy', 
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com; " +
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src 'self' https://fonts.gstatic.com; " +
    "img-src 'self' data: https:; " +
    "connect-src 'self' https:; " +
    "frame-ancestors 'none';"
  );
  
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  
  next();
}