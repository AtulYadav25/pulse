import { describe, it, expect, afterEach, vi } from 'vitest';
import http from 'node:http';
import {
  buildAlertPayload,
  createWebhookNotifier,
  describeRule,
  formatDuration,
} from '../src/services/alert.service.js';

const OPENED_AT = new Date('2026-01-01T12:00:00Z');
const RESOLVED_AT = new Date('2026-01-01T12:02:30Z'); // 150 seconds later

const heapRule = {
  type: 'threshold',
  metric: 'heapUsedMB',
  operator: '>',
  threshold: 150,
  forSamples: 3,
};

const openedAlert = (service = { name: 'checkout-api', webhookUrl: null }) => ({
  event: 'incident.opened',
  service,
  rule: heapRule,
  incident: { openedAt: OPENED_AT, resolvedAt: null },
  value: 182.4,
  message: 'heapUsedMB > 150 for 3 samples (now 182.4)',
});

describe('describeRule and formatDuration', () => {
  it('describes threshold, heartbeat and missing rules', () => {
    expect(describeRule(heapRule)).toBe('heapUsedMB > 150 for 3 samples');
    expect(describeRule({ type: 'heartbeat', maxSilenceSeconds: 30 })).toBe(
      'no data for more than 30s',
    );
    expect(describeRule(null)).toBe('rule disabled or deleted');
  });

  it('formats seconds, minutes and hours', () => {
    expect(formatDuration(45)).toBe('45s');
    expect(formatDuration(150)).toBe('2m 30s');
    expect(formatDuration(3900)).toBe('1h 5m');
  });
});

describe('buildAlertPayload', () => {
  it('builds an opened alert with the same line in text (Slack) and content (Discord)', () => {
    const payload = buildAlertPayload(openedAlert());

    expect(payload.event).toBe('incident.opened');
    expect(payload.text).toBe(
      '🔴 [Pulse] checkout-api: heapUsedMB > 150 for 3 samples (now 182.4)',
    );
    expect(payload.content).toBe(payload.text);
    expect(payload.data).toEqual({
      service: 'checkout-api',
      rule: 'heapUsedMB > 150 for 3 samples',
      value: 182.4,
      openedAt: OPENED_AT,
      resolvedAt: null,
      durationSeconds: null,
    });
  });

  it('builds a resolved alert with the duration', () => {
    const payload = buildAlertPayload({
      ...openedAlert(),
      event: 'incident.resolved',
      incident: { openedAt: OPENED_AT, resolvedAt: RESOLVED_AT },
      value: 100,
      message: 'recovered: heapUsedMB > 150 for 3 samples (now 100)',
    });

    expect(payload.text).toBe(
      '✅ [Pulse] checkout-api resolved: recovered: heapUsedMB > 150 for 3 samples (now 100) (after 2m 30s)',
    );
    expect(payload.data).toMatchObject({ resolvedAt: RESOLVED_AT, durationSeconds: 150 });
  });
});

// A real HTTP server on a random local port that records what it receives.
const servers = [];
async function startReceiver(respond = (res) => res.writeHead(200).end()) {
  const requests = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      requests.push({ method: req.method, contentType: req.headers['content-type'], body });
      respond(res);
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  servers.push(server);
  return { url: `http://127.0.0.1:${server.address().port}/hook`, requests, server };
}

afterEach(async () => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
  vi.restoreAllMocks();
});

describe('createWebhookNotifier', () => {
  it("POSTs the JSON payload to the service's webhook URL", async () => {
    const receiver = await startReceiver();
    const notify = createWebhookNotifier({ fallbackUrl: undefined });

    await notify(openedAlert({ name: 'checkout-api', webhookUrl: receiver.url }));

    expect(receiver.requests).toHaveLength(1);
    expect(receiver.requests[0].method).toBe('POST');
    expect(receiver.requests[0].contentType).toBe('application/json');
    expect(JSON.parse(receiver.requests[0].body)).toMatchObject({
      event: 'incident.opened',
      content: expect.stringContaining('checkout-api'),
      data: { service: 'checkout-api', value: 182.4 },
    });
  });

  it('uses the fallback URL when the service has no webhook', async () => {
    const receiver = await startReceiver();
    const notify = createWebhookNotifier({ fallbackUrl: receiver.url });

    await notify(openedAlert());

    expect(receiver.requests).toHaveLength(1);
  });

  it('only logs when there is no webhook and no fallback', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const notify = createWebhookNotifier({ fallbackUrl: undefined });

    await expect(notify(openedAlert())).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledWith(expect.stringContaining('[alert] 🔴 [Pulse] checkout-api'));
  });

  it('throws when the receiver answers with an error status', async () => {
    const receiver = await startReceiver((res) => res.writeHead(500).end());
    const notify = createWebhookNotifier({ fallbackUrl: receiver.url });

    await expect(notify(openedAlert())).rejects.toThrow('webhook responded 500');
  });

  it('throws a timeout when the receiver never answers', async () => {
    const receiver = await startReceiver(() => {}); // never responds
    const notify = createWebhookNotifier({ fallbackUrl: receiver.url, timeoutMs: 100 });

    await expect(notify(openedAlert())).rejects.toThrow('webhook timed out after 100ms');
  });

  it('throws when nothing is listening at the URL', async () => {
    const receiver = await startReceiver();
    const deadUrl = receiver.url;
    await new Promise((resolve) => receiver.server.close(resolve));
    const notify = createWebhookNotifier({ fallbackUrl: deadUrl });

    await expect(notify(openedAlert())).rejects.toThrow(/^webhook request failed/);
  });
});
