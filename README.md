# Pulse

Want to know if your Node.js app is alive or down, and get notified when something bad happens to
it? That is what Pulse is built for.

You set the rules, and Pulse notifies you when one is broken. For example:

- "If RAM (heap) usage is above 160 MB, notify me." Pulse does.
- "If the app is down for more than 30 seconds, notify me." Pulse does.





You get **one alert when the problem starts and one when it is resolved**, not a flood of messages.

**Demo video:** 

https://github.com/user-attachments/assets/7a128b1b-0945-437b-b50e-c5d75b990cc9

## What's inside

Pulse has three parts:

| Part                     | Folder                 | What it does                                                                                                  |
| ------------------------ | ---------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Dashboard** (frontend) | `apps/web`             | The UI: your services, their status, metric charts, rules and incidents.                                      |
| **API** (backend)        | `apps/api`             | The REST API routes, the database, and the evaluator that checks rules and sends alerts.                      |
| **Agent** (package)      | `packages/pulse-agent` | Installed in the app you want to monitor, on its own server. Sends the app's stats to Pulse every 10 seconds. |

There is also `apps/sample-app`, a small demo app that uses the agent, with routes that leak and
free memory so you can see an alert happen.

## Features

- Register and log in (JWT). Each user sees only their own services.
- Add a service and get a secret token (shown once, stored only as a hash). Rotate it any time.
- **Agent library** (`pulse-agent`): one `start()` call sends heap, RSS, system memory, CPU, load
  average and uptime every 10 seconds.
- **Two rule types:**
  - **Threshold:** a metric crosses a value for N samples in a row (e.g. heap > 160 MB for 3 samples).
  - **Heartbeat:** no data for N seconds.
- **Evaluator:** checks every rule every 10 seconds, opens and resolves incidents, and never
  creates duplicate incidents or alerts.
- **Webhook alerts** on incident open and resolve (works with Slack and Discord webhooks).
- **Dashboard:** service list with status (Healthy, Degraded, Down, Unknown), charts for the last
  30 minutes, rules, incident history and settings. Refreshes every 5 seconds.

## Tech stack

| Part      | Technologies                                                     |
| --------- | ---------------------------------------------------------------- |
| API       | Node.js, Express 5, MongoDB + Mongoose, Zod, JWT, bcrypt, Helmet |
| Dashboard | React 19, Vite, React Router, TanStack Query, Recharts           |
| Agent     | Plain Node.js (no dependencies)                                  |
| Tests     | Vitest                                                           |
| Tooling   | pnpm workspaces, ESLint, Prettier, Docker (local MongoDB)        |
| Deploy    | AWS EC2, Nginx, MongoDB Atlas                                    |

## Architecture

```
 Your app + pulse-agent
     │  POST /api/ingest/metrics every 10 s
     │  Authorization: Bearer <service token>
     ▼
 Pulse API (Express) ───────────▶ MongoDB
     │                            services, metrics (7-day TTL), rules, incidents
     │
     ├─ Evaluator loop (every 10 s)
     │    reads recent metrics, applies rules,
     │    opens / resolves incidents, sends webhook alerts
     │
     ▲  REST + JWT, polls every 5 s
 React dashboard
```

## Setup

Requirements: **Node.js 20.12+**, **pnpm 10**, and MongoDB (Docker, or a MongoDB Atlas URL).

```bash
git clone https://github.com/AtulYadav25/pulse.git
cd pulse
pnpm install

# Local MongoDB (skip if you use Atlas)
docker compose up -d

# API config
cp apps/api/.env.example apps/api/.env
```

In `apps/api/.env`, set `JWT_SECRET` (32+ characters). Generate one with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

If you use Atlas, also set `MONGODB_URI`. Every option is explained in `.env.example`.

## Run

Use three terminals:

```bash
# 1. API on http://localhost:4000
cd apps/api && pnpm dev

# 2. Dashboard on http://localhost:5173
cd apps/web && pnpm dev
```

3. Open http://localhost:5173, register, click **Add service**, and copy the token.

```bash
# 3. Sample app on http://localhost:3001
cd apps/sample-app
cp .env.example .env        # paste the token into PULSE_TOKEN
pnpm start
```

Within about 10 seconds the service shows **Healthy**. Then try it:

```bash
curl "localhost:3001/leak?mb=200"   # with a rule "heap > 160 MB": Degraded + alert
curl localhost:3001/unleak          # back to Healthy, incident resolved
```

Stop the sample app (Ctrl+C) to see a heartbeat rule mark the service **Down**.

### Use the agent in your own app

```js
import { start } from 'pulse-agent';

start({ token: process.env.PULSE_TOKEN, endpoint: 'http://your-pulse-server' });
```

### Tests and checks

```bash
pnpm test            # all packages
pnpm lint
pnpm format:check
```

## Screenshots

<img width="1920" height="1080" alt="Screenshot 2026-12-18 221250" src="https://github.com/user-attachments/assets/a8ea7048-393c-42e4-8638-c35c99058375" />


<!--
![Dashboard](screenshots/dashboard.png)
![Service page](screenshots/service.png)
-->

## AI development experience (Code0)

- [My experience with Code0](ai-development/code0-experience.md): how I worked with it, what
  helped, and what I missed.
- [Tasks where I used Code0](ai-development/code0-tasks.md): specific tasks from this project.

## Known limitations

See [limitations.md](limitations.md).
