import { config } from '../config/env.js';

const DEFAULT_TIMEOUT_MS = 5000;

/** A rule in words, e.g. "heapUsedMB > 150 for 3 samples". */
export function describeRule(rule) {
  if (!rule) return 'rule disabled or deleted';
  if (rule.type === 'threshold') {
    return `${rule.metric} ${rule.operator} ${rule.threshold} for ${rule.forSamples} samples`;
  }
  return `no data for more than ${rule.maxSilenceSeconds}s`;
}

/** 150 -> "2m 30s", 45 -> "45s", 3900 -> "1h 5m". */
export function formatDuration(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

/**
 * The JSON body of one alert. Pure: no I/O.
 * `text` and `content` carry the same line, because Slack reads `text` and Discord reads `content`.
 */
export function buildAlertPayload({ event, service, rule, incident, value = null, message }) {
  const resolved = event === 'incident.resolved';
  const durationSeconds =
    resolved && incident.resolvedAt
      ? Math.round((incident.resolvedAt - incident.openedAt) / 1000)
      : null;

  const text = resolved
    ? `✅ [Pulse] ${service.name} resolved: ${message} (after ${formatDuration(durationSeconds)})`
    : `🔴 [Pulse] ${service.name}: ${message}`;

  return {
    event,
    text,
    content: text,
    data: {
      service: service.name,
      rule: describeRule(rule),
      value,
      openedAt: incident.openedAt,
      resolvedAt: incident.resolvedAt ?? null,
      durationSeconds,
    },
  };
}

/**
 * Returns the notifier the evaluator tick calls after each incident change.
 * Sends to the service's webhook, else the fallback URL, else only logs.
 * Throws on a timeout, a network error or a non-2xx answer; the tick stores
 * that message in the incident's notifyError and carries on.
 */
export function createWebhookNotifier({
  fallbackUrl = config.ALERT_WEBHOOK_URL,
  timeoutMs = DEFAULT_TIMEOUT_MS,
} = {}) {
  return async function webhookNotifier(alert) {
    const payload = buildAlertPayload(alert);
    const url = alert.service.webhookUrl ?? fallbackUrl;

    if (!url) {
      console.log(`[alert] ${payload.text}`);
      return;
    }

    // Abort the request if the receiver has not answered within timeoutMs.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`webhook responded ${res.status}`);
    } catch (err) {
      if (controller.signal.aborted) throw new Error(`webhook timed out after ${timeoutMs}ms`);
      if (err.message.startsWith('webhook responded')) throw err;
      throw new Error(`webhook request failed: ${err.cause?.code ?? err.message}`);
    } finally {
      clearTimeout(timer);
    }
  };
}
