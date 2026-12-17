import { HEARTBEAT_FIELDS, Rule, THRESHOLD_FIELDS } from '../models/Rule.js';
import { Service } from '../models/Service.js';
import { badRequest, notFound } from '../utils/AppError.js';
import { getService } from './service.service.js';

const FIELDS_BY_TYPE = { threshold: THRESHOLD_FIELDS, heartbeat: HEARTBEAT_FIELDS };

// A rule belongs to a service, and a service to a user. A rule on someone else's
// service is treated as missing: 404.
async function findOwnedRule(ownerId, ruleId) {
  const rule = await Rule.findById(ruleId);
  if (!rule || !(await Service.exists({ _id: rule.serviceId, ownerId }))) {
    throw notFound('Rule not found');
  }
  return rule;
}

export async function createRule(ownerId, serviceId, data) {
  const service = await getService(ownerId, serviceId); // 404 if not the owner's
  // serviceId last, so nothing in the request body could ever override it.
  return Rule.create({ ...data, serviceId: service._id });
}

export async function listRules(ownerId, serviceId) {
  const service = await getService(ownerId, serviceId);
  return Rule.find({ serviceId: service._id }).sort({ createdAt: 1 });
}

export async function updateRule(ownerId, ruleId, changes) {
  const rule = await findOwnedRule(ownerId, ruleId);

  // Each field was validated on its own; here we reject fields of the other rule type,
  // e.g. maxSilenceSeconds on a threshold rule.
  const allowed = FIELDS_BY_TYPE[rule.type];
  const wrongFields = Object.keys(changes).filter(
    (field) => field !== 'enabled' && !allowed.includes(field),
  );
  if (wrongFields.length > 0) {
    throw badRequest(
      'Request validation failed',
      wrongFields.map((field) => ({
        path: `body.${field}`,
        message: `does not apply to a ${rule.type} rule`,
      })),
    );
  }

  Object.assign(rule, changes);
  await rule.save();
  return rule;
}

export async function deleteRule(ownerId, ruleId) {
  const rule = await findOwnedRule(ownerId, ruleId);
  await rule.deleteOne();
}
