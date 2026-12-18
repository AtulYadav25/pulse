import os from 'node:os';

// pulse-agent: reports this process's stats to Pulse every `intervalMs`.
// Rule number one: it must NEVER throw into, block, or keep alive the host app.

const MB = 1024 * 1024;
const SEND_TIMEOUT_MS = 5000;
const DEFAULT_INTERVAL_MS = 10_000;

const round = (value, decimals = 1) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};
const clampPercent = (value) => Math.min(100, Math.max(0, value));

/**
 * CPU usage of THIS process as a percentage of ONE core, since the previous call:
 * (user + system CPU time used) / (wall time elapsed) * 100.
 * The first call measures from process start. Clamped to 0-100, because Pulse rejects
 * percentages above 100 and extra threads (e.g. garbage collection) can briefly exceed one core.
 * `cpuUsage` and `clock` are parameters so tests can feed exact numbers.
 */
export function createCpuMeter({
  cpuUsage = () => process.cpuUsage(), // microseconds since process start
  clock = () => performance.now(), // milliseconds since process start
} = {}) {
  let last = { cpuMicros: 0, atMs: 0 };

  return function measureCpu() {
    const { user, system } = cpuUsage();
    const now = { cpuMicros: user + system, atMs: clock() };
    const elapsedMs = now.atMs - last.atMs;
    const usedMs = (now.cpuMicros - last.cpuMicros) / 1000;
    last = now;

    if (elapsedMs <= 0) return 0;
    return round(clampPercent((usedMs / elapsedMs) * 100));
  };
}

/** One metrics sample, in the shape POST /api/ingest/metrics expects. */
export function collectSample(measureCpu) {
  const memory = process.memoryUsage();
  return {
    heapUsedMB: round(memory.heapUsed / MB),
    rssMB: round(memory.rss / MB),
    systemMemUsedPercent: round(clampPercent((1 - os.freemem() / os.totalmem()) * 100)),
    cpuPercent: measureCpu(),
    loadAvg1: round(os.loadavg()[0], 2), // always 0 on Windows
    uptimeSec: Math.round(process.uptime()),
  };
}

function describeFailure(err) {
  if (err.name === 'TimeoutError') return `timed out after ${SEND_TIMEOUT_MS}ms`;
  return err.cause?.code ?? err.message;
}

/**
 * Returns `send(sample)`, which POSTs one sample and resolves to true or false.
 * It never rejects. It warns ONCE when sending starts failing, and logs once when it works again.
 */
export function createReporter({ endpoint, token }) {
  const url = `${endpoint.replace(/\/+$/, '')}/api/ingest/metrics`;
  let failing = false;

  return async function send(sample) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(sample),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });
      if (!res.ok) {
        throw new Error(
          res.status === 401 ? 'token rejected (401)' : `Pulse answered ${res.status}`,
        );
      }
      if (failing) console.info('[pulse-agent] reconnected, sending metrics again');
      failing = false;
      return true;
    } catch (err) {
      if (!failing) {
        console.warn(
          `[pulse-agent] could not send metrics: ${describeFailure(err)}. Will retry every interval.`,
        );
      }
      failing = true;
      return false;
    }
  };
}

let running = false;
let runId = 0; // increases on every start(), so a tick from an old run never reschedules
let timer = null;

/** Starts reporting: once now, then every `intervalMs`. Never throws. */
export function start({ token, endpoint, intervalMs = DEFAULT_INTERVAL_MS } = {}) {
  if (running) {
    console.warn('[pulse-agent] already started; ignoring the second start()');
    return;
  }
  if (!token || !endpoint) {
    console.warn('[pulse-agent] not started: both token and endpoint are required');
    return;
  }

  const send = createReporter({ endpoint, token });
  const measureCpu = createCpuMeter();
  const myRun = ++runId;
  running = true;

  async function tick() {
    try {
      await send(collectSample(measureCpu));
    } catch (err) {
      console.warn(`[pulse-agent] could not collect metrics: ${err.message}`);
    }
    if (!running || myRun !== runId) return; // stopped (or restarted) meanwhile

    // Recursive setTimeout: the next send starts only after this one finished.
    // unref(): the agent's timer alone never keeps the host process alive.
    timer = setTimeout(tick, intervalMs);
    timer.unref();
  }

  tick();
}

/** Stops reporting. start() can be called again afterwards. */
export function stop() {
  running = false;
  clearTimeout(timer);
  timer = null;
}
