// Every call to the Pulse API goes through request(), so these rules live in ONE place:
//  - the JWT is attached to every call that needs it,
//  - every failure becomes an ApiError carrying the API's { code, message, details },
//  - a 401 on a logged-in call (expired or invalid token) triggers a logout.

// From apps/web/.env, e.g. http://localhost:4000 (the API's CORS must allow this dashboard).
// Empty: /api/... goes to the dashboard's own origin, which Vite forwards to the API in development.
const BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(status, { code = 'UNKNOWN_ERROR', message = 'Something went wrong', details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status; // 0 when the API could not be reached at all
    this.code = code;
    this.details = Array.isArray(details) ? details : [];
  }

  /**
   * Validation messages by form field, e.g. { email: 'Invalid email address' },
   * from details such as { path: 'body.email', message: 'Invalid email address' }.
   */
  fieldErrors() {
    const errors = {};
    for (const { path, message } of this.details) {
      if (typeof path !== 'string' || !path.startsWith('body.')) continue;
      const field = path.slice('body.'.length);
      errors[field] ??= message; // keep the first message per field
    }
    return errors;
  }
}

let authToken = null;
let onUnauthorized = () => {};

/** The JWT to send from now on (null after logout). Set by the auth context. */
export function setAuthToken(token) {
  authToken = token;
}

/** What to do when a logged-in call gets 401. Set by the auth context (it logs out). */
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

/**
 * Sends one request and returns the parsed JSON body (null for 204 No Content).
 * Throws ApiError on any failure. `auth: false` sends no token (login, register).
 */
export async function request(path, { method = 'GET', body, auth = true, signal } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const sendsToken = auth && Boolean(authToken);
  if (sendsToken) headers.Authorization = `Bearer ${authToken}`;

  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err; // the caller cancelled; not an API problem
    throw new ApiError(0, {
      code: 'NETWORK_ERROR',
      message: 'Cannot reach the Pulse API. Check that it is running.',
    });
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null); // e.g. an HTML error page from a proxy
  if (res.ok) return data;

  // Only for calls that sent a token: a 401 from login means "wrong password", not "log out".
  if (res.status === 401 && sendsToken) onUnauthorized();
  throw new ApiError(res.status, data?.error);
}

export const api = {
  get: (path, options) => request(path, options),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
};
