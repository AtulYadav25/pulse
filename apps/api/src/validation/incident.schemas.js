import { z } from 'zod';
import { INCIDENT_STATUSES } from '../models/Incident.js';

// ?status=open or ?status=resolved; leave it out to get both.
export const incidentsQuerySchema = z.object({
  status: z.enum(INCIDENT_STATUSES).optional(),
});
