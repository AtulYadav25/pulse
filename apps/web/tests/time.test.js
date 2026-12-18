import { describe, it, expect } from 'vitest';
import { timeAgo } from '../src/utils/time.js';

const NOW = Date.parse('2026-12-18T12:00:00Z');
const secondsBefore = (s) => new Date(NOW - s * 1000).toISOString();

describe('timeAgo', () => {
  it.each([
    [0, 'just now'],
    [4, 'just now'],
    [12, '12s ago'],
    [59, '59s ago'],
    [60, '1 min ago'],
    [59 * 60, '59 min ago'],
    [3 * 3600, '3 h ago'],
    [2 * 86400, '2 d ago'],
  ])('%i seconds ago -> %s', (seconds, expected) => {
    expect(timeAgo(secondsBefore(seconds), NOW)).toBe(expected);
  });

  it('says "never" for a service that has not reported', () => {
    expect(timeAgo(null, NOW)).toBe('never');
  });

  it('treats a time slightly in the future (clock skew) as just now', () => {
    expect(timeAgo(secondsBefore(-3), NOW)).toBe('just now');
  });

  it('accepts a millisecond timestamp as well as an ISO string', () => {
    expect(timeAgo(NOW - 30_000, NOW)).toBe('30s ago');
  });
});
