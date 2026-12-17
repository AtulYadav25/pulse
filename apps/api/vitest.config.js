import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Fixed test values, so tests never depend on a developer's .env.
    env: {
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://not-used-in-tests',
      JWT_SECRET: 'test-only-secret-that-is-at-least-32-characters',
      CLIENT_ORIGIN: 'http://localhost:5173',
      // Tests register many users from one address; tests/rateLimit.test.js checks the real limit.
      AUTH_RATE_LIMIT_PER_MINUTE: '10000',
    },
    // The first run downloads a MongoDB binary for mongodb-memory-server.
    hookTimeout: 120000,
  },
});
