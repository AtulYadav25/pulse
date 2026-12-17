import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { Incident } from '../src/models/Incident.js';
import { Service } from '../src/models/Service.js';
import { hashToken } from '../src/services/token.service.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';
import { registerUser } from './helpers/auth.js';

const app = createApp();

beforeAll(startTestDb);
afterEach(clearTestDb);
afterAll(stopTestDb);

let owner;
beforeEach(async () => {
  owner = await registerUser(app, 'owner@example.com');
});

const createService = (body = { name: 'checkout-api' }, auth = owner.auth) =>
  request(app).post('/api/services').set('Authorization', auth).send(body);

describe('authentication', () => {
  it('rejects every service route without a JWT', async () => {
    const res = await request(app).get('/api/services');

    expect(res.status).toBe(401);
  });
});

describe('POST /api/services', () => {
  it('returns 201 with the service and the full token, once', async () => {
    const res = await createService({
      name: 'checkout-api',
      webhookUrl: 'https://example.com/hook',
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toMatch(/^pls_[0-9a-f]{48}$/);
    expect(res.body.service).toMatchObject({
      name: 'checkout-api',
      webhookUrl: 'https://example.com/hook',
      status: 'unknown',
      lastSeenAt: null,
      tokenPrefix: res.body.token.slice(0, 8),
    });
    expect(res.body.service.tokenHash).toBeUndefined();
  });

  it('stores only the sha256 hash of the token', async () => {
    const res = await createService();
    const saved = await Service.findById(res.body.service.id);

    expect(saved.tokenHash).toBe(hashToken(res.body.token));
    expect(JSON.stringify(saved.toObject())).not.toContain(res.body.token);
  });

  it('returns 409 when the owner already has a service with that name', async () => {
    await createService();
    const res = await createService();

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('You already have a service with this name');
  });

  it('lets two different users use the same service name', async () => {
    const other = await registerUser(app, 'other@example.com');
    await createService();
    const res = await createService({ name: 'checkout-api' }, other.auth);

    expect(res.status).toBe(201);
  });

  it('returns 400 for an empty name and a non-http webhook URL', async () => {
    const res = await createService({ name: '   ', webhookUrl: 'ftp://example.com' });

    expect(res.status).toBe(400);
    const paths = res.body.error.details.map((d) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['body.name', 'body.webhookUrl']));
  });
});

describe('webhook URL length', () => {
  it('returns 400 for a webhook URL longer than 2048 characters', async () => {
    const res = await createService({
      name: 'long-hook',
      webhookUrl: `https://example.com/${'a'.repeat(2048)}`,
    });

    expect(res.status).toBe(400);
  });
});

describe('GET /api/services and /api/services/:id', () => {
  it('lists only the owner services, without tokens, with an open-incident count', async () => {
    const other = await registerUser(app, 'other@example.com');
    await createService({ name: 'mine' });
    await createService({ name: 'theirs' }, other.auth);

    const res = await request(app).get('/api/services').set('Authorization', owner.auth);

    expect(res.status).toBe(200);
    expect(res.body.services.map((s) => s.name)).toEqual(['mine']);
    expect(res.body.services[0].openIncidentCount).toBe(0);
    expect(res.body.services[0].tokenHash).toBeUndefined();
  });

  it('counts only open incidents, per service', async () => {
    const a = await createService({ name: 'a' });
    await createService({ name: 'b' });
    const aId = a.body.service.id;
    const openedAt = new Date();
    await Incident.create([
      { serviceId: aId, ruleId: new mongoose.Types.ObjectId(), openedAt },
      { serviceId: aId, ruleId: new mongoose.Types.ObjectId(), openedAt },
      { serviceId: aId, ruleId: new mongoose.Types.ObjectId(), openedAt, status: 'resolved' },
    ]);

    const res = await request(app).get('/api/services').set('Authorization', owner.auth);

    const countByName = Object.fromEntries(
      res.body.services.map((s) => [s.name, s.openIncidentCount]),
    );
    expect(countByName).toEqual({ a: 2, b: 0 });
  });

  it('returns one service by id, without the token', async () => {
    const created = await createService();
    const res = await request(app)
      .get(`/api/services/${created.body.service.id}`)
      .set('Authorization', owner.auth);

    expect(res.status).toBe(200);
    expect(res.body.service.name).toBe('checkout-api');
    expect(res.body.token).toBeUndefined();
  });

  it('returns 404 for a malformed id', async () => {
    const res = await request(app).get('/api/services/abc').set('Authorization', owner.auth);

    expect(res.status).toBe(404);
  });
});

describe('PATCH /api/services/:id', () => {
  it('updates the name and webhook URL, and null removes the webhook', async () => {
    const created = await createService({ name: 'old', webhookUrl: 'https://example.com/a' });
    const url = `/api/services/${created.body.service.id}`;

    const renamed = await request(app)
      .patch(url)
      .set('Authorization', owner.auth)
      .send({ name: 'new' });
    expect(renamed.body.service).toMatchObject({
      name: 'new',
      webhookUrl: 'https://example.com/a',
    });

    const cleared = await request(app)
      .patch(url)
      .set('Authorization', owner.auth)
      .send({ webhookUrl: null });
    expect(cleared.body.service.webhookUrl).toBeNull();
  });

  it('returns 400 for an empty body and ignores fields that cannot be changed', async () => {
    const created = await createService();
    const url = `/api/services/${created.body.service.id}`;

    const empty = await request(app).patch(url).set('Authorization', owner.auth).send({});
    expect(empty.status).toBe(400);

    await request(app)
      .patch(url)
      .set('Authorization', owner.auth)
      .send({ name: 'renamed', tokenHash: 'attacker-chosen', status: 'healthy' });
    const saved = await Service.findById(created.body.service.id);
    expect(saved.tokenHash).toBe(hashToken(created.body.token));
    expect(saved.status).toBe('unknown');
  });

  it('returns 409 when renaming to a name the owner already uses', async () => {
    await createService({ name: 'a' });
    const b = await createService({ name: 'b' });

    const res = await request(app)
      .patch(`/api/services/${b.body.service.id}`)
      .set('Authorization', owner.auth)
      .send({ name: 'a' });

    expect(res.status).toBe(409);
  });
});

describe('DELETE /api/services/:id', () => {
  it('deletes the service and returns 204', async () => {
    const created = await createService();
    const url = `/api/services/${created.body.service.id}`;

    const res = await request(app).delete(url).set('Authorization', owner.auth);
    expect(res.status).toBe(204);

    const after = await request(app).get(url).set('Authorization', owner.auth);
    expect(after.status).toBe(404);
  });

  it("also deletes the service's incidents, and only those", async () => {
    const doomed = await createService({ name: 'doomed' });
    const kept = await createService({ name: 'kept' });
    const openedAt = new Date();
    await Incident.create([
      { serviceId: doomed.body.service.id, ruleId: new mongoose.Types.ObjectId(), openedAt },
      { serviceId: kept.body.service.id, ruleId: new mongoose.Types.ObjectId(), openedAt },
    ]);

    await request(app)
      .delete(`/api/services/${doomed.body.service.id}`)
      .set('Authorization', owner.auth);

    expect(await Incident.countDocuments({ serviceId: doomed.body.service.id })).toBe(0);
    expect(await Incident.countDocuments({ serviceId: kept.body.service.id })).toBe(1);
  });
});

describe('POST /api/services/:id/rotate-token', () => {
  it('returns a new token and replaces the stored hash', async () => {
    const created = await createService();
    const res = await request(app)
      .post(`/api/services/${created.body.service.id}/rotate-token`)
      .set('Authorization', owner.auth);

    expect(res.status).toBe(200);
    expect(res.body.token).toMatch(/^pls_[0-9a-f]{48}$/);
    expect(res.body.token).not.toBe(created.body.token);

    const saved = await Service.findById(created.body.service.id);
    expect(saved.tokenHash).toBe(hashToken(res.body.token));
    expect(saved.tokenPrefix).toBe(res.body.token.slice(0, 8));
  });
});

describe('ownership isolation', () => {
  it("gives another user 404 on every route for someone else's service", async () => {
    const created = await createService();
    const intruder = await registerUser(app, 'intruder@example.com');
    const url = `/api/services/${created.body.service.id}`;
    const as = (req) => req.set('Authorization', intruder.auth);

    expect((await as(request(app).get(url))).status).toBe(404);
    expect((await as(request(app).patch(url)).send({ name: 'pwned' })).status).toBe(404);
    expect((await as(request(app).post(`${url}/rotate-token`))).status).toBe(404);
    expect((await as(request(app).delete(url))).status).toBe(404);

    // And the owner's service is untouched.
    const saved = await Service.findById(created.body.service.id);
    expect(saved.name).toBe('checkout-api');
    expect(saved.tokenHash).toBe(hashToken(created.body.token));
  });
});
