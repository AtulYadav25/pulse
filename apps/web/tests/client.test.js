import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { api, ApiError, request, setAuthToken, setUnauthorizedHandler } from '../src/api/client.js';

// A fake fetch that answers with `status` and `body`, and records what it was called with.
function answer(status, body) {
  const fetchMock = vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      if (body === undefined) throw new SyntaxError('Unexpected end of JSON input');
      return body;
    },
  }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
const sentHeaders = (fetchMock) => fetchMock.mock.calls[0][1].headers;

let onUnauthorized;
beforeEach(() => {
  setAuthToken(null);
  onUnauthorized = vi.fn();
  setUnauthorizedHandler(onUnauthorized);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('request', () => {
  it('returns the parsed JSON body', async () => {
    answer(200, { services: [] });

    expect(await api.get('/api/services')).toEqual({ services: [] });
  });

  it('attaches the JWT once one is set', async () => {
    const fetchMock = answer(200, {});
    setAuthToken('jwt-123');

    await api.get('/api/services');

    expect(sentHeaders(fetchMock).Authorization).toBe('Bearer jwt-123');
  });

  it('sends no token when auth is false (login, register)', async () => {
    const fetchMock = answer(200, {});
    setAuthToken('jwt-123');

    await api.post('/api/auth/login', { email: 'a@b.co', password: 'x' }, { auth: false });

    expect(sentHeaders(fetchMock).Authorization).toBeUndefined();
  });

  it('sends a JSON body with the right method and content type', async () => {
    const fetchMock = answer(201, {});

    await api.post('/api/services', { name: 'checkout' });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/services');
    expect(init.method).toBe('POST');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.body).toBe('{"name":"checkout"}');
  });

  it('returns null for 204 No Content', async () => {
    answer(204);

    expect(await api.delete('/api/services/1')).toBeNull();
  });
});

describe('errors', () => {
  it("throws an ApiError carrying the API's code, message and details", async () => {
    answer(400, {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: [
          { path: 'body.email', message: 'Invalid email address' },
          { path: 'body.password', message: 'Too short' },
          { path: 'body.password', message: 'second message is ignored' },
          { path: 'query.minutes', message: 'not a form field' },
        ],
      },
    });

    const err = await request('/api/auth/register', { method: 'POST', body: {} }).catch((e) => e);

    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
    expect(err.message).toBe('Request validation failed');
    expect(err.fieldErrors()).toEqual({ email: 'Invalid email address', password: 'Too short' });
  });

  it('logs out on a 401 when a token was sent (expired or invalid JWT)', async () => {
    answer(401, { error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' } });
    setAuthToken('expired');

    await expect(api.get('/api/services')).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('does not log out on a 401 from login (wrong password)', async () => {
    answer(401, { error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' } });

    await expect(
      api.post('/api/auth/login', { email: 'a@b.co', password: 'wrong' }, { auth: false }),
    ).rejects.toMatchObject({ status: 401, message: 'Invalid email or password' });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('turns an unreachable API into a NETWORK_ERROR with status 0', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed');
      }),
    );

    await expect(api.get('/api/services')).rejects.toMatchObject({
      status: 0,
      code: 'NETWORK_ERROR',
    });
  });

  it('handles an error response that is not JSON (e.g. a proxy error page)', async () => {
    answer(502);

    await expect(api.get('/api/services')).rejects.toMatchObject({
      status: 502,
      code: 'UNKNOWN_ERROR',
      message: 'Something went wrong',
    });
  });
});
