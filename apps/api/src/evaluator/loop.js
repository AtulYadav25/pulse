import { config } from '../config/env.js';
import { runEvaluationTick } from './tick.js';

/**
 * Runs the evaluator tick forever: once at start, then `intervalMs` after each
 * tick FINISHES. A recursive setTimeout (not setInterval) means a slow tick can
 * never overlap the next one.
 */
export function createEvaluatorLoop({
  tick = runEvaluationTick,
  intervalMs = config.EVAL_INTERVAL_MS,
} = {}) {
  let running = false; // started and not stopped
  let timer = null; // the scheduled next tick
  let current = null; // the tick in progress, if any

  async function runOnce() {
    timer = null;
    current = (async () => {
      try {
        const summary = await tick();
        if (summary?.opened || summary?.resolved) {
          console.log(
            `[evaluator] opened ${summary.opened}, resolved ${summary.resolved}, ` +
              `notify failures ${summary.notifyFailures}`,
          );
        }
      } catch (err) {
        // One failed tick must not kill monitoring: log it and try again next time.
        console.error(`[evaluator] tick failed: ${err.message}`);
      }
    })();
    await current;
    current = null;

    if (running) timer = setTimeout(runOnce, intervalMs);
  }

  return {
    start() {
      if (running) return; // already started: never two loops
      running = true;
      if (!current) runOnce(); // a tick still finishing after stop() will reschedule itself
    },

    /** Stops scheduling and resolves once a tick in progress has finished. */
    async stop() {
      running = false;
      clearTimeout(timer);
      timer = null;
      await current;
    },
  };
}
