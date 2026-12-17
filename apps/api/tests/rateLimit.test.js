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

  it('does not limit other routes', async () => {
    const app = createApp({ authRateLimitPerMinute: 1 });

    for (let i = 0; i < 5; i += 1) {
      expect((await request(app).get('/api/health')).status).toBe(200);
    }
  });
});
