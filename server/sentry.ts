import * as Sentry from '@sentry/node';
import { Request, Response, NextFunction } from 'express';
import { env, isProduction, isDevelopment } from './env';

/**
 * Initialize Sentry for server-side error tracking
 */
export function initSentry(): void {
  if (!env.SENTRY_DSN) {
    console.warn('⚠️  Sentry DSN not configured, skipping error tracking setup');
    return;
  }

  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.NODE_ENV,
    release: process.env.npm_package_version || '1.0.0',
    serverName: 'heeko-qms-api',
    tracesSampleRate: isProduction() ? 0.1 : 1.0,
    profilesSampleRate: isProduction() ? 0.01 : 0.1,
    debug: isDevelopment(),
    captureUnhandledRejections: true,
    captureUncaughtException: true,
    
    integrations: [
      Sentry.httpIntegration({ tracing: true }),
      Sentry.expressIntegration(),
      Sentry.nodeProfilingIntegration(),
    ],
    
    beforeSend(event, hint) {
      // Remove sensitive data from error events
      if (event.request?.headers) {
        delete event.request.headers.authorization;
        delete event.request.headers.cookie;
        delete event.request.headers['x-csrf-token'];
      }
      
      // Skip certain errors in development
      if (isDevelopment()) {
        const skipErrors = ['ECONNREFUSED', 'ENOTFOUND', 'UnauthorizedError'];
        if (event.exception?.values?.[0]?.type && 
            skipErrors.includes(event.exception.values[0].type)) {
          return null;
        }
      }
      
      return event;
    },
    
    initialScope: {
      tags: { service: 'heeko-qms', component: 'api' },
      contexts: {
        app: { name: 'Heeko QMS', version: process.env.npm_package_version || '1.0.0' },
        runtime: { name: 'node', version: process.version },
      },
    },
  });
  
  console.log('✅ Sentry initialized for error tracking');
}

export const sentryRequestHandler = Sentry.Handlers.requestHandler({
  ip: false,
  request: ['method', 'url', 'headers', 'query_string'],
  serverName: false,
  transaction: 'methodPath',
});

export const sentryTracingHandler = Sentry.Handlers.tracingHandler();

export const sentryErrorHandler = Sentry.Handlers.errorHandler({
  shouldHandleError(error: any) {
    const status = error.status || error.statusCode || 500;
    return status >= 500;
  },
});

export function captureErrorWithContext(
  error: Error, 
  context: {
    user?: { id?: string; email?: string };
    request?: { id?: string; method?: string; path?: string };
    extra?: Record<string, any>;
  }
): void {
  Sentry.withScope(scope => {
    if (context.user) {
      scope.setUser({ id: context.user.id, email: context.user.email });
    }
    if (context.request) {
      scope.setContext('request', context.request);
    }
    if (context.extra) {
      scope.setExtras(context.extra);
    }
    Sentry.captureException(error);
  });
}

export function setSentryUser(req: Request): void {
  const user = (req.user as any)?.claims;
  if (user) {
    Sentry.setUser({
      id: user.sub,
      email: user.email,
      username: user.first_name + ' ' + user.last_name,
    });
  }
}

export function sentryUserMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (req.user) {
    setSentryUser(req);
  }
  next();
}

export async function closeSentry(): Promise<void> {
  if (env.SENTRY_DSN) {
    console.log('📤 Flushing Sentry events...');
    await Sentry.close(2000);
    console.log('✅ Sentry shutdown complete');
  }
}