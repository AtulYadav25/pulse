import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import mongoose from 'mongoose';
import { runEvaluationTick } from '../src/evaluator/tick.js';
import { Incident } from '../src/models/Incident.js';
import { Metric } from '../src/models/Metric.js';
import { Rule } from '../src/models/Rule.js';
import { Service } from '../src/models/Service.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';

beforeAll(startTestDb);
afterEach(clearTestDb);
afterAll(stopTestDb);

// A fake clock: every tick gets an explicit "now".
const NOW = new Date('2026-01-01T12:00:00Z');
const later = (seconds) => new Date(NOW.getTime() + seconds * 1000);
const secondsAgo = (seconds) => later(-seconds);

let counter = 0;
function makeService(fields = {}) {
  counter += 1;
  return Service.create({
    ownerId: new mongoose.Types.ObjectId(),
    name: `svc-${counter}`,
    tokenHash: `hash-${counter}`,
    tokenPrefix: 'pls_test',
    lastSeenAt: NOW,
    ...fields,
  });
}

// heapUsedMB values NEWEST FIRST, 10 seconds apart, the newest at `newestAt`.
function addHeap(serviceId, values, newestAt = NOW) {
  return Metric.create(
    values.map((heapUsedMB, i) => ({
      serviceId,
      ts: new Date(newestAt.getTime() - i * 10_000),
      heapUsedMB,
      rssMB: 1,
      systemMemUsedPercent: 1,
      cpuPercent: 1,
      loadAvg1: 0,
      uptimeSec: 1,
    })),
  );
}

const heapRule = (serviceId) =>
  Rule.create({
    serviceId,
    type: 'threshold',
    metric: 'heapUsedMB',
    operator: '>',
    threshold: 150,
    forSamples: 3,
  });
const heartbeatRule = (serviceId) =>
  Rule.create({ serviceId, type: 'heartbeat', maxSilenceSeconds: 30 });

// A fake notifier that records every call instead of sending anything.
function fakeNotifier() {
  const notifier = async (args) => {
    notifier.calls.push(args);
  };
  notifier.calls = [];
  return notifier;
}

const tick = (notifier, now = NOW) => runEvaluationTick({ now, notifier, staleAfterSeconds: 60 });
const statusOf = async (service) => (await Service.findById(service._id)).status;

describe('runEvaluationTick: threshold rule', () => {
  it('opens one incident and sends one alert when the metric breaches', async () => {
    const service = await makeService();
    const rule = await heapRule(service._id);
    await addHeap(service._id, [170, 190, 160]);
    const notifier = fakeNotifier();

    const summary = await tick(notifier);

    const incidents = await Incident.find();
    expect(incidents).toHaveLength(1);
    expect(incidents[0]).toMatchObject({ status: 'open', peakValue: 190 });
    expect(incidents[0].openedAt).toEqual(NOW);
    expect(incidents[0].ruleId).toEqual(rule._id);
    expect(notifier.calls).toHaveLength(1);
    expect(notifier.calls[0]).toMatchObject({ event: 'incident.opened' });
    expect(notifier.calls[0].service.name).toBe(service.name);
    expect(summary).toEqual({ opened: 1, resolved: 0, notifyFailures: 0 });
    expect(await statusOf(service)).toBe('degraded');
  });

  it('does not duplicate the incident or the alert on the next tick', async () => {
    const service = await makeService();
    await heapRule(service._id);
    await addHeap(service._id, [200, 200, 200]);
    const notifier = fakeNotifier();

    await tick(notifier);
    await tick(notifier, later(10));

    expect(await Incident.countDocuments()).toBe(1);
    expect(notifier.calls).toHaveLength(1);
  });

  it('resolves the incident and sends one alert when the metric recovers', async () => {
    const service = await makeService();
    await heapRule(service._id);
    await addHeap(service._id, [200, 200, 200]);
    const notifier = fakeNotifier();
    await tick(notifier);

    await addHeap(service._id, [100], later(10));
    const summary = await tick(notifier, later(10));

    const incident = await Incident.findOne();
    expect(incident.status).toBe('resolved');
    expect(incident.resolvedAt).toEqual(later(10));
    expect(notifier.calls.map((call) => call.event)).toEqual([
      'incident.opened',
      'incident.resolved',
    ]);
    expect(summary.resolved).toBe(1);
    expect(await statusOf(service)).toBe('healthy');
  });

  it('creates exactly one incident and one alert when two ticks run at the same time', async () => {
    const service = await makeService();
    await heapRule(service._id);
    await addHeap(service._id, [200, 200, 200]);
    const notifier = fakeNotifier();

    await Promise.all([tick(notifier), tick(notifier)]);

    expect(await Incident.countDocuments()).toBe(1);
    expect(notifier.calls).toHaveLength(1);
  });
});

describe('runEvaluationTick: heartbeat rule', () => {
  it('opens when the service is silent too long (down), and resolves when it reports again', async () => {
    const service = await makeService({ lastSeenAt: secondsAgo(45) });
    await heartbeatRule(service._id);
    const notifier = fakeNotifier();

    await tick(notifier);
    expect(await statusOf(service)).toBe('down');
    expect((await Incident.findOne()).peakValue).toBe(45);

    await Service.updateOne({ _id: service._id }, { $set: { lastSeenAt: later(5) } });
    await tick(notifier, later(10));

    expect((await Incident.findOne()).status).toBe('resolved');
    expect(notifier.calls.map((call) => call.event)).toEqual([
      'incident.opened',
      'incident.resolved',
    ]);
    expect(await statusOf(service)).toBe('healthy');
  });
});

describe('runEvaluationTick: service status', () => {
  it('is healthy when reported with nothing open, unknown when never reported', async () => {
    const reported = await makeService();
    const neverReported = await makeService({ lastSeenAt: null });
    await heartbeatRule(neverReported._id);

    await tick(fakeNotifier());

    expect(await statusOf(reported)).toBe('healthy');
    expect(await statusOf(neverReported)).toBe('unknown');
  });
});

describe('runEvaluationTick: notifier failures', () => {
  it('keeps the incident, stores notifyError and finishes the tick', async () => {
    const service = await makeService();
    await heapRule(service._id);
    await addHeap(service._id, [200, 200, 200]);
    const failing = async () => {
      throw new Error('webhook timed out');
    };

    const summary = await tick(failing);

    const incident = await Incident.findOne();
    expect(incident.status).toBe('open');
    expect(incident.notifyError).toBe('webhook timed out');
    expect(summary).toEqual({ opened: 1, resolved: 0, notifyFailures: 1 });
    expect(await statusOf(service)).toBe('degraded');
  });
});

describe('runEvaluationTick: rule disabled or deleted with an open incident', () => {
  async function openThenChangeRule(change) {
    const service = await makeService();
    const rule = await heapRule(service._id);
    await addHeap(service._id, [200, 200, 200]);
    const notifier = fakeNotifier();
    await tick(notifier);

    await change(rule);
    await tick(notifier, later(10));
    return { service, notifier };
  }

  it('resolves the incident and sends a resolved alert when the rule is disabled', async () => {
    const { service, notifier } = await openThenChangeRule((rule) =>
      Rule.updateOne({ _id: rule._id }, { $set: { enabled: false } }),
    );

    expect((await Incident.findOne()).status).toBe('resolved');
    expect(notifier.calls).toHaveLength(2);
    expect(notifier.calls[1].event).toBe('incident.resolved');
    expect(notifier.calls[1].message).toMatch(/rule disabled or deleted/);
    expect(await statusOf(service)).toBe('healthy');
  });

  it('resolves the incident and sends a resolved alert when the rule is deleted', async () => {
    const { notifier } = await openThenChangeRule((rule) => rule.deleteOne());

    expect((await Incident.findOne()).status).toBe('resolved');
    expect(notifier.calls[1]).toMatchObject({ event: 'incident.resolved', rule: null });
  });
});
