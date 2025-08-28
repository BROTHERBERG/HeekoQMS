import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useErrorHandler } from '../../../client/src/hooks/useErrorHandler';

// Mock toast
const mockToast = vi.fn();
vi.mock('@radix-ui/react-toast', () => ({
  useToast: () => ({
    toast: mockToast
  })
}));

// Mock console methods
const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

describe('useErrorHandler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockToast.mockClear();
    consoleErrorSpy.mockClear();
    consoleWarnSpy.mockClear();
  });

  afterAll(() => {
    consoleErrorSpy.mockRestore();
    consoleWarnSpy.mockRestore();
  });

  it('should handle generic errors', () => {
    const { result } = renderHook(() => useErrorHandler());

    act(() => {
      result.current.handleError(new Error('Test error'));
    });

    expect(mockToast).toHaveBeenCalledWith({
      variant: 'destructive',
      title: 'Error',
      description: 'Test error'
    });

    expect(consoleErrorSpy).toHaveBeenCalledWith('Error:', expect.any(Error));
  });

  it('should handle API errors with status codes', () => {
    const { result } = renderHook(() => useErrorHandler());

    const apiError = {
      message: 'Not found',
      status: 404,
      response: {
        data: { message: 'Resource not found' }
      }
    };

    act(() => {
      result.current.handleError(apiError);
    });

    expect(mockToast).toHaveBeenCalledWith({
      variant: 'destructive',
      title: 'Error (404)',
      description: 'Resource not found'
    });
  });

  it('should handle validation errors', () => {
    const { result } = renderHook(() => useErrorHandler());

    const validationError = {
      message: 'Validation failed',
      errors: [
        { field: 'title', message: 'Title is required' },
        { field: 'severity', message: 'Invalid severity level' }
      ]
    };

    act(() => {
      result.current.handleError(validationError);
    });

    expect(mockToast).toHaveBeenCalledWith({
      variant: 'destructive',
      title: 'Validation Error',
      description: 'Title is required, Invalid severity level'
    });
  });

  it('should handle network errors', () => {
    const { result } = renderHook(() => useErrorHandler());

    const networkError = {
      message: 'Network Error',
      code: 'NETWORK_ERROR'
    };

    act(() => {
      result.current.handleError(networkError);
    });

    expect(mockToast).toHaveBeenCalledWith({
      variant: 'destructive',
      title: 'Network Error',
      description: 'Please check your internet connection and try again.'
    });
  });

  it('should handle rate limit errors', () => {
    const { result } = renderHook(() => useErrorHandler());

    const rateLimitError = {
      message: 'Too Many Requests',
      status: 429,
      retryAfter: 60
    };

    act(() => {
      result.current.handleError(rateLimitError);
    });

    expect(mockToast).toHaveBeenCalledWith({
      variant: 'destructive',
      title: 'Rate Limited',
      description: 'Too many requests. Please wait 60 seconds before trying again.'
    });
  });

  it('should handle unauthorized errors', () => {
    const { result } = renderHook(() => useErrorHandler());

    const unauthorizedError = {
      message: 'Unauthorized',
      status: 401
    };

    act(() => {
      result.current.handleError(unauthorizedError);
    });

    expect(mockToast).toHaveBeenCalledWith({
      variant: 'destructive',
      title: 'Authentication Required',
      description: 'Please log in to access this resource.'
    });
  });

  it('should handle forbidden errors', () => {
    const { result } = renderHook(() => useErrorHandler());

    const forbiddenError = {
      message: 'Forbidden',
      status: 403
    };

    act(() => {
      result.current.handleError(forbiddenError);
    });

    expect(mockToast).toHaveBeenCalledWith({
      variant: 'destructive',
      title: 'Access Denied',
      description: 'You do not have permission to perform this action.'
    });
  });

  it('should handle server errors', () => {
    const { result } = renderHook(() => useErrorHandler());

    const serverError = {
      message: 'Internal Server Error',
      status: 500
    };

    act(() => {
      result.current.handleError(serverError);
    });

    expect(mockToast).toHaveBeenCalledWith({
      variant: 'destructive',
      title: 'Server Error',
      description: 'An unexpected server error occurred. Please try again later.'
    });
  });

  it('should handle custom error messages', () => {
    const { result } = renderHook(() => useErrorHandler());

    act(() => {
      result.current.handleError(new Error('Custom error'), 'Custom Title');
    });

    expect(mockToast).toHaveBeenCalledWith({
      variant: 'destructive',
      title: 'Custom Title',
      description: 'Custom error'
    });
  });

  it('should handle retry functionality', async () => {
    const { result } = renderHook(() => useErrorHandler());
    const retryFn = vi.fn().mockResolvedValue('success');

    await act(async () => {
      await result.current.handleErrorWithRetry(retryFn, 2);
    });

    expect(retryFn).toHaveBeenCalledTimes(1);
  });

  it('should retry on failure and eventually succeed', async () => {
    const { result } = renderHook(() => useErrorHandler());
    const retryFn = vi.fn()
      .mockRejectedValueOnce(new Error('Temporary error'))
      .mockResolvedValue('success');

    await act(async () => {
      const result_value = await result.current.handleErrorWithRetry(retryFn, 2);
      expect(result_value).toBe('success');
    });

    expect(retryFn).toHaveBeenCalledTimes(2);
  });

  it('should fail after maximum retries', async () => {
    const { result } = renderHook(() => useErrorHandler());
    const retryFn = vi.fn().mockRejectedValue(new Error('Persistent error'));

    await act(async () => {
      try {
        await result.current.handleErrorWithRetry(retryFn, 2);
        expect.fail('Should have thrown an error');
      } catch (error) {
        expect(error.message).toBe('Persistent error');
      }
    });

    expect(retryFn).toHaveBeenCalledTimes(3); // Initial + 2 retries
    expect(mockToast).toHaveBeenCalledWith({
      variant: 'destructive',
      title: 'Error',
      description: 'Persistent error'
    });
  });

  it('should clear errors', () => {
    const { result } = renderHook(() => useErrorHandler());

    act(() => {
      result.current.handleError(new Error('Test error'));
    });

    expect(result.current.error).toBeTruthy();

    act(() => {
      result.current.clearError();
    });

    expect(result.current.error).toBeNull();
  });

  it('should track error history', () => {
    const { result } = renderHook(() => useErrorHandler());

    act(() => {
      result.current.handleError(new Error('First error'));
    });

    act(() => {
      result.current.handleError(new Error('Second error'));
    });

    expect(result.current.errorHistory).toHaveLength(2);
    expect(result.current.errorHistory[0].message).toBe('First error');
    expect(result.current.errorHistory[1].message).toBe('Second error');
  });

  it('should limit error history size', () => {
    const { result } = renderHook(() => useErrorHandler());

    // Add more than 10 errors
    act(() => {
      for (let i = 0; i < 15; i++) {
        result.current.handleError(new Error(`Error ${i}`));
      }
    });

    expect(result.current.errorHistory).toHaveLength(10);
    expect(result.current.errorHistory[0].message).toBe('Error 5'); // Should keep last 10
  });
});