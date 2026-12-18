import { api } from './client.js';

// Login and register send no token (auth: false): the user is not logged in yet.
export const authApi = {
  register: ({ email, password }) =>
    api.post('/api/auth/register', { email, password }, { auth: false }),
  login: ({ email, password }) => api.post('/api/auth/login', { email, password }, { auth: false }),
  me: () => api.get('/api/auth/me'),
};
