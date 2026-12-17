import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import mongoose from 'mongoose';
import { z } from 'zod';
import { createApp } from '../src/app.js';
import { validate } from '../src/middleware/validate.js';
import { errorHandler, toErrorResponse } from '../src/middleware/errorHandler.js';
import { notFound, conflict, unauthorized } from '../src/utils/AppError.js';

// A small app with routes that fail on purpose, wired to the real middleware.
function buildTestApp() {
  const app = express();
  app.use(express.json());

  app.post(
    '/items',
    validate({
      body: z.object({ name: z.string().min(1) }),
      query: z.object({ limit: z.coerce.number().int().max(10).default(5) }),
    }),
    (req, res) => res.json({ body: req.body, query: req.validatedQuery }),
  );
  app.get('/missing', () => {
    throw notFound('Item not found');
  });
  app.get('/taken', () => {
    throw conflict('Name already taken');
  });
  // Express 5 forwards a rejected promise to errorHandler with no wrapper.
  app.get('/async-fail', async () => {
    throw unauthorized();
  });
  app.get('/bug', () => {
    throw new Error('boom');
  });

  app.use(errorHandler);
  return app;
}

describe('validate middleware', () => {
  const app = buildTestApp();

  it('passes parsed values on when the request is valid', async () => {
    const res = await request(app).post('/items?limit=3').send({ name: 'api' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ body: { name: 'api' }, query: { limit: 3 } });
  });

  it('applies schema defaults', async () => {
    const res = await request(app).post('/items').send({ name: 'api' });

    expect(res.body.query).toEqual({ limit: 5 });
  });

  it('returns 400 VALIDATION_ERROR listing every problem across body and query', async () => {
    const res = await request(app).post('/items?limit=50').send({ name: '' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const paths = res.body.error.details.map((d) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['query.limit', 'body.name']));
  });

  it('treats a missing body as an empty object', async () => {
    const res = await request(app).post('/items');

    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe('body.name');
  });
});

describe('errorHandler', () => {
  const app = buildTestApp();

  it('maps a thrown AppError to its status and code', async () => {
    const res = await request(app).get('/missing');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Item not found' } });
  });

  it('maps a conflict to 409', async () => {
    const res = await request(app).get('/taken');

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('catches errors thrown in async handlers (Express 5)', async () => {
    const res = await request(app).get('/async-fail');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('turns an unexpected error into a 500', async () => {
    const res = await request(app).get('/bug');

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
  });
});

describe('toErrorResponse', () => {
  const dev = { isProduction: false };

  it('maps a MongoDB duplicate key error (E11000) to 409', () => {
    const duplicateKeyError = Object.assign(new Error('E11000 duplicate key'), { code: 11000 });

    expect(toErrorResponse(duplicateKeyError, dev).status).toBe(409);
  });

  it('maps an invalid ObjectId (CastError) to 404, like a missing record', () => {
    const castError = new mongoose.Error.CastError('ObjectId', 'not-an-id', '_id');

    const { status, body } = toErrorResponse(castError, dev);
    expect(status).toBe(404);
    expect(body.error.code).toBe('NOT_FOUND');
  });

  it('shows the message and stack of a 500 outside production', () => {
    const { body } = toErrorResponse(new Error('db exploded'), dev);

    expect(body.error.message).toBe('db exploded');
    expect(body.error.details.stack).toBeDefined();
  });

  it('hides the message and stack of a 500 in production', () => {
    const { body } = toErrorResponse(new Error('db exploded'), { isProduction: true });

    expect(body).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
  });
});

describe('real app: JSON parsing, size limit and unknown routes', () => {
  const app = createApp();

  it('returns 400 INVALID_JSON for a malformed body', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('returns 413 for a body over 100 KB', async () => {
    const res = await request(app)
      .post('/api/health')
      .send({ data: 'x'.repeat(110 * 1024) });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('returns 404 NOT_FOUND for an unknown /api route', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
