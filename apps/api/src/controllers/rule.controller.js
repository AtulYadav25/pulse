import { createRule, deleteRule, listRules, updateRule } from '../services/rule.service.js';

// POST /api/services/:id/rules -> 201 { rule }
export async function create(req, res) {
  res.status(201).json({ rule: await createRule(req.user._id, req.params.id, req.body) });
}

// GET /api/services/:id/rules -> 200 { rules }
export async function list(req, res) {
  res.json({ rules: await listRules(req.user._id, req.params.id) });
}

// PATCH /api/rules/:ruleId -> 200 { rule }
export async function update(req, res) {
  res.json({ rule: await updateRule(req.user._id, req.params.ruleId, req.body) });
}

// DELETE /api/rules/:ruleId -> 204
export async function remove(req, res) {
  await deleteRule(req.user._id, req.params.ruleId);
  res.status(204).end();
}
