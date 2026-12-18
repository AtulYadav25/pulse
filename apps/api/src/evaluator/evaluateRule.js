// The evaluator's decision, as a PURE function: no database, no clock, no I/O.
// Everything it needs is passed in, so tests can call it with plain objects.
//
// Returns { action: 'open' | 'close' | 'none', value?, peakValue?, message? }

const COMPARE = {
  '>': (a, b) => a > b,
  '>=': (a, b) => a >= b,
  '<': (a, b) => a < b,
  '<=': (a, b) => a <= b,
};

// recentMetrics is sorted NEWEST FIRST.
// Returns null when there is not enough fresh data to decide either way.
function checkThreshold(rule, recentMetrics, now, staleAfterSeconds) {
  const { metric, operator, threshold, forSamples } = rule;

  if (recentMetrics.length < forSamples) return null;

  const newestAgeSeconds = (now - recentMetrics[0].ts) / 1000;
  if (newestAgeSeconds > staleAfterSeconds) return null; // gone quiet: heartbeat's job

  const values = recentMetrics.slice(0, forSamples).map((sample) => sample[metric]);
  const breach = values.every((value) => COMPARE[operator](value, threshold));

  return {
    breach,
    value: values[0],
    peakValue: Math.max(...values),
    label: `${metric} ${operator} ${threshold} for ${forSamples} samples`,
  };
}

// Returns null when the service has never reported.
function checkHeartbeat(rule, lastSeenAt, now) {
  if (!lastSeenAt) return null;

  const silenceSeconds = (now - lastSeenAt) / 1000;

  return {
    breach: silenceSeconds > rule.maxSilenceSeconds,
    value: Math.round(silenceSeconds),
    label: `no data for more than ${rule.maxSilenceSeconds}s`,
  };
}

export function evaluateRule({
  rule,
  recentMetrics,
  lastSeenAt,
  now,
  openIncident,
  staleAfterSeconds,
}) {
  let check = null;
  if (rule.type === 'threshold')
    check = checkThreshold(rule, recentMetrics, now, staleAfterSeconds);
  if (rule.type === 'heartbeat') check = checkHeartbeat(rule, lastSeenAt, now);

  if (!check) return { action: 'none' };

  const { breach, value, peakValue, label } = check;

  // The decision table from section 9.3: alert on a change of state only.
  if (breach && !openIncident) {
    return { action: 'open', value, peakValue, message: `${label} (now ${value})` };
  }
  if (!breach && openIncident) {
    return { action: 'close', value, message: `recovered: ${label} (now ${value})` };
  }
  return { action: 'none', value };
}
