import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createApp, MAX_LEAK_MB } from '../src/app.js';

// Each test gets a fresh app (fresh leak list) on a random local port.
let server;
let baseUrl;
beforeEach(async () => {
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
});

const get = async (path) => {
  const res = await fetch(`${baseUrl}${path}`);
  return { status: res.status, body: await res.json() };
};

describe('sample app', () => {
  it('GET /ok answers ok', async () => {
    expect(await get('/ok')).toEqual({ status: 200, body: { ok: true } });
  });

  it('GET /leak keeps heap memory, and it adds up', async () => {
    const before = process.memoryUsage().heapUsed / (1024 * 1024);

    const first = await get('/leak?mb=20');
    const second = await get('/leak?mb=10');

    expect(first.body.leakedMB).toBe(20);
    expect(second.body.leakedMB).toBe(30);
    // Arrays of numbers live on the V8 heap, so heapUsedMB really grows.
    expect(second.body.heapUsedMB - before).toBeGreaterThan(20);
  });

  it('GET /unleak drops everything that was leaked', async () => {
    await get('/leak?mb=10');

    const res = await get('/unleak');

    expect(res.status).toBe(200);
    expect(res.body.leakedMB).toBe(0);
    expect((await get('/leak?mb=1')).body.leakedMB).toBe(1);
  });

  it(`GET /leak rejects an mb outside 1-${MAX_LEAK_MB} with 400`, async () => {
    for (const mb of ['0', String(MAX_LEAK_MB + 1), 'abc', '2.5']) {
      const res = await get(`/leak?mb=${mb}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it(`GET /leak refuses to hold more than ${MAX_LEAK_MB} MB in total, until /unleak`, async () => {
    expect((await get(`/leak?mb=${MAX_LEAK_MB - 10}`)).body.leakedMB).toBe(MAX_LEAK_MB - 10);

    const over = await get('/leak?mb=11');
    expect(over.status).toBe(409);
    expect(over.body.error.code).toBe('LEAK_LIMIT');

    // Exactly up to the limit is still allowed, and /unleak makes room again.
    expect((await get('/leak?mb=10')).body.leakedMB).toBe(MAX_LEAK_MB);
    await get('/unleak');
    expect((await get('/leak?mb=1')).status).toBe(200);
  });
});
