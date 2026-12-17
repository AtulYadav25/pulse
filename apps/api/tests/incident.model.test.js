import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import mongoose from 'mongoose';
import { Incident } from '../src/models/Incident.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';

beforeAll(startTestDb);
afterEach(clearTestDb);
afterAll(stopTestDb);

const serviceId = new mongoose.Types.ObjectId();
const ruleA = new mongoose.Types.ObjectId();
const ruleB = new mongoose.Types.ObjectId();

const openIncident = (ruleId = ruleA) =>
  Incident.create({ serviceId, ruleId, openedAt: new Date() });
const resolvedIncident = (ruleId = ruleA) =>
  Incident.create({
    serviceId,
    ruleId,
    status: 'resolved',
    openedAt: new Date(),
    resolvedAt: new Date(),
  });

describe('Incident: at most one open incident per rule (partial unique index)', () => {
  it('rejects a second open incident for the same service and rule with E11000', async () => {
    await openIncident();

    await expect(openIncident()).rejects.toMatchObject({ code: 11000 });
    expect(await Incident.countDocuments()).toBe(1);
  });

  it('allows an open incident next to resolved ones for the same rule', async () => {
    await resolvedIncident();
    await resolvedIncident();
    await openIncident();

    expect(await Incident.countDocuments()).toBe(3);
  });

  it('allows open incidents for two different rules of the same service', async () => {
    await openIncident(ruleA);
    await openIncident(ruleB);

    expect(await Incident.countDocuments({ status: 'open' })).toBe(2);
  });

  it('allows a new open incident once the previous one is resolved', async () => {
    const first = await openIncident();
    await Incident.updateOne(
      { _id: first._id },
      { $set: { status: 'resolved', resolvedAt: new Date() } },
    );

    await expect(openIncident()).resolves.toBeDefined();
    expect(await Incident.countDocuments({ status: 'open' })).toBe(1);
  });

  it('defaults to open with no resolvedAt and no notifyError', async () => {
    const incident = await openIncident();

    expect(incident.status).toBe('open');
    expect(incident.resolvedAt).toBeNull();
    expect(incident.notifyError).toBeNull();
  });
});
