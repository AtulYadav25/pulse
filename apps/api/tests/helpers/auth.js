import request from 'supertest';

/** Registers a user and returns { token, user, auth } where auth is the Authorization header value. */
export async function registerUser(app, email = 'owner@example.com') {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ email, password: 'correct-horse-battery' });
  return { token: res.body.token, user: res.body.user, auth: `Bearer ${res.body.token}` };
}
