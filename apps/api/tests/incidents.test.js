import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { Incident } from '../src/models/Incident.js';
import { INCIDENTS_QUERY_LIMIT } from '../src/services/incident.service.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';
import { registerUser } from './helpers/auth.js';

const app = createApp();

beforeAll(startTestDb);
afterEach(clearTestDb);
afterAll(stopTestDb);

const createService = async (auth, name) => {
  const res = await request(app).post('/api/services').set('Authorization', auth).send({ name });
  return res.body.service.id;
};

// Incidents are normally created by the evaluator; here we insert them directly.
const at = (minute) => new Date(Date.UTC(2026, 0, 1, 12, minute));
const addIncident = (serviceId, { status = 'resolved', openedMinute, message }) =>
  Incident.create({
    serviceId,
    ruleId: new mongoose.Types.ObjectId(),
    status,
    openedAt: at(openedMinute),
    resolvedAt: status === 'resolved' ? at(openedMinute + 1) : null,
    message,
  });

const get = (path, auth) => request(app).get(path).set('Authorization', auth);
const messages = (res) => res.body.incidents.map((i) => i.message);

let owner;
let serviceId;
beforeEach(async () => {
  owner = await registerUser(app, 'owner@example.com');
  serviceId = await createService(owner.auth, 'checkout-api');
});

describe('GET /api/services/:id/incidents', () => {
  it('returns an empty list when the service has no incidents', async () => {
    const res = await get(`/api/services/${serviceId}/incidents`, owner.auth);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ incidents: [] });
  });

  it('lists open incidents first, then the newest first', async () => {
    await addIncident(serviceId, { openedMinute: 1, message: 'old resolved' });
    await addIncident(serviceId, { openedMinute: 5, message: 'new resolved' });
    await addIncident(serviceId, { status: 'open', openedMinute: 3, message: 'open' });

    const res = await get(`/api/services/${serviceId}/incidents`, owner.auth);

    expect(res.status).toBe(200);
    expect(messages(res)).toEqual(['open', 'new resolved', 'old resolved']);
    expect(res.body.incidents[0]).toMatchObject({
      id: expect.any(String),
      serviceId,
      status: 'open',
      openedAt: at(3).toISOString(),
      resolvedAt: null,
    });
  });

  it('filters by ?status=open and ?status=resolved', async () => {
    await addIncident(serviceId, { openedMinute: 1, message: 'resolved' });
    await addIncident(serviceId, { status: 'open', openedMinute: 2, message: 'open' });

    const open = await get(`/api/services/${serviceId}/incidents?status=open`, owner.auth);
    const resolved = await get(`/api/services/${serviceId}/incidents?status=resolved`, owner.auth);

    expect(messages(open)).toEqual(['open']);
    expect(messages(resolved)).toEqual(['resolved']);
  });

  it('returns 400 for an unknown status', async () => {
    const res = await get(`/api/services/${serviceId}/incidents?status=closed`, owner.auth);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.map((d) => d.path)).toContain('query.status');
  });

  it("returns 404 for another user's service", async () => {
    await addIncident(serviceId, { openedMinute: 1, message: 'private' });
    const other = await registerUser(app, 'other@example.com');

    const res = await get(`/api/services/${serviceId}/incidents`, other.auth);

    expect(res.status).toBe(404);
    expect(res.body.incidents).toBeUndefined();
  });

  it(`returns at most ${INCIDENTS_QUERY_LIMIT} incidents, the newest`, async () => {
    await Incident.insertMany(
      Array.from({ length: INCIDENTS_QUERY_LIMIT + 1 }, (_, minute) => ({
        serviceId,
        ruleId: new mongoose.Types.ObjectId(),
        status: 'resolved',
        openedAt: at(minute),
        resolvedAt: at(minute + 1),
        message: `m${minute}`,
      })),
    );

    const res = await get(`/api/services/${serviceId}/incidents`, owner.auth);

    expect(res.body.incidents).toHaveLength(INCIDENTS_QUERY_LIMIT);
    expect(res.body.incidents[0].message).toBe(`m${INCIDENTS_QUERY_LIMIT}`);
    expect(messages(res)).not.toContain('m0');
  });
});

describe('GET /api/incidents', () => {
  it("lists incidents across all of the user's services, and only theirs", async () => {
    const secondId = await createService(owner.auth, 'billing-api');
    const other = await registerUser(app, 'other@example.com');
    const otherServiceId = await createService(other.auth, 'not-mine');

    await addIncident(serviceId, { openedMinute: 1, message: 'checkout' });
    await addIncident(secondId, { status: 'open', openedMinute: 2, message: 'billing' });
    await addIncident(otherServiceId, { status: 'open', openedMinute: 3, message: 'not-mine' });

    const mine = await get('/api/incidents', owner.auth);
    const theirs = await get('/api/incidents', other.auth);

    expect(mine.status).toBe(200);
    expect(messages(mine)).toEqual(['billing', 'checkout']);
    expect(messages(theirs)).toEqual(['not-mine']);
  });

  it('filters by status', async () => {
    await addIncident(serviceId, { openedMinute: 1, message: 'resolved' });
    await addIncident(serviceId, { status: 'open', openedMinute: 2, message: 'open' });

    expect(messages(await get('/api/incidents?status=open', owner.auth))).toEqual(['open']);
    expect(messages(await get('/api/incidents?status=resolved', owner.auth))).toEqual(['resolved']);
    expect((await get('/api/incidents?status=nope', owner.auth)).status).toBe(400);
  });

  it('returns an empty list for a user with no services', async () => {
    const newcomer = await registerUser(app, 'newcomer@example.com');

    const res = await get('/api/incidents', newcomer.auth);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ incidents: [] });
  });
});

describe('authentication', () => {
  it('rejects both incident routes without a JWT', async () => {
    expect((await request(app).get('/api/incidents')).status).toBe(401);
    expect((await request(app).get(`/api/services/${serviceId}/incidents`)).status).toBe(401);
  });
});
