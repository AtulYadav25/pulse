import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createEvaluatorLoop } from '../src/evaluator/loop.js';

// Fake timers: advanceTimersByTimeAsync moves the clock instantly, so no test really waits.
const INTERVAL = 1000;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)); // uses the fake clock
const advance = (ms) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const quickTick = () => vi.fn(async () => ({ opened: 0, resolved: 0, notifyFailures: 0 }));

describe('createEvaluatorLoop', () => {
  it('ticks at once, then once per interval', async () => {
    const tick = quickTick();
    const loop = createEvaluatorLoop({ tick, intervalMs: INTERVAL });

    loop.start();
    await advance(0);
    expect(tick).toHaveBeenCalledTimes(1);

    await advance(INTERVAL);
    expect(tick).toHaveBeenCalledTimes(2);
    await advance(INTERVAL);
    expect(tick).toHaveBeenCalledTimes(3);

    await loop.stop();
  });

  it('never overlaps: a slow tick delays the next one instead of running beside it', async () => {
    const t0 = Date.now();
    const startedAt = [];
    let active = 0;
    let maxActive = 0;
    const tick = async () => {
      startedAt.push(Date.now() - t0);
      active += 1;
      maxActive = Math.max(maxActive, active);
      await wait(2.5 * INTERVAL); // takes longer than the interval
      active -= 1;
    };
    const loop = createEvaluatorLoop({ tick, intervalMs: INTERVAL });

    loop.start();
    await advance(7000);

    // Each tick starts one interval after the previous one FINISHED: 0, 2500+1000, 6000+1000.
    expect(startedAt).toEqual([0, 3500, 7000]);
    expect(maxActive).toBe(1);

    const stopped = loop.stop();
    await advance(2500);
    await stopped;
  });

  it('logs a failing tick and keeps going', async () => {
    const tick = vi
      .fn()
      .mockRejectedValueOnce(new Error('db unavailable'))
      .mockResolvedValue({ opened: 0, resolved: 0, notifyFailures: 0 });
    const loop = createEvaluatorLoop({ tick, intervalMs: INTERVAL });

    loop.start();
    await advance(0);
    expect(console.error).toHaveBeenCalledWith('[evaluator] tick failed: db unavailable');

    await advance(INTERVAL);
    expect(tick).toHaveBeenCalledTimes(2);

    await loop.stop();
  });

  it('logs the summary when a tick opened or resolved something', async () => {
    const tick = vi.fn(async () => ({ opened: 1, resolved: 0, notifyFailures: 0 }));
    const loop = createEvaluatorLoop({ tick, intervalMs: INTERVAL });

    loop.start();
    await advance(0);

    expect(console.log).toHaveBeenCalledWith(expect.stringContaining('opened 1, resolved 0'));
    await loop.stop();
  });

  it('stop() waits for the tick in progress, then no more ticks run', async () => {
    let finished = false;
    const tick = vi.fn(async () => {
      await wait(500);
      finished = true;
    });
    const loop = createEvaluatorLoop({ tick, intervalMs: INTERVAL });
    loop.start();
    await advance(0); // tick in progress

    let stopped = false;
    loop.stop().then(() => (stopped = true));
    await advance(100);
    expect(stopped).toBe(false); // still waiting for the tick

    await advance(400);
    expect(finished).toBe(true);
    expect(stopped).toBe(true);

    await advance(10 * INTERVAL);
    expect(tick).toHaveBeenCalledTimes(1);
  });

  it('calling start() twice does not start a second loop', async () => {
    const tick = quickTick();
    const loop = createEvaluatorLoop({ tick, intervalMs: INTERVAL });

    loop.start();
    loop.start();
    await advance(0);
    expect(tick).toHaveBeenCalledTimes(1);

    await advance(INTERVAL);
    expect(tick).toHaveBeenCalledTimes(2);

    await loop.stop();
  });
});
