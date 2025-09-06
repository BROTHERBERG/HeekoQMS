import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

// Extend Express Request interface to include requestId
declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

/**
 * Request ID middleware
 * Generates a unique ID for each request to enable request tracing
 * across logs, errors, and responses
 */
export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  // Check if request ID already exists in headers (from load balancer, proxy, etc.)
  let requestId = req.headers['x-request-id'] as string;
  
  // Generate new request ID if not provided
  if (!requestId) {
    requestId = generateRequestId();
  }
  
  // Attach to request object
  req.requestId = requestId;
  
  // Add to response headers for client-side debugging
  res.setHeader('X-Request-ID', requestId);
  
  next();
}

/**
 * Generate a unique request ID
 * Format: timestamp-random (e.g., "1640995200000-a1b2c3d4")
 */
function generateRequestId(): string {
  const timestamp = Date.now();
  const random = crypto.randomBytes(4).toString('hex');
  return `${timestamp}-${random}`;
}

/**
 * Get request ID from request object
 * Helper function for use in other parts of the application
 */
export function getRequestId(req: Request): string {
  return req.requestId || 'unknown';
}

/**
 * Request tracing helper
 * Creates a context object with request ID and other metadata
 */
export function createRequestContext(req: Request) {
  return {
    requestId: getRequestId(req),
    method: req.method,
    path: req.path,
    ip: req.ip,
    userAgent: req.headers['user-agent'],
    userId: (req.user as any)?.claims?.sub,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Performance timing middleware
 * Tracks request duration and adds timing headers
 */
export function performanceTimingMiddleware(req: Request, res: Response, next: NextFunction): void {
  const startTime = process.hrtime.bigint();
  
  // Add timing headers
  res.on('finish', () => {
    const endTime = process.hrtime.bigint();
    const duration = Number(endTime - startTime) / 1000000; // Convert to milliseconds
    
    // Add timing headers
    res.setHeader('X-Response-Time', `${duration.toFixed(2)}ms`);
    res.setHeader('X-Request-ID', getRequestId(req));
    
    // Log slow requests
    if (duration > 1000) {
      console.warn(`🐌 Slow request detected: ${req.method} ${req.path} - ${duration.toFixed(2)}ms [${getRequestId(req)}]`);
    }
  });
  
  next();
}