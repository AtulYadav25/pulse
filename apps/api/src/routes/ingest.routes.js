import { Router } from 'express';
import { ingestHeartbeat, ingestMetrics } from '../controllers/ingest.controller.js';
import { authServiceToken } from '../middleware/authServiceToken.js';
import { validate } from '../middleware/validate.js';
import { metricsSampleSchema } from '../validation/ingest.schemas.js';

const router = Router();

// Called by agents with a service token, not by logged-in users with a JWT.
router.use(authServiceToken);

router.post('/metrics', validate({ body: metricsSampleSchema }), ingestMetrics);
router.post('/heartbeat', ingestHeartbeat);

export default router;
