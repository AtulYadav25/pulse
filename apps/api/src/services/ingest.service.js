import { Metric } from '../models/Metric.js';
import { Service } from '../models/Service.js';

// Every metrics call also counts as a heartbeat (brief: glossary).
export async function recordMetrics(service, sample, now = new Date()) {
  await Metric.create({ serviceId: service._id, ts: now, ...sample });
  await Service.updateOne({ _id: service._id }, { $set: { lastSeenAt: now } });
}

// "I am alive" with no data, e.g. from a cron job using curl.
export async function recordHeartbeat(service, now = new Date()) {
  await Service.updateOne({ _id: service._id }, { $set: { lastSeenAt: now } });
}
