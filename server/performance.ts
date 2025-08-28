import compression from 'compression';
import helmet from 'helmet';
import { Request, Response, NextFunction } from 'express';
import { logger } from './logger';
import { cacheManager } from './cache';

interface PerformanceMetrics {
  requestCount: number;
  totalResponseTime: number;
  averageResponseTime: number;
  slowRequests: number;
  errorCount: number;
  peakMemoryUsage: number;
  startTime: Date;
  uptime: number;
  requestsPerSecond: number;
}

class PerformanceMonitor {
  private metrics: PerformanceMetrics;
  private slowRequestThreshold: number;
  private requestTimes: number[] = [];
  private maxRequestTimesSample: number = 1000;

  constructor() {
    this.metrics = {
      requestCount: 0,
      totalResponseTime: 0,
      averageResponseTime: 0,
      slowRequests: 0,
      errorCount: 0,
      peakMemoryUsage: 0,
      startTime: new Date(),
      uptime: 0,
      requestsPerSecond: 0
    };

    this.slowRequestThreshold = parseInt(process.env.SLOW_REQUEST_THRESHOLD || '1000'); // 1 second

    // Update metrics periodically
    setInterval(() => {
      this.updateMetrics();
    }, 60000); // Every minute
  }

  middleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      const startTime = Date.now();
      const startMemory = process.memoryUsage().heapUsed;

      // Add request ID for tracking
      req.requestId = req.requestId || Math.random().toString(36).substring(7);

      // Track request start
      res.on('finish', () => {
        const duration = Date.now() - startTime;
        const currentMemory = process.memoryUsage().heapUsed;

        // Update metrics
        this.recordRequest(duration, res.statusCode >= 400, currentMemory);

        // Log performance data
        this.logRequestPerformance(req, res, duration, currentMemory - startMemory);
      });

      next();
    };
  }

  private recordRequest(duration: number, isError: boolean, memoryUsage: number): void {
    this.metrics.requestCount++;
    this.metrics.totalResponseTime += duration;
    
    // Track request times for more accurate averages
    this.requestTimes.push(duration);
    if (this.requestTimes.length > this.maxRequestTimesSample) {
      this.requestTimes.shift();
    }

    if (duration > this.slowRequestThreshold) {
      this.metrics.slowRequests++;
    }

    if (isError) {
      this.metrics.errorCount++;
    }

    if (memoryUsage > this.metrics.peakMemoryUsage) {
      this.metrics.peakMemoryUsage = memoryUsage;
    }
  }

  private updateMetrics(): void {
    // Calculate average response time from recent samples
    if (this.requestTimes.length > 0) {
      this.metrics.averageResponseTime = 
        this.requestTimes.reduce((a, b) => a + b, 0) / this.requestTimes.length;
    }

    // Calculate uptime
    this.metrics.uptime = Date.now() - this.metrics.startTime.getTime();

    // Calculate requests per second
    const uptimeInSeconds = this.metrics.uptime / 1000;
    this.metrics.requestsPerSecond = uptimeInSeconds > 0 ? 
      this.metrics.requestCount / uptimeInSeconds : 0;

    // Log metrics periodically
    logger.performance('System performance metrics', 0, {
      ...this.metrics,
      memoryUsage: process.memoryUsage(),
      cpuUsage: process.cpuUsage()
    });
  }

  private logRequestPerformance(req: Request, res: Response, duration: number, memoryDelta: number): void {
    const logData = {
      method: req.method,
      url: req.originalUrl || req.url,
      statusCode: res.statusCode,
      duration,
      memoryDelta,
      userAgent: req.headers['user-agent'],
      ip: req.ip,
      requestId: req.requestId
    };

    if (duration > this.slowRequestThreshold) {
      logger.warn('Slow request detected', 'PERFORMANCE_WARNING', logData);
    } else if (duration > 500) {
      logger.debug('Request performance', 'PERFORMANCE_DEBUG', logData);
    }

    // Log performance to separate performance log
    logger.performance(`${req.method} ${req.originalUrl || req.url}`, duration, logData);
  }

  getMetrics(): PerformanceMetrics {
    this.updateMetrics();
    return { ...this.metrics };
  }

  getHealthStatus(): any {
    const metrics = this.getMetrics();
    const memory = process.memoryUsage();
    const memoryUsagePercent = (memory.heapUsed / memory.heapTotal) * 100;
    
    return {
      status: this.determineHealthStatus(metrics, memoryUsagePercent),
      metrics,
      memory: {
        ...memory,
        usagePercent: memoryUsagePercent
      },
      uptime: metrics.uptime,
      timestamp: new Date().toISOString()
    };
  }

  private determineHealthStatus(metrics: PerformanceMetrics, memoryUsage: number): 'healthy' | 'degraded' | 'critical' {
    const errorRate = metrics.requestCount > 0 ? (metrics.errorCount / metrics.requestCount) * 100 : 0;
    const slowRequestRate = metrics.requestCount > 0 ? (metrics.slowRequests / metrics.requestCount) * 100 : 0;

    if (errorRate > 10 || slowRequestRate > 25 || memoryUsage > 90 || metrics.averageResponseTime > 2000) {
      return 'critical';
    } else if (errorRate > 5 || slowRequestRate > 10 || memoryUsage > 75 || metrics.averageResponseTime > 1000) {
      return 'degraded';
    }

    return 'healthy';
  }

  reset(): void {
    this.metrics = {
      requestCount: 0,
      totalResponseTime: 0,
      averageResponseTime: 0,
      slowRequests: 0,
      errorCount: 0,
      peakMemoryUsage: 0,
      startTime: new Date(),
      uptime: 0,
      requestsPerSecond: 0
    };
    this.requestTimes = [];
  }
}

// Database query optimization middleware
export function optimizeQuery(req: Request, res: Response, next: NextFunction) {
  // Add query optimization hints
  if (req.query) {
    // Limit result sets
    if (req.query.limit && parseInt(req.query.limit as string) > 1000) {
      req.query.limit = '1000';
    }

    // Default pagination
    if (!req.query.limit && !req.query.page) {
      req.query.limit = '50';
      req.query.page = '1';
    }

    // Sort optimization
    if (req.query.sort && typeof req.query.sort === 'string') {
      // Ensure sort field is safe and indexed
      const allowedSortFields = [
        'id', 'createdAt', 'updatedAt', 'title', 'status', 'severity', 'probability'
      ];
      
      const sortField = req.query.sort.replace(/^-/, ''); // Remove desc prefix
      if (!allowedSortFields.includes(sortField)) {
        req.query.sort = 'createdAt';
      }
    }
  }

  next();
}

// Response caching middleware for GET requests
export function cacheResponse(ttl: number = 300) { // 5 minutes default
  return async (req: Request, res: Response, next: NextFunction) => {
    // Only cache GET requests
    if (req.method !== 'GET') {
      return next();
    }

    // Skip caching for authenticated user-specific requests
    if (req.headers.authorization || req.session?.userId) {
      return next();
    }

    const cacheKey = `response:${req.originalUrl || req.url}:${JSON.stringify(req.query)}`;

    try {
      // Try to get cached response
      const cachedResponse = await cacheManager.get<any>(cacheKey);
      
      if (cachedResponse) {
        logger.debug(`Response cache hit: ${cacheKey}`, 'CACHE_HIT');
        res.set('X-Cache', 'HIT');
        res.set('X-Cache-TTL', ttl.toString());
        return res.json(cachedResponse);
      }

      // Intercept response
      const originalSend = res.json;
      res.json = function(body: any) {
        // Cache successful responses
        if (res.statusCode === 200 && body) {
          cacheManager.set(cacheKey, body, ttl).catch(err => {
            logger.warn('Failed to cache response', 'CACHE_WARNING', { error: err.message });
          });
        }
        
        res.set('X-Cache', 'MISS');
        res.set('X-Cache-TTL', ttl.toString());
        return originalSend.call(this, body);
      };

      next();

    } catch (error) {
      logger.warn('Response caching error', 'CACHE_WARNING', { error: error.message });
      next();
    }
  };
}

// Compression middleware configuration
export const compressionMiddleware = compression({
  filter: (req, res) => {
    // Don't compress responses with this request header
    if (req.headers['x-no-compression']) {
      return false;
    }

    // Fallback to standard filter function
    return compression.filter(req, res);
  },
  level: parseInt(process.env.COMPRESSION_LEVEL || '6'),
  threshold: parseInt(process.env.COMPRESSION_THRESHOLD || '1024'), // 1KB
  memLevel: 8
});

// Security headers with performance considerations
export const performanceSecurityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https:"]
    }
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  },
  noSniff: true,
  frameguard: { action: 'deny' },
  xssFilter: true,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
});

// Database connection pooling optimization
export function optimizeDbConnection(req: Request, res: Response, next: NextFunction) {
  // Add connection pool hints
  req.dbOptions = {
    maxConnections: parseInt(process.env.DB_MAX_CONNECTIONS || '20'),
    idleTimeout: parseInt(process.env.DB_IDLE_TIMEOUT || '30000'),
    connectionTimeout: parseInt(process.env.DB_CONNECTION_TIMEOUT || '5000')
  };

  // Add query timeout
  req.queryTimeout = parseInt(process.env.DB_QUERY_TIMEOUT || '10000'); // 10 seconds

  next();
}

// Memory usage monitoring
export function memoryMonitor(req: Request, res: Response, next: NextFunction) {
  const memUsage = process.memoryUsage();
  const heapUsedMB = memUsage.heapUsed / 1024 / 1024;
  const heapTotalMB = memUsage.heapTotal / 1024 / 1024;
  const usagePercent = (memUsage.heapUsed / memUsage.heapTotal) * 100;

  // Log memory warnings
  if (usagePercent > 85) {
    logger.warn('High memory usage detected', 'MEMORY_WARNING', {
      heapUsedMB: heapUsedMB.toFixed(2),
      heapTotalMB: heapTotalMB.toFixed(2),
      usagePercent: usagePercent.toFixed(2)
    });
  }

  // Force garbage collection if memory usage is very high
  if (usagePercent > 90 && global.gc) {
    logger.warn('Forcing garbage collection due to high memory usage', 'MEMORY_GC');
    global.gc();
  }

  // Add memory info to request for potential use
  req.memoryUsage = memUsage;

  next();
}

// Request timeout middleware
export function requestTimeout(timeoutMs: number = 30000) {
  return (req: Request, res: Response, next: NextFunction) => {
    const timeout = setTimeout(() => {
      if (!res.headersSent) {
        logger.warn('Request timeout', 'REQUEST_TIMEOUT', {
          method: req.method,
          url: req.originalUrl || req.url,
          timeout: timeoutMs
        });
        
        res.status(408).json({
          error: 'Request Timeout',
          message: 'The request took too long to process'
        });
      }
    }, timeoutMs);

    res.on('finish', () => {
      clearTimeout(timeout);
    });

    next();
  };
}

// Performance optimization bundle
export function applyPerformanceOptimizations(app: any) {
  const monitor = new PerformanceMonitor();

  // Core performance middleware
  app.use(compressionMiddleware);
  app.use(performanceSecurityHeaders);
  app.use(monitor.middleware());
  app.use(memoryMonitor);
  app.use(requestTimeout());

  // API optimizations
  app.use('/api', optimizeQuery);
  app.use('/api', optimizeDbConnection);

  // Caching for specific routes
  app.use('/api/exports', cacheResponse(3600)); // Cache exports for 1 hour
  app.use('/api/kpis', cacheResponse(300));     // Cache KPIs for 5 minutes
  
  // Performance monitoring endpoint
  app.get('/api/performance', (req: Request, res: Response) => {
    const healthStatus = monitor.getHealthStatus();
    const cacheStats = cacheManager.getStats();
    
    res.json({
      ...healthStatus,
      cache: cacheStats,
      node: {
        version: process.version,
        uptime: process.uptime(),
        platform: process.platform,
        arch: process.arch
      }
    });
  });

  // Cache management endpoints
  app.post('/api/cache/clear', (req: Request, res: Response) => {
    cacheManager.clear();
    res.json({ message: 'Cache cleared successfully' });
  });

  app.get('/api/cache/stats', (req: Request, res: Response) => {
    res.json(cacheManager.getStats());
  });

  return monitor;
}

export { PerformanceMonitor };
export const performanceMonitor = new PerformanceMonitor();