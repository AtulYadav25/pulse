import { Router } from 'express';
import { login, me, register } from '../controllers/auth.controller.js';
import { authJwt } from '../middleware/authJwt.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validation/auth.schemas.js';

const router = Router();

router.post('/register', validate({ body: registerSchema }), register);
router.post('/login', validate({ body: loginSchema }), login);
router.get('/me', authJwt, me);

export default router;
