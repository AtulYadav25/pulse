import { config } from '../config/env.js';
import { Incident } from '../models/Incident.js';
import { Metric } from '../models/Metric.js';
import { Rule } from '../models/Rule.js';
import { Service } from '../models/Service.js';
import { createWebhookNotifier } from '../services/alert.service.js';
import { evaluateRule } from './evaluateRule.js';

const DUPLICATE_KEY = 11000;

/**
 * One pass of the evaluator: apply every enabled rule, open/resolve incidents,
 * notify once per change, recompute each service's status.
 * `now` and `notifier` are parameters so tests can drive it without waiting.
 */
export async function runEvaluationTick({
  now = new Date(),
  notifier = createWebhookNotifier(),
  staleAfterSeconds = config.STALE_AFTER_SECONDS,
} = {}) {
  const summary = { opened: 0, resolved: 0, notifyFailures: 0 };

  // 1. Load everything once.
  const [rules, services, openIncidents] = await Promise.all([
    Rule.find({ enabled: true }),
    Service.find({}),
    Incident.find({ status: 'open' }),
  ]);
  const ruleById = new Map(rules.map((rule) => [rule._id.toString(), rule]));
  const serviceById = new Map(services.map((service) => [service._id.toString(), service]));
  const openByRuleId = new Map(openIncidents.map((inc) => [inc.ruleId.toString(), inc]));

  // Called only AFTER the change is saved. A failing notifier is recorded, never thrown.
  async function notify(event, incident, service, rule, message, value = null) {
    try {
      await notifier({ event, service, rule, incident, message, value });
    } catch (err) {
      summary.notifyFailures += 1;
      await Incident.updateOne({ _id: incident._id }, { $set: { notifyError: err.message } });
    }
  }

  async function openIncident(service, rule, result) {
    let incident;
    try {
      incident = await Incident.create({
        serviceId: service._id,
        ruleId: rule._id,
        openedAt: now,
        peakValue: result.peakValue ?? result.value,
        message: result.message,
      });
    } catch (err) {
      // The partial unique index says one is already open (e.g. a parallel tick won): no alert.
      if (err.code === DUPLICATE_KEY) return;
      throw err;
    }
    summary.opened += 1;
    await notify('incident.opened', incident, service, rule, result.message, result.value);
  }

  async function resolveIncident(incident, service, rule, message, value = null) {
    // Only flips an incident that is still open, so only one caller ever notifies.
    const resolved = await Incident.findOneAndUpdate(
      { _id: incident._id, status: 'open' },
      { $set: { status: 'resolved', resolvedAt: now } },
      { new: true },
    );
    if (!resolved) return;
    summary.resolved += 1;
    await notify('incident.resolved', resolved, service, rule, message, value);
  }

  // 2. Orphans: open incidents whose rule was disabled or deleted get closed, with an alert.
  for (const incident of openIncidents) {
    if (ruleById.has(incident.ruleId.toString())) continue;
    const service = serviceById.get(incident.serviceId.toString());
    if (!service) continue;
    try {
      await resolveIncident(
        incident,
        service,
        null,
        `rule disabled or deleted: ${incident.message}`,
      );
    } catch (err) {
      console.error(`[evaluator] could not resolve incident ${incident._id}:`, err.message);
    }
  }

  // 3. Evaluate each service's rules. One failing service does not stop the others.
  const rulesByService = new Map();
  for (const rule of rules) {
    const key = rule.serviceId.toString();
    rulesByService.set(key, [...(rulesByService.get(key) ?? []), rule]);
  }
  for (const [serviceId, serviceRules] of rulesByService) {
    const service = serviceById.get(serviceId);
    if (!service) continue;
    try {
      // Fetch the newest metrics once: enough for the largest forSamples of this service.
      const sampleCount = Math.max(
        0,
        ...serviceRules.filter((rule) => rule.type === 'threshold').map((rule) => rule.forSamples),
      );
      const recentMetrics =
        sampleCount > 0
          ? await Metric.find({ serviceId: service._id }).sort({ ts: -1 }).limit(sampleCount).lean()
          : [];

      for (const rule of serviceRules) {
        const open = openByRuleId.get(rule._id.toString()) ?? null;
        const result = evaluateRule({
          rule,
          recentMetrics,
          lastSeenAt: service.lastSeenAt,
          now,
          openIncident: open,
          staleAfterSeconds,
        });
        if (result.action === 'open') await openIncident(service, rule, result);
        if (result.action === 'close') {
          await resolveIncident(open, service, rule, result.message, result.value);
        }
      }
    } catch (err) {
      console.error(`[evaluator] service ${serviceId} failed:`, err.message);
    }
  }

  // 4. Recompute every service's status from what is open now.
  const stillOpen = await Incident.find({ status: 'open' }, { serviceId: 1, ruleId: 1 }).lean();
  const down = new Set();
  const degraded = new Set();
  for (const incident of stillOpen) {
    const rule = ruleById.get(incident.ruleId.toString());
    const target = rule?.type === 'heartbeat' ? down : degraded;
    target.add(incident.serviceId.toString());
  }
  for (const service of services) {
    const id = service._id.toString();
    let status = service.lastSeenAt ? 'healthy' : 'unknown';
    if (degraded.has(id)) status = 'degraded';
    if (down.has(id)) status = 'down';
    if (status !== service.status) {
      await Service.updateOne({ _id: service._id }, { $set: { status } });
    }
  }

  return summary;
}
