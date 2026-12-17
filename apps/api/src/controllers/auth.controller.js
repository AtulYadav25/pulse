import { loginUser, registerUser } from '../services/auth.service.js';

// POST /api/auth/register -> 201 { user, token }
export async function register(req, res) {
  const { user, token } = await registerUser(req.body);
  res.status(201).json({ user, token });
}

// POST /api/auth/login -> 200 { user, token }
export async function login(req, res) {
  const { user, token } = await loginUser(req.body);
  res.json({ user, token });
}

// GET /api/auth/me -> 200 { user }   (authJwt has already loaded req.user)
export function me(req, res) {
  res.json({ user: req.user });
}
