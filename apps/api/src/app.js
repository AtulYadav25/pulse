import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { config } from './config/env.js';
import healthRoutes from './routes/health.routes.js';
import authRoutes from './routes/auth.routes.js';
import serviceRoutes from './routes/service.routes.js';
import ingestRoutes from './routes/ingest.routes.js';
import ruleRoutes from './routes/rule.routes.js';
import incidentRoutes from './routes/incident.routes.js';
import { notFoundHandler } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { authRateLimit } from './middleware/rateLimit.js';

/**
 * Builds the Express app without starting a server.
 * server.js calls listen() on it; tests pass it straight to Supertest.
 * Options exist only so tests can override config values.
 */
export function createApp({
  authRateLimitPerMinute = config.AUTH_RATE_LIMIT_PER_MINUTE,
  trustProxy = config.TRUST_PROXY,
} = {}) {
  const app = express();

  // Number of proxies to trust for req.ip (see TRUST_PROXY in config/env.js).
  app.set('trust proxy', trustProxy);

  // Security headers (also removes the X-Powered-By header).
  app.use(helmet());
  // Browsers may call the API only from the dashboard's origin.
  app.use(cors({ origin: config.CLIENT_ORIGIN }));
  // Parse JSON bodies, rejecting anything over 100 KB.
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRateLimit(authRateLimitPerMinute), authRoutes);
  app.use('/api/services', serviceRoutes);
  app.use('/api/ingest', ingestRoutes);
  app.use('/api/rules', ruleRoutes);
  app.use('/api/incidents', incidentRoutes);

  // Order matters: these two run only if no route above answered.
  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
