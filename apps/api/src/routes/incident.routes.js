import { Router } from 'express';
import { listAll } from '../controllers/incident.controller.js';
import { authJwt } from '../middleware/authJwt.js';
import { validate } from '../middleware/validate.js';
import { incidentsQuerySchema } from '../validation/incident.schemas.js';

// /api/incidents  (one service's incidents live under /api/services/:id/incidents)
const router = Router();

router.use(authJwt);

router.get('/', validate({ query: incidentsQuerySchema }), listAll);

export default router;
