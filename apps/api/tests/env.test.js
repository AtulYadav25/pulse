import { describe, it, expect } from 'vitest';
import { parseEnv } from '../src/config/env.js';

const validEnv = {
  MONGODB_URI: 'mongodb://127.0.0.1:27017/pulse',
  JWT_SECRET: 'a'.repeat(32),
};

describe('parseEnv', () => {
  it('applies defaults for optional variables', () => {
    const config = parseEnv(validEnv);

    expect(config.PORT).toBe(4000);
    expect(config.EVAL_INTERVAL_MS).toBe(10000);
    expect(config.STALE_AFTER_SECONDS).toBe(60);
    expect(config.ALERT_WEBHOOK_URL).toBeUndefined();
    expect(config.TRUST_PROXY).toBe(0); // no proxy trusted unless asked for
  });

  it('accepts TRUST_PROXY=1 for one reverse proxy, and rejects a negative value', () => {
    expect(parseEnv({ ...validEnv, TRUST_PROXY: '1' }).TRUST_PROXY).toBe(1);
    expect(() => parseEnv({ ...validEnv, TRUST_PROXY: '-1' })).toThrow(/TRUST_PROXY/);
  });

  it('defaults NODE_ENV to production, so error details stay hidden unless asked for', () => {
    expect(parseEnv(validEnv).NODE_ENV).toBe('production');
  });

  it('turns numeric strings from .env into numbers', () => {
    const config = parseEnv({ ...validEnv, PORT: '5000', EVAL_INTERVAL_MS: '2000' });

    expect(config.PORT).toBe(5000);
    expect(config.EVAL_INTERVAL_MS).toBe(2000);
  });

  it('treats an empty ALERT_WEBHOOK_URL as not set', () => {
    expect(parseEnv({ ...validEnv, ALERT_WEBHOOK_URL: '' }).ALERT_WEBHOOK_URL).toBeUndefined();
  });

  it('rejects a missing MONGODB_URI and a short JWT_SECRET, naming both', () => {
    const message = errorMessageOf(() => parseEnv({ JWT_SECRET: 'short' }));

    expect(message).toContain('MONGODB_URI');
    expect(message).toContain('JWT_SECRET');
  });

  it('never includes the secret value in the error message', () => {
    const message = errorMessageOf(() => parseEnv({ ...validEnv, JWT_SECRET: 'tooshort-secret' }));

    expect(message).toContain('JWT_SECRET');
    expect(message).not.toContain('tooshort-secret');
  });
});

// Runs fn, which is expected to throw, and returns the error message.
function errorMessageOf(fn) {
  try {
    fn();
  } catch (err) {
    return err.message;
  }
  throw new Error('expected the function to throw');
}
