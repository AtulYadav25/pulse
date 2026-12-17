import { Router } from 'express';
import {
  create,
  get,
  list,
  metrics,
  remove,
  rotateToken,
  update,
} from '../controllers/service.controller.js';
import { authJwt } from '../middleware/authJwt.js';
import { validate } from '../middleware/validate.js';
import { createServiceSchema, updateServiceSchema } from '../validation/service.schemas.js';
import { metricsQuerySchema } from '../validation/ingest.schemas.js';
import { create as createRule, list as listRules } from '../controllers/rule.controller.js';
import { createRuleSchema } from '../validation/rule.schemas.js';
import { listForService as listIncidents } from '../controllers/incident.controller.js';
import { incidentsQuerySchema } from '../validation/incident.schemas.js';

const router = Router();

// Every service route needs a logged-in user.
router.use(authJwt);

router.post('/', validate({ body: createServiceSchema }), create);
router.get('/', list);
router.get('/:id', get);
router.patch('/:id', validate({ body: updateServiceSchema }), update);
router.delete('/:id', remove);
router.post('/:id/rotate-token', rotateToken);
router.get('/:id/metrics', validate({ query: metricsQuerySchema }), metrics);
router.post('/:id/rules', validate({ body: createRuleSchema }), createRule);
router.get('/:id/rules', listRules);
router.get('/:id/incidents', validate({ query: incidentsQuerySchema }), listIncidents);

export default router;
