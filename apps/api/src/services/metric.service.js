import { Metric } from '../models/Metric.js';
import { getService } from './service.service.js';

export const METRICS_QUERY_LIMIT = 500;

/**
 * Samples from the last `minutes` minutes for one of the owner's services, oldest first (for charts).
 * If there are more than 500, the newest 500 are returned.
 */
export async function listRecentMetrics(ownerId, serviceId, minutes, now = new Date()) {
  const service = await getService(ownerId, serviceId); // 404 if not the owner's
  const since = new Date(now.getTime() - minutes * 60 * 1000);

  const newestFirst = await Metric.find({ serviceId: service._id, ts: { $gte: since } })
    .sort({ ts: -1 })
    .limit(METRICS_QUERY_LIMIT);

  return newestFirst.reverse();
}
