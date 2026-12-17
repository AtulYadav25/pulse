import express from 'express';

const MB = 1024 * 1024;
// A JS array of numbers stores each one as an 8-byte double, so this many numbers is ~1 MB
// of V8 HEAP. (A Buffer would not work: its memory lives outside the heap, so
// heapUsedMB would not move.)
const NUMBERS_PER_MB = MB / 8;
// Upper limit for the TOTAL kept by /leak, so repeated calls cannot run a small server
// (e.g. a 1 GB cloud instance) out of memory. 300 MB is well above a demo rule like
// "heapUsedMB > 150".
export const MAX_LEAK_MB = 300;

const heapUsedMB = () => Math.round((process.memoryUsage().heapUsed / MB) * 10) / 10;

export function createApp() {
  const app = express();
  const leaked = []; // each entry is ~1 MB that is never released until /unleak

  app.get('/ok', (req, res) => {
    res.json({ ok: true });
  });

  // GET /leak?mb=50 keeps ~50 MB more of heap, so a "heapUsedMB >" rule will fire.
  app.get('/leak', (req, res) => {
    const mb = req.query.mb === undefined ? 50 : Number(req.query.mb);
    if (!Number.isInteger(mb) || mb < 1 || mb > MAX_LEAK_MB) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: `mb must be an integer from 1 to ${MAX_LEAK_MB}`,
        },
      });
    }
    if (leaked.length + mb > MAX_LEAK_MB) {
      return res.status(409).json({
        error: {
          code: 'LEAK_LIMIT',
          message: `Already holding ${leaked.length} MB; the limit is ${MAX_LEAK_MB} MB. Call /unleak first.`,
        },
      });
    }
    for (let i = 0; i < mb; i += 1) {
      leaked.push(new Array(NUMBERS_PER_MB).fill(Math.random()));
    }
    res.json({ leakedMB: leaked.length, heapUsedMB: heapUsedMB() });
  });

  // GET /unleak drops everything /leak kept, so the incident can resolve.
  app.get('/unleak', (req, res) => {
    leaked.length = 0;
    // Started with --expose-gc (npm start), collect now instead of whenever V8 decides.
    if (typeof global.gc === 'function') global.gc();
    res.json({ leakedMB: 0, heapUsedMB: heapUsedMB() });
  });

  return app;
}
