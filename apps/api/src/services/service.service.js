import { Metric } from '../models/Metric.js';
import { Rule } from '../models/Rule.js';
import { Service } from '../models/Service.js';
import { conflict, notFound } from '../utils/AppError.js';
import { generateServiceToken, hashToken, tokenPrefix } from './token.service.js';

// Every query includes ownerId. A service that belongs to someone else is therefore
// indistinguishable from one that does not exist: both are a 404.

function newToken() {
  const token = generateServiceToken();
  return { token, tokenHash: hashToken(token), tokenPrefix: tokenPrefix(token) };
}

// The unique (ownerId, name) index rejects a duplicate name with E11000.
function rethrowDuplicateName(err) {
  if (err.code === 11000 && err.keyPattern?.name) {
    throw conflict('You already have a service with this name');
  }
  throw err;
}

async function findOwnedOrThrow(ownerId, serviceId) {
  const service = await Service.findOne({ _id: serviceId, ownerId });
  if (!service) throw notFound('Service not found');
  return service;
}

/** Returns the service and the full token. This is the only time the token is available. */
export async function createService(ownerId, { name, webhookUrl }) {
  const { token, ...tokenFields } = newToken();
  try {
    const service = await Service.create({
      ownerId,
      name,
      webhookUrl: webhookUrl ?? null,
      ...tokenFields,
    });
    return { service, token };
  } catch (err) {
    return rethrowDuplicateName(err);
  }
}

export async function listServices(ownerId) {
  const services = await Service.find({ ownerId }).sort({ createdAt: -1 });
  // Open incidents arrive in Step 2; until then every count is 0.
  return services.map((service) => ({ ...service.toJSON(), openIncidentCount: 0 }));
}

export async function getService(ownerId, serviceId) {
  return findOwnedOrThrow(ownerId, serviceId);
}

export async function updateService(ownerId, serviceId, changes) {
  try {
    const service = await Service.findOneAndUpdate(
      { _id: serviceId, ownerId },
      { $set: changes },
      { new: true, runValidators: true },
    );
    if (!service) throw notFound('Service not found');
    return service;
  } catch (err) {
    return rethrowDuplicateName(err);
  }
}

export async function deleteService(ownerId, serviceId) {
  const service = await Service.findOneAndDelete({ _id: serviceId, ownerId });
  if (!service) throw notFound('Service not found');
  // Remove everything that belongs to the service. Incidents (Step 2) join here.
  await Metric.deleteMany({ serviceId: service._id });
  await Rule.deleteMany({ serviceId: service._id });
}

/** Issues a new token. The old one stops working at once, because its hash is replaced. */
export async function rotateServiceToken(ownerId, serviceId) {
  const { token, ...tokenFields } = newToken();
  const service = await Service.findOneAndUpdate(
    { _id: serviceId, ownerId },
    { $set: tokenFields },
    { new: true },
  );
  if (!service) throw notFound('Service not found');
  return { service, token };
}
