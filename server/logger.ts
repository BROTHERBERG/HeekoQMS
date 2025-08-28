import fs from 'fs';
import path from 'path';

// Log levels
export enum LogLevel {
  ERROR = 0,
  WARN = 1,
  INFO = 2,
  DEBUG = 3,
}

interface LogEntry {
  timestamp: string;
  level: string;
  message: string;
  context?: string;
  userId?: string;
  ip?: string;
  userAgent?: string;
  requestId?: string;
  duration?: number;
  status?: number;
  method?: string;
  path?: string;
  error?: any;
  metadata?: Record<string, any>;
}

class Logger {
  private logLevel: LogLevel;
  private logDirectory: string;

  constructor() {
    this.logLevel = process.env.NODE_ENV === 'production' ? LogLevel.INFO : LogLevel.DEBUG;
    this.logDirectory = path.join(process.cwd(), 'logs');
    this.ensureLogDirectory();
  }

  private ensureLogDirectory(): void {
    if (!fs.existsSync(this.logDirectory)) {
      fs.mkdirSync(this.logDirectory, { recursive: true });
    }
  }

  private formatMessage(level: string, message: string, context?: string, metadata?: Record<string, any>): string {
    const timestamp = new Date().toISOString();
    const logEntry: LogEntry = {
      timestamp,
      level: level.toUpperCase(),
      message,
      ...(context && { context }),
      ...(metadata && metadata)
    };

    return JSON.stringify(logEntry);
  }

  private writeToFile(filename: string, message: string): void {
    const logFile = path.join(this.logDirectory, filename);
    const logMessage = message + '\n';

    try {
      fs.appendFileSync(logFile, logMessage, 'utf8');
    } catch (error) {
      console.error('Failed to write to log file:', error);
      console.log('Original log message:', message);
    }
  }

  private shouldLog(level: LogLevel): boolean {
    return level <= this.logLevel;
  }

  error(message: string, error?: any, context?: string, metadata?: Record<string, any>): void {
    if (!this.shouldLog(LogLevel.ERROR)) return;

    const errorData = error ? {
      error: {
        name: error.name,
        message: error.message,
        stack: error.stack,
        ...error
      }
    } : {};

    const logMessage = this.formatMessage('ERROR', message, context, { ...metadata, ...errorData });
    
    console.error('\x1b[31m[ERROR]\x1b[0m', message, error);
    this.writeToFile('error.log', logMessage);
    this.writeToFile('app.log', logMessage);

    // In production, send to external monitoring service
    if (process.env.NODE_ENV === 'production') {
      this.sendToMonitoring('error', logMessage);
    }
  }

  warn(message: string, context?: string, metadata?: Record<string, any>): void {
    if (!this.shouldLog(LogLevel.WARN)) return;

    const logMessage = this.formatMessage('WARN', message, context, metadata);
    
    console.warn('\x1b[33m[WARN]\x1b[0m', message);
    this.writeToFile('app.log', logMessage);
  }

  info(message: string, context?: string, metadata?: Record<string, any>): void {
    if (!this.shouldLog(LogLevel.INFO)) return;

    const logMessage = this.formatMessage('INFO', message, context, metadata);
    
    console.info('\x1b[36m[INFO]\x1b[0m', message);
    this.writeToFile('app.log', logMessage);
  }

  debug(message: string, context?: string, metadata?: Record<string, any>): void {
    if (!this.shouldLog(LogLevel.DEBUG)) return;

    const logMessage = this.formatMessage('DEBUG', message, context, metadata);
    
    console.debug('\x1b[90m[DEBUG]\x1b[0m', message);
    this.writeToFile('debug.log', logMessage);
  }

  // Security-specific logging
  security(message: string, metadata?: Record<string, any>): void {
    const logMessage = this.formatMessage('SECURITY', message, 'SECURITY', metadata);
    
    console.warn('\x1b[31m[SECURITY]\x1b[0m', message);
    this.writeToFile('security.log', logMessage);
    this.writeToFile('app.log', logMessage);

    // Always send security events to monitoring
    this.sendToMonitoring('security', logMessage);
  }

  // Audit logging for compliance
  audit(action: string, userId: string, resourceType: string, resourceId: string, metadata?: Record<string, any>): void {
    const auditData = {
      action,
      userId,
      resourceType,
      resourceId,
      timestamp: new Date().toISOString(),
      ...metadata
    };

    const logMessage = this.formatMessage('AUDIT', `${action} ${resourceType}:${resourceId}`, 'AUDIT', auditData);
    
    console.info('\x1b[32m[AUDIT]\x1b[0m', `User ${userId} performed ${action} on ${resourceType}:${resourceId}`);
    this.writeToFile('audit.log', logMessage);
    this.writeToFile('app.log', logMessage);
  }

  // Performance logging
  performance(operation: string, duration: number, metadata?: Record<string, any>): void {
    const perfData = {
      operation,
      duration,
      timestamp: new Date().toISOString(),
      ...metadata
    };

    if (duration > 1000) { // Log slow operations (> 1 second)
      const logMessage = this.formatMessage('PERFORMANCE', `Slow operation: ${operation}`, 'PERFORMANCE', perfData);
      
      console.warn('\x1b[35m[PERF]\x1b[0m', `Slow operation: ${operation} (${duration}ms)`);
      this.writeToFile('performance.log', logMessage);
    }
  }

  // HTTP request logging
  httpRequest(method: string, path: string, status: number, duration: number, ip?: string, userId?: string, userAgent?: string): void {
    const requestData = {
      method,
      path,
      status,
      duration,
      ip,
      userId,
      userAgent,
      timestamp: new Date().toISOString()
    };

    const logMessage = this.formatMessage('HTTP', `${method} ${path} ${status} ${duration}ms`, 'HTTP', requestData);
    
    const statusColor = status >= 500 ? '\x1b[31m' : status >= 400 ? '\x1b[33m' : '\x1b[32m';
    console.info(`${statusColor}[HTTP]\x1b[0m`, `${method} ${path} ${status} ${duration}ms`);
    
    this.writeToFile('access.log', logMessage);
  }

  private sendToMonitoring(level: string, message: string): void {
    // Implement external monitoring service integration
    // Examples: Sentry, DataDog, New Relic, CloudWatch, etc.
    
    try {
      // Example for generic webhook
      if (process.env.MONITORING_WEBHOOK_URL) {
        fetch(process.env.MONITORING_WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            service: 'heeko-qms',
            level,
            message,
            timestamp: new Date().toISOString()
          })
        }).catch(err => {
          console.error('Failed to send log to monitoring service:', err);
        });
      }

      // Example for Slack webhook
      if (level === 'ERROR' || level === 'SECURITY') {
        if (process.env.SLACK_WEBHOOK_URL) {
          fetch(process.env.SLACK_WEBHOOK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: `🚨 Heeko QMS Alert`,
              attachments: [{
                color: level === 'ERROR' ? 'danger' : 'warning',
                fields: [{
                  title: level,
                  value: message,
                  short: false
                }],
                timestamp: Math.floor(Date.now() / 1000)
              }]
            })
          }).catch(err => {
            console.error('Failed to send alert to Slack:', err);
          });
        }
      }
    } catch (error) {
      console.error('Error in monitoring integration:', error);
    }
  }

  // Log rotation (simple implementation)
  rotateLogs(): void {
    const logFiles = ['app.log', 'error.log', 'debug.log', 'security.log', 'audit.log', 'access.log', 'performance.log'];
    const maxSize = 10 * 1024 * 1024; // 10MB
    
    for (const logFile of logFiles) {
      const filePath = path.join(this.logDirectory, logFile);
      
      try {
        const stats = fs.statSync(filePath);
        
        if (stats.size > maxSize) {
          const archivePath = path.join(this.logDirectory, `${logFile}.${Date.now()}.bak`);
          fs.renameSync(filePath, archivePath);
          
          // Keep only last 5 archived files
          const archivePattern = new RegExp(`^${logFile}\\.\\d+\\.bak$`);
          const archives = fs.readdirSync(this.logDirectory)
            .filter(file => archivePattern.test(file))
            .sort()
            .reverse();
          
          if (archives.length > 5) {
            archives.slice(5).forEach(archive => {
              fs.unlinkSync(path.join(this.logDirectory, archive));
            });
          }
        }
      } catch (error) {
        // File doesn't exist or other error, ignore
      }
    }
  }
}

// Create singleton logger instance
export const logger = new Logger();

// Express middleware for request logging
export function requestLogger(req: any, res: any, next: any) {
  const startTime = Date.now();
  const requestId = Math.random().toString(36).substring(7);
  
  // Add request ID to request object
  req.requestId = requestId;
  
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const userId = req.user?.id || req.session?.userId;
    
    logger.httpRequest(
      req.method,
      req.originalUrl || req.url,
      res.statusCode,
      duration,
      req.ip,
      userId,
      req.headers['user-agent']
    );
  });
  
  next();
}

// Error handling middleware
export function errorLogger(error: any, req: any, res: any, next: any) {
  logger.error('Unhandled error in request', error, 'EXPRESS_ERROR', {
    method: req.method,
    path: req.originalUrl || req.url,
    ip: req.ip,
    userId: req.user?.id,
    requestId: req.requestId
  });
  
  next(error);
}

// Graceful shutdown logging
export function setupGracefulShutdown() {
  process.on('SIGTERM', () => {
    logger.info('Received SIGTERM, shutting down gracefully');
    process.exit(0);
  });

  process.on('SIGINT', () => {
    logger.info('Received SIGINT, shutting down gracefully');
    process.exit(0);
  });

  process.on('uncaughtException', (error) => {
    logger.error('Uncaught exception', error, 'UNCAUGHT_EXCEPTION');
    process.exit(1);
  });

  process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled promise rejection', reason, 'UNHANDLED_REJECTION', {
      promise: promise.toString()
    });
  });
}

// Start log rotation interval (every hour)
setInterval(() => {
  logger.rotateLogs();
}, 60 * 60 * 1000);

export default logger;