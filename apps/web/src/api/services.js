import { api } from './client.js';

// Query key for the service list: every component that reads or refreshes it uses this.
export const SERVICES_KEY = ['services'];

export const servicesApi = {
  list: () => api.get('/api/services'),
  // An empty webhook field means "no webhook": the API rejects '' as a URL, so leave it out.
  create: ({ name, webhookUrl }) =>
    api.post('/api/services', { name, webhookUrl: webhookUrl.trim() || undefined }),
};
