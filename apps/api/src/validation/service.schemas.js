import { z } from 'zod';

const name = z.string().trim().min(1, 'is required').max(100, 'must be at most 100 characters');

// Only http(s) URLs: Pulse POSTs alerts to this address.
const webhookUrl = z
  .string()
  .max(2048, 'must be at most 2048 characters')
  .pipe(z.url({ protocol: /^https?$/, error: 'must be an http(s) URL' }));

export const createServiceSchema = z.object({
  name,
  webhookUrl: webhookUrl.nullish(),
});

// PATCH: any subset of the fields; webhookUrl: null removes the webhook.
// Unknown fields (e.g. tokenHash, ownerId) are dropped by Zod, so they can never be set.
export const updateServiceSchema = z
  .object({
    name: name.optional(),
    webhookUrl: webhookUrl.nullable().optional(),
  })
  .refine((body) => Object.keys(body).length > 0, 'provide at least one of: name, webhookUrl');
