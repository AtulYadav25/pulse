import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { disconnectDb } from '../src/config/db.js';
import { startTestDb, stopTestDb } from './helpers/db.js';

describe('GET /api/health', () => {
  const app = createApp();

  beforeAll(startTestDb);
  afterAll(stopTestDb);

  it('returns 200 and status ok when the database is connected', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('returns 503 in the standard error shape when the database is disconnected', async () => {
    await disconnectDb();

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('DB_UNAVAILABLE');
  });
});
