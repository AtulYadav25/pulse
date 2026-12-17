import { z } from 'zod';

// z.number() already rejects NaN and Infinity, and strings such as "12".
const nonNegative = z.number().nonnegative();
const percent = nonNegative.max(100);

// Unknown fields (including any "ts" the agent sends) are dropped: the server sets ts.
export const metricsSampleSchema = z.object({
  heapUsedMB: nonNegative,
  rssMB: nonNegative,
  systemMemUsedPercent: percent,
  cpuPercent: percent,
  loadAvg1: nonNegative,
  uptimeSec: nonNegative,
});

export const metricsQuerySchema = z.object({
  minutes: z.coerce.number().int().min(1).max(1440).default(30),
});
