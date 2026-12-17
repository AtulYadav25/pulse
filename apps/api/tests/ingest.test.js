import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Metric, METRIC_TTL_SECONDS } from '../src/models/Metric.js';
import { Service } from '../src/models/Service.js';
import { hashToken } from '../src/services/token.service.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';
import { registerUser } from './helpers/auth.js';

const app = createApp();

const sample = {
  heapUsedMB: 45.2,
  rssMB: 90.1,
  systemMemUsedPercent: 61.5,
  cpuPercent: 3.2,
  loadAvg1: 0.4,
  uptimeSec: 3600,
};

beforeAll(startTestDb);
afterEach(clearTestDb);
afterAll(stopTestDb);

let owner;
let serviceId;
let serviceToken;
beforeEach(async () => {
  owner = await registerUser(app);
  const res = await request(app)
    .post('/api/services')
    .set('Authorization', owner.auth)
    .send({ name: 'checkout-api' });
  serviceId = res.body.service.id;
  serviceToken = res.body.token;
});

const sendMetrics = (body = sample, token = serviceToken) =>
  request(app).post('/api/ingest/metrics').set('Authorization', `Bearer ${token}`).send(body);
const sendHeartbeat = (token = serviceToken) =>
  request(app).post('/api/ingest/heartbeat').set('Authorization', `Bearer ${token}`);

describe('POST /api/ingest/metrics', () => {
  it('accepts a valid sample with 202, stores it and updates lastSeenAt', async () => {
    const before = Date.now();
    const res = await sendMetrics();

    expect(res.status).toBe(202);
    const metrics = await Metric.find({ serviceId });
    expect(metrics).toHaveLength(1);
    expect(metrics[0]).toMatchObject(sample);

    const service = await Service.findById(serviceId);
    expect(service.lastSeenAt.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('uses the server time for ts and ignores a ts sent by the agent', async () => {
    const before = Date.now();
    await sendMetrics({ ...sample, ts: '2000-01-01T00:00:00Z' });

    const [metric] = await Metric.find({ serviceId });
    expect(metric.ts.getTime()).toBeGreaterThanOrEqual(before);
  });

  it.each([
    ['a negative value', { heapUsedMB: -1 }, 'body.heapUsedMB'],
    ['a percentage over 100', { systemMemUsedPercent: 100.5 }, 'body.systemMemUsedPercent'],
    ['cpuPercent over 100', { cpuPercent: 250 }, 'body.cpuPercent'],
    ['a string instead of a number', { rssMB: '90' }, 'body.rssMB'],
    ['"NaN" as a value', { loadAvg1: 'NaN' }, 'body.loadAvg1'],
    ['a missing field', { uptimeSec: undefined }, 'body.uptimeSec'],
  ])('rejects %s with 400 and stores nothing', async (_label, change, path) => {
    const res = await sendMetrics({ ...sample, ...change });

    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.path)).toContain(path);
    expect(await Metric.countDocuments()).toBe(0);
  });
});

describe('service token authentication', () => {
  it('returns 401 without an Authorization header', async () => {
    const res = await request(app).post('/api/ingest/metrics').send(sample);

    expect(res.status).toBe(401);
  });

  it('returns 401 for an unknown token', async () => {
    const res = await sendMetrics(sample, `pls_${'0'.repeat(48)}`);

    expect(res.status).toBe(401);
  });

  it('returns 401 for the stored hash used as a token (a stolen database is useless)', async () => {
    const res = await sendMetrics(sample, hashToken(serviceToken));

    expect(res.status).toBe(401);
  });

  it("returns 401 for a user's JWT: ingest only accepts service tokens", async () => {
    const res = await sendMetrics(sample, owner.token);

    expect(res.status).toBe(401);
  });

  it('rejects the old token after rotation and accepts the new one', async () => {
    const rotated = await request(app)
      .post(`/api/services/${serviceId}/rotate-token`)
      .set('Authorization', owner.auth);

    expect((await sendMetrics(sample, serviceToken)).status).toBe(401);
    expect((await sendMetrics(sample, rotated.body.token)).status).toBe(202);
  });
});

describe('POST /api/ingest/heartbeat', () => {
  it('updates lastSeenAt with 202 and stores no metric', async () => {
    const res = await sendHeartbeat();

    expect(res.status).toBe(202);
    expect((await Service.findById(serviceId)).lastSeenAt).toBeInstanceOf(Date);
    expect(await Metric.countDocuments()).toBe(0);
  });

  it('returns 401 for a wrong token', async () => {
    expect((await sendHeartbeat('pls_wrong')).status).toBe(401);
  });
});

describe('GET /api/services/:id/metrics', () => {
  const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60 * 1000);
  const insertSamples = (dates) =>
    Metric.insertMany(dates.map((ts) => ({ serviceId, ts, ...sample })));
  const getMetrics = (query = '', auth = owner.auth) =>
    request(app).get(`/api/services/${serviceId}/metrics${query}`).set('Authorization', auth);

  it('returns the last 30 minutes by default, oldest first', async () => {
    await insertSamples([minutesAgo(1), minutesAgo(40), minutesAgo(20), minutesAgo(10)]);

    const res = await getMetrics();

    expect(res.status).toBe(200);
    expect(res.body.metrics).toHaveLength(3);
    const times = res.body.metrics.map((m) => new Date(m.ts).getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(res.body.metrics[0]).toMatchObject(sample);
    expect(res.body.metrics[0].serviceId).toBeUndefined();
  });

  it('honours ?minutes', async () => {
    await insertSamples([minutesAgo(1), minutesAgo(10), minutesAgo(40)]);

    expect((await getMetrics('?minutes=5')).body.metrics).toHaveLength(1);
    expect((await getMetrics('?minutes=60')).body.metrics).toHaveLength(3);
  });

  it('returns at most 500 samples: the newest 500, oldest first', async () => {
    const dates = Array.from({ length: 600 }, (_, i) => new Date(Date.now() - i * 1000));
    await insertSamples(dates);

    const { metrics } = (await getMetrics()).body;

    expect(metrics).toHaveLength(500);
    // The newest sample is included and comes last.
    expect(new Date(metrics[499].ts).getTime()).toBe(dates[0].getTime());
  });

  it('returns 400 for minutes outside 1..1440', async () => {
    expect((await getMetrics('?minutes=0')).status).toBe(400);
    expect((await getMetrics('?minutes=2000')).status).toBe(400);
  });

  it("returns 404 for another user's service", async () => {
    const intruder = await registerUser(app, 'intruder@example.com');

    expect((await getMetrics('', intruder.auth)).status).toBe(404);
  });
});

describe('Metric storage', () => {
  it('has a TTL index that deletes samples after 7 days', async () => {
    const indexes = await Metric.collection.indexes();
    const ttl = indexes.find((index) => index.expireAfterSeconds !== undefined);

    expect(ttl.key).toEqual({ ts: 1 });
    expect(ttl.expireAfterSeconds).toBe(METRIC_TTL_SECONDS);
    expect(METRIC_TTL_SECONDS).toBe(604800);
  });

  it('deletes the service metrics when the service is deleted', async () => {
    await sendMetrics();
    await request(app).delete(`/api/services/${serviceId}`).set('Authorization', owner.auth);

    expect(await Metric.countDocuments({ serviceId })).toBe(0);
  });
});
