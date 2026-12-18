import { QueryClient } from '@tanstack/react-query';

/**
 * Retry a failed query once, but only if asking again could help:
 * a network error (status 0) or a 5xx. A 4xx (bad request, 401, 404) will not change.
 */
export function shouldRetry(failureCount, error) {
  const status = error?.status;
  const isClientError = status >= 400 && status < 500;
  return failureCount < 1 && !isClientError;
}

// One cache for the whole app. Queries call the functions in src/api/, which use client.js.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: shouldRetry },
    // Never repeat a POST/PATCH/DELETE on its own: the user retries by clicking again.
    mutations: { retry: false },
  },
});
