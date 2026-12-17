import { listAllIncidents, listServiceIncidents } from '../services/incident.service.js';

// GET /api/services/:id/incidents?status=open|resolved -> 200 { incidents }
export async function listForService(req, res) {
  const { status } = req.validatedQuery;
  res.json({ incidents: await listServiceIncidents(req.user._id, req.params.id, status) });
}

// GET /api/incidents?status=open|resolved -> 200 { incidents }   (all of the user's services)
export async function listAll(req, res) {
  const { status } = req.validatedQuery;
  res.json({ incidents: await listAllIncidents(req.user._id, status) });
}
