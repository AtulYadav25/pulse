import { describe, it, expect, afterEach, vi } from 'vitest';
import http from 'node:http';
import { collectSample, createCpuMeter, createReporter, start, stop } from '../src/index.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A real HTTP server on a random local port that records what it receives.
const servers = [];
async function startReceiver(initialStatus = 202) {
  let status = initialStatus;
  const requests = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      requests.push({ method: req.method, url: req.url, headers: req.headers, body });
      res.writeHead(status).end();
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  servers.push(server);
  return {
    endpoint: `http://127.0.0.1:${server.address().port}`,
    requests,
    server,
    setStatus: (next) => (status = next),
  };
}

afterEach(async () => {
  stop();
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
  vi.restoreAllMocks();
});

const silenceConsole = () => ({
  warn: vi.spyOn(console, 'warn').mockImplementation(() => {}),
  info: vi.spyOn(console, 'info').mockImplementation(() => {}),
});

describe('collectSample', () => {
  it('returns the six metrics as finite, non-negative numbers, percentages at most 100', () => {
    const sample = collectSample(createCpuMeter());

    expect(Object.keys(sample).sort()).toEqual(
      ['cpuPercent', 'heapUsedMB', 'loadAvg1', 'rssMB', 'systemMemUsedPercent', 'uptimeSec'].sort(),
    );
    for (const value of Object.values(sample)) {
      expect(Number.isFinite(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
    }
    expect(sample.systemMemUsedPercent).toBeLessThanOrEqual(100);
    expect(sample.cpuPercent).toBeLessThanOrEqual(100);
    expect(sample.heapUsedMB).toBeGreaterThan(0);
  });
});

describe('createCpuMeter', () => {
  // Feeds exact cpuUsage (microseconds) and clock (milliseconds) readings.
  function meterWith(readings) {
    let i = 0;
    return createCpuMeter({
      cpuUsage: () => readings[i].cpu,
      clock: () => readings[i++].at,
    });
  }

  it('is CPU time used divided by wall time elapsed, as a percent of one core', () => {
    const measure = meterWith([
      { cpu: { user: 100_000, system: 0 }, at: 1000 }, // 100 ms CPU in the first 1000 ms
      { cpu: { user: 400_000, system: 200_000 }, at: 2000 }, // +500 ms CPU in the next 1000 ms
    ]);

    expect(measure()).toBe(10);
    expect(measure()).toBe(50);
  });

  it('clamps to 100 when the process used more than one core', () => {
    const measure = meterWith([{ cpu: { user: 1_500_000, system: 500_000 }, at: 1000 }]);

    expect(measure()).toBe(100);
  });
});

describe('createReporter', () => {
  const sample = {
    heapUsedMB: 50,
    rssMB: 90,
    systemMemUsedPercent: 60,
    cpuPercent: 3,
    loadAvg1: 0.4,
    uptimeSec: 10,
  };

  it('POSTs the sample as JSON with the Bearer token to /api/ingest/metrics', async () => {
    const receiver = await startReceiver();
    const send = createReporter({ endpoint: `${receiver.endpoint}/`, token: 'pls_secret' });

    await expect(send(sample)).resolves.toBe(true);

    const [request] = receiver.requests;
    expect(request.method).toBe('POST');
    expect(request.url).toBe('/api/ingest/metrics');
    expect(request.headers.authorization).toBe('Bearer pls_secret');
    expect(request.headers['content-type']).toBe('application/json');
    expect(JSON.parse(request.body)).toEqual(sample);
  });

  it('never throws when Pulse is unreachable, and warns once per failure streak', async () => {
    const { warn, info } = silenceConsole();
    const receiver = await startReceiver();
    const deadEndpoint = receiver.endpoint;
    await new Promise((resolve) => receiver.server.close(resolve));
    const send = createReporter({ endpoint: deadEndpoint, token: 'pls_secret' });

    await expect(send(sample)).resolves.toBe(false);
    await expect(send(sample)).resolves.toBe(false);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(info).not.toHaveBeenCalled();
  });

  it('treats an error status as a failure and says when the token is rejected', async () => {
    const { warn } = silenceConsole();
    const receiver = await startReceiver(401);
    const send = createReporter({ endpoint: receiver.endpoint, token: 'pls_wrong' });

    await expect(send(sample)).resolves.toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('token rejected (401)'));
  });

  it('logs once when sending works again after failures', async () => {
    const { warn, info } = silenceConsole();
    const receiver = await startReceiver(500);
    const send = createReporter({ endpoint: receiver.endpoint, token: 't' });

    await expect(send(sample)).resolves.toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Pulse answered 500'));

    receiver.setStatus(202); // Pulse is back
    await expect(send(sample)).resolves.toBe(true);
    await expect(send(sample)).resolves.toBe(true);

    expect(info).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('start / stop', () => {
  it('sends at once, then every interval, and stop() ends it', async () => {
    const receiver = await startReceiver();

    start({ token: 'pls_secret', endpoint: receiver.endpoint, intervalMs: 50 });
    await vi.waitFor(() => expect(receiver.requests.length).toBeGreaterThanOrEqual(3), {
      timeout: 2000,
    });

    stop();
    await sleep(100); // let a send that was already in flight arrive
    const countAfterStop = receiver.requests.length;
    await sleep(200);
    expect(receiver.requests.length).toBe(countAfterStop);
  });

  it('warns and does nothing when the token or endpoint is missing', () => {
    const { warn } = silenceConsole();

    expect(() => start({ endpoint: 'http://localhost:4000' })).not.toThrow();
    expect(() => start()).not.toThrow();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('token and endpoint are required'));
  });

  it('ignores a second start() while running', async () => {
    const { warn } = silenceConsole();
    const receiver = await startReceiver();

    start({ token: 't', endpoint: receiver.endpoint, intervalMs: 10_000 });
    start({ token: 't', endpoint: receiver.endpoint, intervalMs: 10_000 });

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('already started'));
    await vi.waitFor(() => expect(receiver.requests).toHaveLength(1));
  });
});
