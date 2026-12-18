import { api } from './client.js';

// Query keys. Everything about one service starts with ['services', id], so invalidating
// serviceKeys.detail(id) refreshes the service, its metrics, rules and incidents at once.
export const SERVICES_KEY = ['services'];
export const serviceKeys = {
  detail: (id) => ['services', id],
  metrics: (id, minutes) => ['services', id, 'metrics', minutes],
  rules: (id) => ['services', id, 'rules'],
  incidents: (id) => ['services', id, 'incidents'],
};

// An empty webhook field means "no webhook". The API rejects '' as a URL.
const webhookOrUndefined = (value) => value.trim() || undefined;

export const servicesApi = {
  list: () => api.get('/api/services'),
  create: ({ name, webhookUrl }) =>
    api.post('/api/services', { name, webhookUrl: webhookOrUndefined(webhookUrl) }),
  get: (id) => api.get(`/api/services/${id}`),
  // On edit, an empty webhook is sent as null: that removes a webhook that was set before.
  update: (id, { name, webhookUrl }) =>
    api.patch(`/api/services/${id}`, { name, webhookUrl: webhookUrl.trim() || null }),
  remove: (id) => api.delete(`/api/services/${id}`),
  rotateToken: (id) => api.post(`/api/services/${id}/rotate-token`),
  metrics: (id, minutes) => api.get(`/api/services/${id}/metrics?minutes=${minutes}`),
  incidents: (id) => api.get(`/api/services/${id}/incidents`),
};

export const rulesApi = {
  list: (serviceId) => api.get(`/api/services/${serviceId}/rules`),
  create: (serviceId, body) => api.post(`/api/services/${serviceId}/rules`, body),
  update: (ruleId, changes) => api.patch(`/api/rules/${ruleId}`, changes),
  remove: (ruleId) => api.delete(`/api/rules/${ruleId}`),
};
