import { z } from 'zod';
import { METRIC_FIELDS } from '../models/Metric.js';
import { OPERATORS } from '../models/Rule.js';

const fields = {
  metric: z.enum(METRIC_FIELDS),
  operator: z.enum(OPERATORS),
  threshold: z.number(),
  forSamples: z.number().int().min(1).max(20),
  maxSilenceSeconds: z.number().int().min(10).max(86400),
};

// Zod reads "type" first, then checks only that type's fields.
// Fields of the other type are dropped, e.g. "metric" sent with a heartbeat rule.
export const createRuleSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('threshold'),
    enabled: z.boolean().optional(),
    metric: fields.metric,
    operator: fields.operator,
    threshold: fields.threshold,
    forSamples: fields.forSamples,
  }),
  z.object({
    type: z.literal('heartbeat'),
    enabled: z.boolean().optional(),
    maxSilenceSeconds: fields.maxSilenceSeconds,
  }),
]);

// PATCH: every field optional and checked on its own. Whether a field fits the rule's type
// is checked in rule.service.js, because only the stored rule knows its type.
// "type" itself may not change: delete the rule and create a new one instead.
export const updateRuleSchema = z
  .object({
    type: z.never({ error: 'cannot be changed; delete the rule and create a new one' }).optional(),
    enabled: z.boolean().optional(),
    metric: fields.metric.optional(),
    operator: fields.operator.optional(),
    threshold: fields.threshold.optional(),
    forSamples: fields.forSamples.optional(),
    maxSilenceSeconds: fields.maxSilenceSeconds.optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, 'provide at least one field to change');
