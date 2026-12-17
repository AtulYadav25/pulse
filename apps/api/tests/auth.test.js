import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { startTestDb, stopTestDb, clearTestDb } from './helpers/db.js';

const app = createApp();
const credentials = { email: 'atul@example.com', password: 'correct-horse-battery' };

const register = (body = credentials) => request(app).post('/api/auth/register').send(body);
const login = (body) => request(app).post('/api/auth/login').send(body);
const me = (token) => request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

beforeAll(startTestDb);
afterEach(clearTestDb);
afterAll(stopTestDb);

describe('POST /api/auth/register', () => {
  it('creates the user and returns 201 with the user and a token', async () => {
    const res = await register();

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'atul@example.com' });
    expect(res.body.user.id).toBeDefined();
    expect(typeof res.body.token).toBe('string');
  });

  it('stores a bcrypt hash, never the password, and never returns the hash', async () => {
    const res = await register();

    expect(res.body.user.passwordHash).toBeUndefined();
    const saved = await User.findOne({ email: credentials.email });
    expect(saved.passwordHash).not.toBe(credentials.password);
    expect(saved.passwordHash).toMatch(/^\$2[aby]\$10\$/);
  });

  it('normalises the email to trimmed lowercase', async () => {
    const res = await register({ ...credentials, email: '  Atul@Example.COM ' });

    expect(res.body.user.email).toBe('atul@example.com');
  });

  it('returns 409 when the email is already registered, in any letter case', async () => {
    await register();
    const res = await register({ ...credentials, email: 'ATUL@example.com' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('returns 400 for a short password and an invalid email', async () => {
    const res = await register({ email: 'not-an-email', password: 'short' });

    expect(res.status).toBe(400);
    const paths = res.body.error.details.map((d) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['body.email', 'body.password']));
  });

  it('returns 400 for an email longer than 254 characters', async () => {
    const res = await register({ ...credentials, email: `${'a'.repeat(250)}@example.com` });

    expect(res.status).toBe(400);
  });

  it('returns 400 for a password longer than bcrypt can use (72 bytes)', async () => {
    const res = await register({ ...credentials, password: 'x'.repeat(73) });

    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/login', () => {
  it('returns the user and a token for correct credentials', async () => {
    await register();
    const res = await login(credentials);

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(credentials.email);
    expect(typeof res.body.token).toBe('string');
  });

  it('returns 401 for a wrong password', async () => {
    await register();
    const res = await login({ ...credentials, password: 'wrong-password' });

    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid Credentials');
  });

  it('gives an unknown email exactly the same 401 as a wrong password', async () => {
    await register();
    const wrongPassword = await login({ ...credentials, password: 'wrong-password' });
    const unknownEmail = await login({ email: 'nobody@example.com', password: 'whatever1' });

    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });
});

describe('GET /api/auth/me', () => {
  it('returns the current user for a valid token', async () => {
    const { body } = await register();
    const res = await me(body.token);

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ id: body.user.id, email: credentials.email });
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('returns 401 without an Authorization header', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
  });

  it('returns 401 for a token signed with a different secret', async () => {
    const { body } = await register();
    const forged = jwt.sign({}, 'some-other-secret-that-is-long-enough', {
      subject: body.user.id,
    });

    expect((await me(forged)).status).toBe(401);
  });

  it('returns 401 for an expired token', async () => {
    const { body } = await register();
    const expired = jwt.sign(
      { exp: Math.floor(Date.now() / 1000) - 60 },
      'test-only-secret-that-is-at-least-32-characters',
      { subject: body.user.id },
    );

    expect((await me(expired)).status).toBe(401);
  });

  it('returns 401 when the user no longer exists', async () => {
    const { body } = await register();
    await User.deleteMany({});

    expect((await me(body.token)).status).toBe(401);
  });
});
