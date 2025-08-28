import { QueryClient, QueryFunction } from "@tanstack/react-query";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    let errorData: any;
    const contentType = res.headers.get("content-type");
    
    try {
      if (contentType && contentType.indexOf("application/json") !== -1) {
        errorData = await res.json();
      } else {
        errorData = { message: await res.text() || res.statusText };
      }
    } catch {
      errorData = { message: res.statusText };
    }

    const error = new Error(errorData.message || `HTTP error! status: ${res.status}`);
    (error as any).status = res.status;
    (error as any).response = errorData;
    
    // Handle validation errors specifically
    if (res.status === 400 && errorData?.errors) {
      (error as any).validationErrors = errorData.errors;
    }
    
    throw error;
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<any> {
  const res = await fetch(url, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  
  // Return JSON data for convenience
  const contentType = res.headers.get("content-type");
  if (contentType && contentType.indexOf("application/json") !== -1) {
    return await res.json();
  } else {
    return await res.text();
  }
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const res = await fetch(queryKey.join("/") as string, {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: (failureCount, error: any) => {
        // Don't retry on 4xx errors (except 408, 429)
        if (error?.status >= 400 && error?.status < 500) {
          if (error.status === 408 || error.status === 429) {
            return failureCount < 2;
          }
          return false;
        }
        
        // Retry on network errors and 5xx errors, up to 3 times
        return failureCount < 3;
      },
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    },
    mutations: {
      retry: (failureCount, error: any) => {
        // Only retry network errors and 5xx server errors
        if (error?.status >= 500 || error?.message?.includes('Failed to fetch')) {
          return failureCount < 2;
        }
        return false;
      },
      retryDelay: 1000,
    },
  },
});
