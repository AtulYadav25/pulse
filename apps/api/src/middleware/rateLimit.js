import { rateLimit } from 'express-rate-limit';
import { AppError } from '../utils/AppError.js';

/**
 * Limits how often one IP address may call the auth routes, so passwords cannot be
 * guessed at full speed and bcrypt work cannot be used to slow the server down.
 * Counts are kept in memory, per API process.
 */
export function authRateLimit(limitPerMinute) {
  return rateLimit({
    windowMs: 60 * 1000,
    limit: limitPerMinute,
    // Send the standard RateLimit headers so clients can see how long to wait.
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // Answer in the same error shape as every other error.
    handler: (req, res, next) => {
      next(new AppError(429, 'RATE_LIMITED', 'Too many requests, please try again later'));
    },
  });
}
