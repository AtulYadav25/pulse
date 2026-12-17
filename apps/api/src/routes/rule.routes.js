import { Router } from 'express';
import { remove, update } from '../controllers/rule.controller.js';
import { authJwt } from '../middleware/authJwt.js';
import { validate } from '../middleware/validate.js';
import { updateRuleSchema } from '../validation/rule.schemas.js';

// /api/rules/:ruleId  (creating and listing live under /api/services/:id/rules)
const router = Router();

router.use(authJwt);

router.patch('/:ruleId', validate({ body: updateRuleSchema }), update);
router.delete('/:ruleId', remove);

export default router;
