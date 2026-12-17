import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Rule } from '../src/models/Rule.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';
import { registerUser } from './helpers/auth.js';

const app = createApp();

const thresholdRule = {
  type: 'threshold',
  metric: 'heapUsedMB',
  operator: '>',
  threshold: 150,
  forSamples: 3,
};
const heartbeatRule = { type: 'heartbeat', maxSilenceSeconds: 30 };

beforeAll(startTestDb);
afterEach(clearTestDb);
afterAll(stopTestDb);

let owner;
let serviceId;
beforeEach(async () => {
  owner = await registerUser(app);
  const res = await request(app)
    .post('/api/services')
    .set('Authorization', owner.auth)
    .send({ name: 'checkout-api' });
  serviceId = res.body.service.id;
});

const createRule = (body, auth = owner.auth, id = serviceId) =>
  request(app).post(`/api/services/${id}/rules`).set('Authorization', auth).send(body);
const patchRule = (ruleId, body, auth = owner.auth) =>
  request(app).patch(`/api/rules/${ruleId}`).set('Authorization', auth).send(body);
const errorPaths = (res) => res.body.error.details.map((d) => d.path);

describe('POST /api/services/:id/rules', () => {
  it('creates a threshold rule, enabled by default', async () => {
    const res = await createRule(thresholdRule);

    expect(res.status).toBe(201);
    expect(res.body.rule).toMatchObject({ ...thresholdRule, enabled: true, serviceId });
    expect(res.body.rule.id).toBeDefined();
  });

  it('creates a heartbeat rule', async () => {
    const res = await createRule(heartbeatRule);

    expect(res.status).toBe(201);
    expect(res.body.rule).toMatchObject({ ...heartbeatRule, enabled: true });
  });

  it('drops fields of the other type instead of storing them', async () => {
    const res = await createRule({ ...heartbeatRule, metric: 'cpuPercent', threshold: 5 });

    expect(res.status).toBe(201);
    expect(res.body.rule.metric).toBeUndefined();
    expect(res.body.rule.threshold).toBeUndefined();
  });

  it('returns 400 listing every missing threshold field', async () => {
    const res = await createRule({ type: 'threshold' });

    expect(res.status).toBe(400);
    expect(errorPaths(res)).toEqual(
      expect.arrayContaining(['body.metric', 'body.operator', 'body.threshold', 'body.forSamples']),
    );
  });

  it('returns 400 when a heartbeat rule has no maxSilenceSeconds', async () => {
    const res = await createRule({ type: 'heartbeat' });

    expect(res.status).toBe(400);
    expect(errorPaths(res)).toContain('body.maxSilenceSeconds');
  });

  it('returns 400 for a missing or unknown type', async () => {
    expect((await createRule({ maxSilenceSeconds: 30 })).status).toBe(400);
    expect((await createRule({ type: 'latency', maxSilenceSeconds: 30 })).status).toBe(400);
  });

  it.each([
    ['an unknown metric', { metric: 'diskPercent' }, 'body.metric'],
    ['an unknown operator', { operator: '==' }, 'body.operator'],
    ['forSamples of 0', { forSamples: 0 }, 'body.forSamples'],
    ['forSamples of 21', { forSamples: 21 }, 'body.forSamples'],
    ['a fractional forSamples', { forSamples: 2.5 }, 'body.forSamples'],
    ['a string threshold', { threshold: '150' }, 'body.threshold'],
  ])('returns 400 for %s', async (_label, change, path) => {
    const res = await createRule({ ...thresholdRule, ...change });

    expect(res.status).toBe(400);
    expect(errorPaths(res)).toContain(path);
  });

  it.each([
    ['below 10', 9],
    ['above 86400', 86401],
  ])('returns 400 for maxSilenceSeconds %s', async (_label, value) => {
    const res = await createRule({ type: 'heartbeat', maxSilenceSeconds: value });

    expect(res.status).toBe(400);
  });

  it("returns 404 when adding a rule to another user's service", async () => {
    const intruder = await registerUser(app, 'intruder@example.com');

    expect((await createRule(heartbeatRule, intruder.auth)).status).toBe(404);
  });
});

describe('GET /api/services/:id/rules', () => {
  it("lists the service's rules, oldest first", async () => {
    await createRule(thresholdRule);
    await createRule(heartbeatRule);

    const res = await request(app)
      .get(`/api/services/${serviceId}/rules`)
      .set('Authorization', owner.auth);

    expect(res.status).toBe(200);
    expect(res.body.rules.map((r) => r.type)).toEqual(['threshold', 'heartbeat']);
  });

  it("returns 404 for another user's service", async () => {
    const intruder = await registerUser(app, 'intruder@example.com');
    const res = await request(app)
      .get(`/api/services/${serviceId}/rules`)
      .set('Authorization', intruder.auth);

    expect(res.status).toBe(404);
  });
});

describe('PATCH /api/rules/:ruleId', () => {
  it('disables and re-enables a rule', async () => {
    const { body } = await createRule(heartbeatRule);

    const disabled = await patchRule(body.rule.id, { enabled: false });
    expect(disabled.status).toBe(200);
    expect(disabled.body.rule.enabled).toBe(false);

    const enabled = await patchRule(body.rule.id, { enabled: true });
    expect(enabled.body.rule.enabled).toBe(true);
  });

  it("changes a threshold rule's own fields", async () => {
    const { body } = await createRule(thresholdRule);
    const res = await patchRule(body.rule.id, { threshold: 200, forSamples: 5 });

    expect(res.status).toBe(200);
    expect(res.body.rule).toMatchObject({ threshold: 200, forSamples: 5, metric: 'heapUsedMB' });
  });

  it('returns 400 when trying to change the type', async () => {
    const { body } = await createRule(thresholdRule);
    const res = await patchRule(body.rule.id, { type: 'heartbeat' });

    expect(res.status).toBe(400);
    expect(errorPaths(res)).toContain('body.type');
  });

  it('returns 400 for a field of the other rule type', async () => {
    const { body } = await createRule(thresholdRule);
    const res = await patchRule(body.rule.id, { maxSilenceSeconds: 60 });

    expect(res.status).toBe(400);
    expect(res.body.error.details[0]).toEqual({
      path: 'body.maxSilenceSeconds',
      message: 'does not apply to a threshold rule',
    });
  });

  it('returns 400 for an out-of-range value, an unknown field and an empty body', async () => {
    const { body } = await createRule(thresholdRule);

    expect((await patchRule(body.rule.id, { forSamples: 50 })).status).toBe(400);
    expect((await patchRule(body.rule.id, { serviceId: 'x' })).status).toBe(400);
    expect((await patchRule(body.rule.id, {})).status).toBe(400);
  });

  it("returns 404 for another user's rule and leaves it unchanged", async () => {
    const { body } = await createRule(heartbeatRule);
    const intruder = await registerUser(app, 'intruder@example.com');

    const res = await patchRule(body.rule.id, { enabled: false }, intruder.auth);

    expect(res.status).toBe(404);
    expect((await Rule.findById(body.rule.id)).enabled).toBe(true);
  });

  it('returns 404 for a malformed rule id', async () => {
    expect((await patchRule('abc', { enabled: false })).status).toBe(404);
  });
});

describe('DELETE /api/rules/:ruleId', () => {
  it('deletes the rule and returns 204', async () => {
    const { body } = await createRule(heartbeatRule);

    const res = await request(app)
      .delete(`/api/rules/${body.rule.id}`)
      .set('Authorization', owner.auth);

    expect(res.status).toBe(204);
    expect(await Rule.findById(body.rule.id)).toBeNull();
  });

  it("returns 404 for another user's rule and keeps it", async () => {
    const { body } = await createRule(heartbeatRule);
    const intruder = await registerUser(app, 'intruder@example.com');

    const res = await request(app)
      .delete(`/api/rules/${body.rule.id}`)
      .set('Authorization', intruder.auth);

    expect(res.status).toBe(404);
    expect(await Rule.findById(body.rule.id)).not.toBeNull();
  });
});

describe('cascade', () => {
  it('deletes the rules when their service is deleted', async () => {
    await createRule(thresholdRule);
    await createRule(heartbeatRule);

    await request(app).delete(`/api/services/${serviceId}`).set('Authorization', owner.auth);

    expect(await Rule.countDocuments({ serviceId })).toBe(0);
  });
});
