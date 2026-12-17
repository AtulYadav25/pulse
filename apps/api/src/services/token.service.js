import crypto from 'node:crypto';

export const SERVICE_TOKEN_PREFIX = 'pls_';

// 24 random bytes = 48 hex characters = 192 bits: far too many to guess.
// The "pls_" prefix makes a leaked token easy to recognise (e.g. by secret scanners).
export function generateServiceToken() {
  return SERVICE_TOKEN_PREFIX + crypto.randomBytes(24).toString('hex');
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

// First 8 characters, e.g. "pls_3f9a", shown in the dashboard to tell tokens apart.
export function tokenPrefix(token) {
  return token.slice(0, 8);
}
