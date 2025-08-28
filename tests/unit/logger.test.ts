import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';

// Mock fs module
vi.mock('fs', () => ({
  default: {
    existsSync: vi.fn(),
    mkdirSync: vi.fn(),
    appendFileSync: vi.fn(),
    statSync: vi.fn(),
    renameSync: vi.fn(),
    readdirSync: vi.fn(),
    unlinkSync: vi.fn()
  },
  existsSync: vi.fn(),
  mkdirSync: vi.fn(),
  appendFileSync: vi.fn(),
  statSync: vi.fn(),
  renameSync: vi.fn(),
  readdirSync: vi.fn(),
  unlinkSync: vi.fn()
}));

// Mock fetch for monitoring integration
global.fetch = vi.fn();

describe('Logger', () => {
  let consoleErrorSpy: any;
  let consoleWarnSpy: any;
  let consoleInfoSpy: any;
  let consoleDebugSpy: any;

  beforeEach(() => {
    vi.clearAllMocks();
    
    // Setup fs mocks
    (fs.existsSync as any).mockReturnValue(true);
    (fs.mkdirSync as any).mockImplementation(() => {});
    (fs.appendFileSync as any).mockImplementation(() => {});
    
    // Spy on console methods
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    consoleInfoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    consoleDebugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
    consoleWarnSpy.mockRestore();
    consoleInfoSpy.mockRestore();
    consoleDebugSpy.mockRestore();
  });

  it('should create log directory if it does not exist', async () => {
    (fs.existsSync as any).mockReturnValue(false);
    
    // Import logger after mocking fs
    const { logger } = await import('../../server/logger');
    
    expect(fs.mkdirSync).toHaveBeenCalledWith(
      expect.stringContaining('logs'),
      { recursive: true }
    );
  });

  it('should log error messages with proper formatting', async () => {
    const { logger } = await import('../../server/logger');
    
    logger.error('Test error message', new Error('Test error'));
    
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('[ERROR]'),
      'Test error message',
      expect.any(Error)
    );
    
    expect(fs.appendFileSync).toHaveBeenCalledWith(
      expect.stringContaining('error.log'),
      expect.stringContaining('Test error message'),
      'utf8'
    );
  });

  it('should log warnings with context', async () => {
    const { logger } = await import('../../server/logger');
    
    logger.warn('Test warning', 'TEST_CONTEXT', { userId: '123' });
    
    expect(consoleWarnSpy).toHaveBeenCalledWith(
      expect.stringContaining('[WARN]'),
      'Test warning'
    );
    
    expect(fs.appendFileSync).toHaveBeenCalledWith(
      expect.stringContaining('app.log'),
      expect.stringContaining('TEST_CONTEXT'),
      'utf8'
    );
  });

  it('should log info messages', async () => {
    const { logger } = await import('../../server/logger');
    
    logger.info('Test info message');
    
    expect(consoleInfoSpy).toHaveBeenCalledWith(
      expect.stringContaining('[INFO]'),
      'Test info message'
    );
    
    expect(fs.appendFileSync).toHaveBeenCalledWith(
      expect.stringContaining('app.log'),
      expect.stringContaining('Test info message'),
      'utf8'
    );
  });

  it('should log debug messages in development', async () => {
    process.env.NODE_ENV = 'development';
    
    // Re-import logger to pick up environment change
    vi.resetModules();
    const { logger } = await import('../../server/logger');
    
    logger.debug('Test debug message');
    
    expect(consoleDebugSpy).toHaveBeenCalledWith(
      expect.stringContaining('[DEBUG]'),
      'Test debug message'
    );
    
    expect(fs.appendFileSync).toHaveBeenCalledWith(
      expect.stringContaining('debug.log'),
      expect.stringContaining('Test debug message'),
      'utf8'
    );
  });

  it('should log security events', async () => {
    const { logger } = await import('../../server/logger');
    
    logger.security('Suspicious activity detected', { ip: '192.168.1.1' });
    
    expect(consoleWarnSpy).toHaveBeenCalledWith(
      expect.stringContaining('[SECURITY]'),
      'Suspicious activity detected'
    );
    
    expect(fs.appendFileSync).toHaveBeenCalledWith(
      expect.stringContaining('security.log'),
      expect.stringContaining('Suspicious activity detected'),
      'utf8'
    );
  });

  it('should log audit events', async () => {
    const { logger } = await import('../../server/logger');
    
    logger.audit('CREATE', 'user123', 'risk', 'risk456');
    
    expect(consoleInfoSpy).toHaveBeenCalledWith(
      expect.stringContaining('[AUDIT]'),
      expect.stringContaining('CREATE risk:risk456')
    );
    
    expect(fs.appendFileSync).toHaveBeenCalledWith(
      expect.stringContaining('audit.log'),
      expect.stringContaining('CREATE'),
      'utf8'
    );
  });

  it('should log performance issues', async () => {
    const { logger } = await import('../../server/logger');
    
    logger.performance('slow-database-query', 2000);
    
    expect(consoleWarnSpy).toHaveBeenCalledWith(
      expect.stringContaining('[PERF]'),
      expect.stringContaining('slow-database-query (2000ms)')
    );
    
    expect(fs.appendFileSync).toHaveBeenCalledWith(
      expect.stringContaining('performance.log'),
      expect.stringContaining('slow-database-query'),
      'utf8'
    );
  });

  it('should not log fast operations', async () => {
    const { logger } = await import('../../server/logger');
    
    logger.performance('fast-query', 500); // Under 1000ms threshold
    
    expect(consoleWarnSpy).not.toHaveBeenCalled();
    expect(fs.appendFileSync).not.toHaveBeenCalled();
  });

  it('should log HTTP requests', async () => {
    const { logger } = await import('../../server/logger');
    
    logger.httpRequest('GET', '/api/risks', 200, 150, '127.0.0.1', 'user123', 'Mozilla/5.0');
    
    expect(consoleInfoSpy).toHaveBeenCalledWith(
      expect.stringContaining('[HTTP]'),
      expect.stringContaining('GET /api/risks 200 150ms')
    );
    
    expect(fs.appendFileSync).toHaveBeenCalledWith(
      expect.stringContaining('access.log'),
      expect.stringContaining('GET'),
      'utf8'
    );
  });

  it('should handle file write errors gracefully', async () => {
    (fs.appendFileSync as any).mockImplementation(() => {
      throw new Error('Write failed');
    });
    
    const { logger } = await import('../../server/logger');
    
    // Should not throw error
    expect(() => {
      logger.info('Test message');
    }).not.toThrow();
    
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to write to log file:',
      expect.any(Error)
    );
  });

  it('should rotate logs when they exceed size limit', async () => {
    (fs.statSync as any).mockReturnValue({ size: 20 * 1024 * 1024 }); // 20MB
    (fs.readdirSync as any).mockReturnValue(['app.log.123456.bak', 'app.log.789012.bak']);
    
    const { logger } = await import('../../server/logger');
    
    logger.rotateLogs();
    
    expect(fs.renameSync).toHaveBeenCalled();
  });

  describe('Request Logger Middleware', () => {
    it('should log HTTP requests on response finish', async () => {
      const { requestLogger } = await import('../../server/logger');
      
      const mockReq = {
        method: 'POST',
        originalUrl: '/api/risks',
        url: '/api/risks',
        ip: '127.0.0.1',
        headers: { 'user-agent': 'test-agent' },
        user: { id: 'user123' }
      };
      
      const mockRes = {
        on: vi.fn(),
        statusCode: 201
      };
      
      const mockNext = vi.fn();
      
      requestLogger(mockReq as any, mockRes as any, mockNext);
      
      expect(mockReq).toHaveProperty('requestId');
      expect(mockRes.on).toHaveBeenCalledWith('finish', expect.any(Function));
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('Error Logger Middleware', () => {
    it('should log unhandled errors', async () => {
      const { errorLogger } = await import('../../server/logger');
      
      const error = new Error('Unhandled error');
      const mockReq = {
        method: 'GET',
        originalUrl: '/api/test',
        ip: '127.0.0.1',
        requestId: 'req123'
      };
      const mockRes = {};
      const mockNext = vi.fn();
      
      errorLogger(error, mockReq as any, mockRes as any, mockNext);
      
      expect(mockNext).toHaveBeenCalledWith(error);
      // Verify error was logged (check via console spy since we mocked fs)
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('[ERROR]'),
        'Unhandled error in request',
        error
      );
    });
  });

  describe('Monitoring Integration', () => {
    it('should send security alerts to monitoring service', async () => {
      process.env.MONITORING_WEBHOOK_URL = 'https://monitoring.example.com/webhook';
      (global.fetch as any).mockResolvedValue({ ok: true });
      
      vi.resetModules();
      const { logger } = await import('../../server/logger');
      
      logger.security('Security breach detected');
      
      expect(global.fetch).toHaveBeenCalledWith(
        'https://monitoring.example.com/webhook',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: expect.stringContaining('Security breach detected')
        })
      );
    });

    it('should handle monitoring webhook failures', async () => {
      process.env.MONITORING_WEBHOOK_URL = 'https://monitoring.example.com/webhook';
      (global.fetch as any).mockRejectedValue(new Error('Network error'));
      
      vi.resetModules();
      const { logger } = await import('../../server/logger');
      
      // Should not throw error
      expect(() => {
        logger.error('Test error');
      }).not.toThrow();
      
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Failed to send log to monitoring service:',
        expect.any(Error)
      );
    });
  });
});