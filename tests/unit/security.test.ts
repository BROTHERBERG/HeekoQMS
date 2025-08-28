import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRateLimit } from '../../server/security';

// Mock express-rate-limit
vi.mock('express-rate-limit', () => ({
  default: vi.fn((options) => {
    return (req: any, res: any, next: any) => {
      // Simple mock implementation
      const now = Date.now();
      const windowMs = options.windowMs;
      const max = options.max;
      
      // Mock rate limit logic
      if (!req.rateLimit) {
        req.rateLimit = { count: 0, resetTime: now + windowMs };
      }
      
      if (now > req.rateLimit.resetTime) {
        req.rateLimit = { count: 0, resetTime: now + windowMs };
      }
      
      req.rateLimit.count++;
      
      if (req.rateLimit.count > max) {
        if (options.handler) {
          return options.handler(req, res);
        }
        return res.status(429).json({ error: 'Too Many Requests' });
      }
      
      next();
    };
  })
}));

describe('Security Middleware', () => {
  describe('Rate Limiting', () => {
    let mockReq: any;
    let mockRes: any;
    let mockNext: any;

    beforeEach(() => {
      mockReq = {
        ip: '127.0.0.1',
        path: '/api/test',
        rateLimit: null
      };
      mockRes = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis()
      };
      mockNext = vi.fn();
    });

    it('should allow requests within rate limit', () => {
      const rateLimiter = createRateLimit(60000, 10); // 10 requests per minute
      
      // First request should pass
      rateLimiter(mockReq, mockRes, mockNext);
      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalledWith(429);
    });

    it('should block requests exceeding rate limit', () => {
      const rateLimiter = createRateLimit(60000, 1); // 1 request per minute
      
      // First request should pass
      rateLimiter(mockReq, mockRes, mockNext);
      expect(mockNext).toHaveBeenCalledTimes(1);
      
      // Second request should be blocked
      mockNext.mockClear();
      rateLimiter(mockReq, mockRes, mockNext);
      expect(mockRes.status).toHaveBeenCalledWith(429);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should skip rate limiting for health checks', () => {
      const rateLimiter = createRateLimit(60000, 1);
      mockReq.path = '/health';
      
      // Health check should always pass
      rateLimiter(mockReq, mockRes, mockNext);
      expect(mockNext).toHaveBeenCalled();
      
      // Even after exceeding limit
      mockNext.mockClear();
      rateLimiter(mockReq, mockRes, mockNext);
      expect(mockNext).toHaveBeenCalled();
    });

    it('should return proper error response', () => {
      const rateLimiter = createRateLimit(60000, 0); // Block all requests
      
      rateLimiter(mockReq, mockRes, mockNext);
      
      expect(mockRes.status).toHaveBeenCalledWith(429);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Too Many Requests',
        message: 'Rate limit exceeded. Please try again later.',
        retryAfter: 60
      });
    });
  });

  describe('Input Sanitization', () => {
    it('should sanitize query parameters', async () => {
      const { sanitizeInput } = await import('../../server/security');
      
      const mockReq = {
        query: {
          search: '<script>alert("xss")</script>test',
          page: '1'
        },
        body: {}
      };
      const mockRes = {};
      const mockNext = vi.fn();
      
      sanitizeInput(mockReq as any, mockRes as any, mockNext);
      
      expect(mockReq.query.search).toBe('test');
      expect(mockNext).toHaveBeenCalled();
    });

    it('should sanitize request body', async () => {
      const { sanitizeInput } = await import('../../server/security');
      
      const mockReq = {
        query: {},
        body: {
          title: '<script>alert("xss")</script>Clean Title',
          description: 'Normal text with javascript:void(0) link'
        }
      };
      const mockRes = {};
      const mockNext = vi.fn();
      
      sanitizeInput(mockReq as any, mockRes as any, mockNext);
      
      expect(mockReq.body.title).not.toContain('<script>');
      expect(mockReq.body.title).toContain('Clean Title');
      expect(mockReq.body.description).not.toContain('javascript:');
      expect(mockNext).toHaveBeenCalled();
    });

    it('should handle nested objects', async () => {
      const { sanitizeInput } = await import('../../server/security');
      
      const mockReq = {
        query: {},
        body: {
          user: {
            name: '<img onerror="alert(1)" src=x>John',
            profile: {
              bio: 'Bio with <script>evil()</script> content'
            }
          }
        }
      };
      const mockRes = {};
      const mockNext = vi.fn();
      
      sanitizeInput(mockReq as any, mockRes as any, mockNext);
      
      expect(mockReq.body.user.name).not.toContain('onerror=');
      expect(mockReq.body.user.profile.bio).not.toContain('<script>');
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('Security Headers', () => {
    it('should set security headers', async () => {
      const { securityHeaders } = await import('../../server/security');
      
      const mockReq = {};
      const mockRes = {
        setHeader: vi.fn(),
        removeHeader: vi.fn()
      };
      const mockNext = vi.fn();
      
      securityHeaders(mockReq as any, mockRes as any, mockNext);
      
      // Check that important security headers are set
      expect(mockRes.setHeader).toHaveBeenCalledWith('Content-Security-Policy', expect.stringContaining('default-src'));
      expect(mockRes.setHeader).toHaveBeenCalledWith('X-Frame-Options', 'DENY');
      expect(mockRes.setHeader).toHaveBeenCalledWith('X-XSS-Protection', '1; mode=block');
      expect(mockRes.setHeader).toHaveBeenCalledWith('Strict-Transport-Security', expect.stringContaining('max-age='));
      expect(mockRes.setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
      expect(mockRes.removeHeader).toHaveBeenCalledWith('X-Powered-By');
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('Request Size Limiting', () => {
    it('should allow requests within size limit', async () => {
      const { limitRequestSize } = await import('../../server/security');
      const limiter = limitRequestSize(1024); // 1KB limit
      
      const mockReq = {
        headers: { 'content-length': '512' } // 512 bytes
      };
      const mockRes = {};
      const mockNext = vi.fn();
      
      limiter(mockReq as any, mockRes as any, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
    });

    it('should reject requests exceeding size limit', async () => {
      const { limitRequestSize } = await import('../../server/security');
      const limiter = limitRequestSize(1024); // 1KB limit
      
      const mockReq = {
        headers: { 'content-length': '2048' } // 2KB
      };
      const mockRes = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };
      const mockNext = vi.fn();
      
      limiter(mockReq as any, mockRes as any, mockNext);
      
      expect(mockRes.status).toHaveBeenCalledWith(413);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Payload Too Large',
        message: expect.stringContaining('1024 bytes')
      });
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('CSRF Protection', () => {
    it('should skip CSRF for safe methods', async () => {
      const { csrfProtection } = await import('../../server/security');
      
      const mockReq = { method: 'GET', session: {} };
      const mockRes = {};
      const mockNext = vi.fn();
      
      csrfProtection(mockReq as any, mockRes as any, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
    });

    it('should require CSRF token for unsafe methods', async () => {
      const { csrfProtection } = await import('../../server/security');
      
      const mockReq = { 
        method: 'POST', 
        headers: {},
        session: {}
      };
      const mockRes = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };
      const mockNext = vi.fn();
      
      csrfProtection(mockReq as any, mockRes as any, mockNext);
      
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'CSRF Token Missing'
        })
      );
    });
  });
});