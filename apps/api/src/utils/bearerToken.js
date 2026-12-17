/** Returns the token from "Authorization: Bearer <token>", or null if the header is missing or malformed. */
export function readBearerToken(req) {
  const [scheme, token] = (req.get('Authorization') ?? '').split(' ');
  return scheme === 'Bearer' && token ? token : null;
}
