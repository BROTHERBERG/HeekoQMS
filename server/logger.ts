import fs from 'fs';
import path from 'path';
import { env, isProduction } from './env';
import * as Sentry from '@sentry/node';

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
  private useFileLogging: boolean;

  constructor() {
    this.logLevel = this.parseLogLevel(env.LOG_LEVEL);
    this.logDirectory = path.join(process.cwd(), 'logs');
    // Only use file logging in development or when explicitly enabled
    this.useFileLogging = !isProduction() || env.ENABLE_FILE_LOGGING === 'true';
    
    if (this.useFileLogging) {
      this.ensureLogDirectory();
    }
  }
  
  private parseLogLevel(level: string): LogLevel {
    switch (level.toLowerCase()) {
      case 'error': return LogLevel.ERROR;
      case 'warn': return LogLevel.WARN;
      case 'info': return LogLevel.INFO;
      case 'debug': return LogLevel.DEBUG;
      default: return LogLevel.INFO;
    }
  }

  private ensureLogDirectory(): void {
    if (!fs.existsSync(this.logDirectory)) {
      fs.mkdirSync(this.logDirectory, { recursive: true });
    }
  }

  private formatMessage(level: string, message: string, context?: string, metadata?: Record<string, any>): LogEntry {
    const timestamp = new Date().toISOString();
    return {
      timestamp,
      level: level.toUpperCase(),
      message,
      ...(context && { context }),
      ...(metadata && metadata),
      service: 'heeko-qms',
      version: process.env.npm_package_version || '1.0.0',
      environment: env.NODE_ENV,
    };
  }

  private writeToFile(filename: string, logEntry: LogEntry): void {
    if (!this.useFileLogging) return;
    
    const logFile = path.join(this.logDirectory, filename);
    const logMessage = JSON.stringify(logEntry) + '\n';

    try {
      fs.appendFileSync(logFile, logMessage, 'utf8');
    } catch (error) {
      console.error('Failed to write to log file:', error);
      this.outputToStdout(logEntry);
    }
  }
  
  private outputToStdout(logEntry: LogEntry): void {
    if (isProduction()) {
      // Production: JSON output to stdout for log aggregation
      console.log(JSON.stringify(logEntry));
    } else {
      // Development: Formatted colored output
      const levelColors = {
        ERROR: '\x1b[31m', // Red
        WARN: '\x1b[33m',  // Yellow
        INFO: '\x1b[36m',  // Cyan
        DEBUG: '\x1b[90m', // Gray
        SECURITY: '\x1b[31m', // Red
        AUDIT: '\x1b[32m', // Green
        HTTP: '\x1b[0m',   // Default
        PERFORMANCE: '\x1b[35m', // Magenta
      };
      
      const color = levelColors[logEntry.level as keyof typeof levelColors] || '\x1b[0m';
      const resetColor = '\x1b[0m';
      
      const contextStr = logEntry.context ? ` [${logEntry.context}]` : '';
      const requestIdStr = logEntry.requestId ? ` [${logEntry.requestId}]` : '';
      
      console.log(
        `${color}[${logEntry.level}]${resetColor} ${logEntry.timestamp}${contextStr}${requestIdStr} ${logEntry.message}`
      );
      
      // Show additional metadata in development
      if (logEntry.error) {
        console.error(logEntry.error);
      }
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
        code: error.code,
        statusCode: error.statusCode || error.status,
      }
    } : {};

    const logEntry = this.formatMessage('ERROR', message, context, { ...metadata, ...errorData });
    
    this.outputToStdout(logEntry);
    this.writeToFile('error.log', logEntry);
    this.writeToFile('app.log', logEntry);

    // Send to Sentry if configured
    if (env.SENTRY_DSN && error) {
      Sentry.captureException(error, {
        tags: { context },
        extra: metadata,
      });
    }

    // Send to external monitoring service
    this.sendToMonitoring('error', JSON.stringify(logEntry));
  }

  warn(message: string, context?: string, metadata?: Record<string, any>): void {
    if (!this.shouldLog(LogLevel.WARN)) return;

    const logEntry = this.formatMessage('WARN', message, context, metadata);
    
    this.outputToStdout(logEntry);
    this.writeToFile('app.log', logEntry);
    
    // Send warnings to Sentry if they seem important
    if (env.SENTRY_DSN && (context === 'SECURITY' || message.includes('CRITICAL'))) {
      Sentry.captureMessage(message, 'warning');
    }
  }

  info(message: string, context?: string, metadata?: Record<string, any>): void {
    if (!this.shouldLog(LogLevel.INFO)) return;

    const logEntry = this.formatMessage('INFO', message, context, metadata);
    
    this.outputToStdout(logEntry);
    this.writeToFile('app.log', logEntry);
  }

  debug(message: string, context?: string, metadata?: Record<string, any>): void {
    if (!this.shouldLog(LogLevel.DEBUG)) return;

    const logEntry = this.formatMessage('DEBUG', message, context, metadata);
    
    this.outputToStdout(logEntry);
    this.writeToFile('debug.log', logEntry);
  }

  // Security-specific logging
  security(message: string, metadata?: Record<string, any>): void {
    const logEntry = this.formatMessage('SECURITY', message, 'SECURITY', metadata);
    
    this.outputToStdout(logEntry);
    this.writeToFile('security.log', logEntry);
    this.writeToFile('app.log', logEntry);

    // Always send security events to Sentry and monitoring
    if (env.SENTRY_DSN) {
      Sentry.captureMessage(message, 'warning', {
        tags: { type: 'security' },
        extra: metadata,
      });
    }
    
    this.sendToMonitoring('security', JSON.stringify(logEntry));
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

    const logEntry = this.formatMessage('AUDIT', `${action} ${resourceType}:${resourceId}`, 'AUDIT', auditData);
    
    this.outputToStdout(logEntry);
    this.writeToFile('audit.log', logEntry);
    this.writeToFile('app.log', logEntry);
  }

  // Performance logging
  performance(operation: string, duration: number, metadata?: Record<string, any>): void {
    const perfData = {
      operation,
      duration,
      timestamp: new Date().toISOString(),
      ...metadata
    };

    const threshold = isProduction() ? 5000 : 1000; // Higher threshold in production
    
    if (duration > threshold) {
      const logEntry = this.formatMessage('PERFORMANCE', `Slow operation: ${operation} (${duration}ms)`, 'PERFORMANCE', perfData);
      
      this.outputToStdout(logEntry);
      this.writeToFile('performance.log', logEntry);
      
      // Send performance issues to Sentry
      if (env.SENTRY_DSN && duration > threshold * 2) {
        Sentry.captureMessage(`Slow operation: ${operation}`, 'warning', {
          tags: { type: 'performance' },
          extra: perfData,
        });
      }
    }
  }

  // HTTP request logging
  httpRequest(method: string, path: string, status: number, duration: number, ip?: string, userId?: string, userAgent?: string, requestId?: string): void {
    const requestData = {
      method,
      path,
      status,
      duration,
      ip,
      userId,
      userAgent,
      requestId,
      timestamp: new Date().toISOString()
    };

    const logEntry = this.formatMessage('HTTP', `${method} ${path} ${status} ${duration}ms`, 'HTTP', requestData);
    
    this.outputToStdout(logEntry);
    this.writeToFile('access.log', logEntry);
    
    // Log errors to Sentry
    if (env.SENTRY_DSN && status >= 500) {
      Sentry.captureMessage(`HTTP ${status}: ${method} ${path}`, 'error', {
        tags: { type: 'http_error' },
        extra: requestData,
      });
    }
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
  
  // Use existing request ID from requestIdMiddleware
  const requestId = req.requestId || 'unknown';
  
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
      req.headers['user-agent'],
      req.requestId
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