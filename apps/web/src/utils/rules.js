// The metric fields a threshold rule can watch (the same list as the API's Metric model).
export const METRICS = [
  { value: 'heapUsedMB', label: 'Heap used (MB)' },
  { value: 'rssMB', label: 'Process memory, RSS (MB)' },
  { value: 'systemMemUsedPercent', label: 'System memory used (%)' },
  { value: 'cpuPercent', label: 'CPU (% of one core)' },
  { value: 'loadAvg1', label: 'Load average (1 min)' },
  { value: 'uptimeSec', label: 'Uptime (seconds)' },
];

export const OPERATORS = ['>', '>=', '<', '<='];

/** A rule in words, worded exactly like the API's alerts: "heapUsedMB > 150 for 3 samples". */
export function describeRule(rule) {
  if (rule.type === 'threshold') {
    return `${rule.metric} ${rule.operator} ${rule.threshold} for ${rule.forSamples} samples`;
  }
  return `no data for more than ${rule.maxSilenceSeconds}s`;
}

// '' stays undefined, so the API answers "required" instead of us guessing a value.
const toNumber = (text) => (String(text).trim() === '' ? undefined : Number(text));

/**
 * Turns the add-rule form (all strings) into the request body for that rule type.
 * Only the fields of the chosen type are sent.
 */
export function buildRuleBody(form) {
  if (form.type === 'heartbeat') {
    return { type: 'heartbeat', maxSilenceSeconds: toNumber(form.maxSilenceSeconds) };
  }
  return {
    type: 'threshold',
    metric: form.metric,
    operator: form.operator,
    threshold: toNumber(form.threshold),
    forSamples: toNumber(form.forSamples),
  };
}
