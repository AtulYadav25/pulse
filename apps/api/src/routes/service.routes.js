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

export default router;
