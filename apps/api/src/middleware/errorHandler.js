import mongoose from 'mongoose';
import { config } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const errorBody = (code, message, details) => ({
  error: details === undefined ? { code, message } : { code, message, details },
});

/**
 * Maps any error to { status, body } in the standard shape:
 *   { error: { code, message, details? } }
 * Kept separate from the middleware so it can be tested directly.
 */
export function toErrorResponse(err, { isProduction }) {
  // Errors we threw on purpose (validation, auth, not found, conflict).
  if (err instanceof AppError) {
    return { status: err.status, body: errorBody(err.code, err.message, err.details) };
  }

  // express.json() could not parse the body.
  if (err.type === 'entity.parse.failed') {
    return { status: 400, body: errorBody('INVALID_JSON', 'Request body is not valid JSON') };
  }

  // express.json() rejected a body over the size limit.
  if (err.type === 'entity.too.large') {
    return { status: 413, body: errorBody('PAYLOAD_TOO_LARGE', 'Request body is too large') };
  }

  // MongoDB unique index violation, e.g. an email that is already registered.
  if (err.code === 11000) {
    return {
      status: 409,
      body: errorBody('CONFLICT', 'A record with the same unique value already exists'),
    };
  }

  // A malformed id such as /api/services/abc. Answer exactly like a missing record.
  if (err instanceof mongoose.Error.CastError) {
    return { status: 404, body: errorBody('NOT_FOUND', 'Not found') };
  }

  // Anything else is a bug. Show details while developing, never in production.
  if (isProduction) {
    return { status: 500, body: errorBody('INTERNAL_ERROR', 'Internal server error') };
  }
  return {
    status: 500,
    body: errorBody('INTERNAL_ERROR', err.message, { stack: err.stack?.split('\n') }),
  };
}

// Express recognises error middleware by its four arguments, so _next must stay.
export function errorHandler(err, req, res, _next) {
  const { status, body } = toErrorResponse(err, {
    isProduction: config.NODE_ENV === 'production',
  });
  if (status >= 500) {
    console.error(err);
  }
  res.status(status).json(body);
}
