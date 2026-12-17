import { recordHeartbeat, recordMetrics } from '../services/ingest.service.js';

// authServiceToken has already put the sending service on req.service.

// POST /api/ingest/metrics -> 202
export async function ingestMetrics(req, res) {
  await recordMetrics(req.service, req.body);
  res.status(202).json({ status: 'accepted' });
}

// POST /api/ingest/heartbeat -> 202
export async function ingestHeartbeat(req, res) {
  await recordHeartbeat(req.service);
  res.status(202).json({ status: 'accepted' });
}
