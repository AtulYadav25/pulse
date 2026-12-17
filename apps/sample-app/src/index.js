import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { start, stop } from 'pulse-agent';
import { createApp } from './app.js';

// apps/sample-app/.env, if present (copy .env.example and paste the service token).
const envFile = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

// `||`, not `??`: an empty PORT= in .env must fall back to 3001, not become port 0 (random).
const port = Number(process.env.PORT || 3001);
const endpoint = process.env.PULSE_ENDPOINT || 'http://localhost:4000';

// With no PULSE_TOKEN the agent only warns; the app still runs.
start({ token: process.env.PULSE_TOKEN, endpoint });

const server = createApp().listen(port, () => {
  console.log(`Sample app on http://localhost:${port} (reporting to ${endpoint})`);
  console.log('Try /ok, /leak?mb=50 and /unleak');
});

function shutdown() {
  stop();
  server.close(() => process.exit(0));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
