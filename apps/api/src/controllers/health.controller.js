import { isDbConnected } from '../config/db.js';

// GET /api/health: the API is healthy only if it can reach the database.
export function getHealth(req, res) {
  if (!isDbConnected()) {
    return res
      .status(503)
      .json({ error: { code: 'DB_UNAVAILABLE', message: 'Database is not connected' } });
  }
  res.json({ status: 'ok' });
}
