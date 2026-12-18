import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { startTestDb, stopTestDb } from './helpers/db.js';

beforeAll(startTestDb);
afterAll(stopTestDb);

describe('auth rate limit', () => {
  it('allows the configured number of requests per minute, then answers 429', async () => {
    const app = createApp({ authRateLimitPerMinute: 3 });
    const attempt = () =>
      request(app).post('/api/auth/login').send({ email: 'x@example.com', password: 'guess' });

    for (let i = 0; i < 3; i += 1) {
      expect((await attempt()).status).toBe(401);
    }
    const blocked = await attempt();

    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({
      error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later' },
    });
    expect(blocked.headers.ratelimit).toBeDefined();
  });

  it('counts register and login together', async () => {
    const app = createApp({ authRateLimitPerMinute: 2 });

    await request(app).post('/api/auth/login').send({ email: 'x@example.com', password: 'guess' });
    await request(app)
      .post('/api/auth/register')
      .send({ email: 'new@example.com', password: 'correct-horse-battery' });
    const third = await request(app)
      .post('/api/auth/login')
      .send({ email: 'x@example.com', password: 'guess' });

    expect(third.status).toBe(429);
  });

  describe('behind a reverse proxy (TRUST_PROXY)', () => {
    // Every request below arrives from 127.0.0.1, like requests forwarded by Nginx.
    const loginFrom = (app, clientIp) =>
      request(app)
        .post('/api/auth/login')
        .set('X-Forwarded-For', clientIp)
        .send({ email: 'x@example.com', password: 'guess' });

    it('with trustProxy 1, gives each real client its own budget', async () => {
      const app = createApp({ authRateLimitPerMinute: 1, trustProxy: 1 });

      expect((await loginFrom(app, '203.0.113.1')).status).toBe(401);
      expect((await loginFrom(app, '203.0.113.1')).status).toBe(429);
      // One client using up its attempts does not block another.
      expect((await loginFrom(app, '203.0.113.2')).status).toBe(401);
    });

    it('with the default (0), ignores X-Forwarded-For, so a client cannot fake new IPs', async () => {
      const app = createApp({ authRateLimitPerMinute: 1, trustProxy: 0 });

      expect((await loginFrom(app, '203.0.113.1')).status).toBe(401);
      expect((await loginFrom(app, '198.51.100.9')).status).toBe(429);
    });
  });

  it('does not limit other routes', async () => {
    const app = createApp({ authRateLimitPerMinute: 1 });

    for (let i = 0; i < 5; i += 1) {
      expect((await request(app).get('/api/health')).status).toBe(200);
    }
  });
});
