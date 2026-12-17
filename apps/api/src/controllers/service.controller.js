import {
  createService,
  deleteService,
  getService,
  listServices,
  rotateServiceToken,
  updateService,
} from '../services/service.service.js';
import { listRecentMetrics } from '../services/metric.service.js';

// All routes run after authJwt, so req.user is the logged-in user.

// POST /api/services -> 201 { service, token }   (token shown only here)
export async function create(req, res) {
  const { service, token } = await createService(req.user._id, req.body);
  res.status(201).json({ service, token });
}

// GET /api/services -> 200 { services }
export async function list(req, res) {
  res.json({ services: await listServices(req.user._id) });
}

// GET /api/services/:id -> 200 { service }
export async function get(req, res) {
  res.json({ service: await getService(req.user._id, req.params.id) });
}

// PATCH /api/services/:id -> 200 { service }
export async function update(req, res) {
  res.json({ service: await updateService(req.user._id, req.params.id, req.body) });
}

// DELETE /api/services/:id -> 204
export async function remove(req, res) {
  await deleteService(req.user._id, req.params.id);
  res.status(204).end();
}

// POST /api/services/:id/rotate-token -> 200 { service, token }   (new token shown only here)
export async function rotateToken(req, res) {
  const { service, token } = await rotateServiceToken(req.user._id, req.params.id);
  res.json({ service, token });
}

// GET /api/services/:id/metrics?minutes=30 -> 200 { metrics }   (oldest first, at most 500)
export async function metrics(req, res) {
  const { minutes } = req.validatedQuery;
  res.json({ metrics: await listRecentMetrics(req.user._id, req.params.id, minutes) });
}
