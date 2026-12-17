import { User } from '../models/User.js';
import { verifyToken } from '../services/auth.service.js';
import { unauthorized } from '../utils/AppError.js';

/**
 * Protects a route: requires "Authorization: Bearer <JWT>" and puts the user on req.user.
 * Anything wrong (no header, bad or expired token, deleted user) is a 401.
 */
export async function authJwt(req, res, next) {
  const [scheme, token] = (req.get('Authorization') ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(unauthorized());
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return next(unauthorized('Invalid or expired token'));
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    return next(unauthorized('Invalid or expired token'));
  }

  req.user = user;
  next();
}
