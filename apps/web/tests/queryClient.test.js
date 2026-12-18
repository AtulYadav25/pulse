import { describe, it, expect } from 'vitest';
import { shouldRetry } from '../src/api/queryClient.js';
import { ApiError } from '../src/api/client.js';

describe('shouldRetry', () => {
  it('retries a network error or a 5xx once', () => {
    expect(shouldRetry(0, new ApiError(0))).toBe(true);
    expect(shouldRetry(0, new ApiError(503))).toBe(true);
    expect(shouldRetry(1, new ApiError(503))).toBe(false);
  });

  it('never retries a 4xx, which would fail the same way again', () => {
    for (const status of [400, 401, 404, 409]) {
      expect(shouldRetry(0, new ApiError(status))).toBe(false);
    }
  });
});
