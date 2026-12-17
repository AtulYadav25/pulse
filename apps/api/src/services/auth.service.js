import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { User } from '../models/User.js';
import { conflict, unauthorized } from '../utils/AppError.js';

// Cost factor: each step doubles the time to hash. 10 takes tens of milliseconds.
const BCRYPT_COST = 10;

// Same message for "no such email" and "wrong password", so login cannot be used
// to find out which emails are registered.
const INVALID_CREDENTIALS = 'Invalid Credentials';

// Compared against when the email does not exist, so both failures take about the same time.
const DUMMY_HASH = bcrypt.hashSync('pulse-timing-equaliser', BCRYPT_COST);

export function signToken(user) {
  return jwt.sign({}, config.JWT_SECRET, {
    subject: user.id,
    expiresIn: config.JWT_EXPIRES_IN,
    algorithm: 'HS256',
  });
}

// Throws if the token is malformed, signed with another secret, or expired.
export function verifyToken(token) {
  return jwt.verify(token, config.JWT_SECRET, { algorithms: ['HS256'] });
}

export async function registerUser({ email, password }) {
  if (await User.exists({ email })) {
    throw conflict('Email is already registered');
  }
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  // If two requests race past the check above, the unique index on email still rejects
  // the second one (E11000), which errorHandler turns into a 409.
  const user = await User.create({ email, passwordHash });
  return { user, token: signToken(user) };
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email });
  const passwordMatches = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

  if (!user || !passwordMatches) {
    throw unauthorized(INVALID_CREDENTIALS);
  }
  return { user, token: signToken(user) };
}
