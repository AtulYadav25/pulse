import { notFound } from '../utils/AppError.js';

// Mounted after every /api route: anything that reaches it matched no route.
export function notFoundHandler(req, res, next) {
  next(notFound(`Route ${req.method} ${req.originalUrl} not found`));
}
