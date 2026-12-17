import { Service } from '../models/Service.js';
import { hashToken } from '../services/token.service.js';
import { unauthorized } from '../utils/AppError.js';
import { readBearerToken } from '../utils/bearerToken.js';

/**
 * Protects the ingest routes: requires "Authorization: Bearer <service token>".
 * The token is hashed first and the hash is looked up, because only hashes are stored.
 * On success the service is on req.service; otherwise 401.
 */
export async function authServiceToken(req, res, next) {
  const token = readBearerToken(req);
  if (!token) {
    return next(unauthorized('Service token required'));
  }

  const service = await Service.findOne({ tokenHash: hashToken(token) });
  if (!service) {
    return next(unauthorized('Invalid service token'));
  }

  req.service = service;
  next();
}
