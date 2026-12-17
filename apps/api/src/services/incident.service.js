import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { getService } from './service.service.js';

// Keeps a response small even for a service with a long history.
export const INCIDENTS_QUERY_LIMIT = 100;

// Open incidents first ("open" sorts before "resolved"), then the newest first.
const OPEN_FIRST_THEN_NEWEST = { status: 1, openedAt: -1 };

function findIncidents(serviceFilter, status) {
  const filter = { serviceId: serviceFilter };
  if (status) filter.status = status;
  return Incident.find(filter).sort(OPEN_FIRST_THEN_NEWEST).limit(INCIDENTS_QUERY_LIMIT);
}

/** Incidents of one of the owner's services. Another user's service is a 404. */
export async function listServiceIncidents(ownerId, serviceId, status) {
  const service = await getService(ownerId, serviceId); // 404 if not the owner's
  return findIncidents(service._id, status);
}

/** Incidents across all of the owner's services. */
export async function listAllIncidents(ownerId, status) {
  const serviceIds = await Service.find({ ownerId }).distinct('_id');
  return findIncidents({ $in: serviceIds }, status);
}
