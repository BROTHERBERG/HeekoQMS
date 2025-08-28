import { useCallback } from 'react';
import { useToast } from './use-toast';

export interface AppError {
  message: string;
  code?: string;
  status?: number;
  field?: string;
  retryable?: boolean;
}

export const useErrorHandler = () => {
  const { toast } = useToast();

  const parseError = useCallback((error: unknown): AppError => {
    // Handle fetch/network errors
    if (error instanceof TypeError && error.message === 'Failed to fetch') {
      return {
        message: 'Network error. Please check your internet connection.',
        code: 'NETWORK_ERROR',
        retryable: true,
      };
    }

    // Handle HTTP response errors
    if (error instanceof Response) {
      return {
        message: `Server error (${error.status}). Please try again later.`,
        code: 'HTTP_ERROR',
        status: error.status,
        retryable: error.status >= 500,
      };
    }

    // Handle Error objects with additional properties
    if (error instanceof Error) {
      const errorAny = error as any;
      
      return {
        message: error.message || 'An unexpected error occurred',
        code: errorAny.code,
        status: errorAny.status,
        field: errorAny.field,
        retryable: !errorAny.status || errorAny.status >= 500,
      };
    }

    // Handle string errors
    if (typeof error === 'string') {
      return {
        message: error,
        retryable: false,
      };
    }

    // Handle unknown errors
    return {
      message: 'An unexpected error occurred. Please try again.',
      code: 'UNKNOWN_ERROR',
      retryable: true,
    };
  }, []);

  const showErrorToast = useCallback((error: AppError) => {
    toast({
      title: 'Error',
      description: error.message,
      variant: 'destructive',
    });
  }, [toast]);

  const handleError = useCallback((error: unknown, options?: {
    showToast?: boolean;
    logError?: boolean;
    context?: string;
  }) => {
    const parsedError = parseError(error);
    
    const { 
      showToast = true, 
      logError = true, 
      context = 'Unknown'
    } = options || {};

    if (logError) {
      console.error(`[${context}] Error:`, error, parsedError);
      
      // TODO: Send to monitoring service
      // Example: Sentry, LogRocket, etc.
      if (typeof window !== 'undefined' && window.gtag) {
        window.gtag('event', 'exception', {
          description: `${context}: ${parsedError.message}`,
          fatal: false,
        });
      }
    }

    if (showToast) {
      showErrorToast(parsedError);
    }

    return parsedError;
  }, [parseError, showErrorToast]);

  const handleApiError = useCallback(async (response: Response, context?: string): Promise<AppError> => {
    let errorMessage = `Server error (${response.status})`;
    let errorData: any = {};

    try {
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        errorData = await response.json();
        errorMessage = errorData.message || errorMessage;
      } else {
        errorMessage = await response.text() || errorMessage;
      }
    } catch {
      // Failed to parse error response, use default message
    }

    const appError: AppError = {
      message: errorMessage,
      status: response.status,
      retryable: response.status >= 500,
      code: errorData.code,
    };

    return handleError(appError, { context, showToast: true, logError: true });
  }, [handleError]);

  const withErrorHandling = useCallback(<T extends any[], R>(
    fn: (...args: T) => Promise<R>,
    context?: string
  ) => {
    return async (...args: T): Promise<R | null> => {
      try {
        return await fn(...args);
      } catch (error) {
        handleError(error, { context });
        return null;
      }
    };
  }, [handleError]);

  return {
    handleError,
    handleApiError,
    parseError,
    withErrorHandling,
    showErrorToast,
  };
};

// Global error handler for unhandled promise rejections and errors
export const setupGlobalErrorHandling = () => {
  if (typeof window === 'undefined') return;

  const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
    console.error('Unhandled promise rejection:', event.reason);
    
    // Prevent the default behavior (logging to console)
    event.preventDefault();
    
    // You could show a user-friendly error here
    // toast({ title: 'Error', description: 'An unexpected error occurred', variant: 'destructive' });
  };

  const handleError = (event: ErrorEvent) => {
    console.error('Global error:', event.error);
    
    // Log to monitoring service
    if (window.gtag) {
      window.gtag('event', 'exception', {
        description: event.error?.toString() || event.message,
        fatal: false,
      });
    }
  };

  window.addEventListener('unhandledrejection', handleUnhandledRejection);
  window.addEventListener('error', handleError);

  // Cleanup function
  return () => {
    window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    window.removeEventListener('error', handleError);
  };
};