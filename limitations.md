# Known Limitations

Pulse is a small monitoring and alerting app. These are the limits it has on purpose, or has not solved yet.

## Scope

- **Pulse does not manage infrastructure.** It detects problems and alerts. It does not restart, reroute or autoscale anything.
- **No traces, and no log collection** (log collection is planned for Phase 2).
- **Single user per account.** There are no teams or roles.

## Evaluator

- **It scans everything each tick.** Every 10 seconds the evaluator loads all services, enabled rules and open incidents, and runs one metrics query per service that has threshold rules. That is fine for a small deployment (a few to a few hundred services) and keeps the code simple, but it is not designed for thousands of services. Scaling it would mean loading only services with rules or open incidents, batching the metric queries, processing services in batches, or evaluating threshold rules when metrics arrive.
- **It runs inside the API process.** Running more than one API instance would evaluate twice. The partial unique index still prevents duplicate incidents, but alerts could repeat.
- **Detection delay.** A problem is noticed on the next tick (up to `EVAL_INTERVAL_MS`, 10 seconds by default). A threshold rule also needs `forSamples` breaching samples in a row, and the agent sends one every 10 seconds.

## Alerts

- **Webhooks only.** There is no email or SMS.
- **One alert when an incident opens and one when it resolves.** There are no repeat or escalating reminders while it stays open.
- **No retries.** If a webhook fails or times out, the failure is stored on the incident (`notifyError`) and the alert is not sent again.
- **Webhook URLs are not restricted to public addresses.** The API sends a POST to whatever http(s) URL the user enters, which could point to an internal address (a server-side request forgery risk). That is acceptable for a single-user demo. A shared deployment should block private and link-local addresses.

## Data

- Metrics are kept at full resolution for 7 days (TTL index), with no downsampling.
- `cpuPercent` is the process's CPU usage as a percentage of **one** core.

## Dashboard and auth

- The dashboard polls every 5 seconds instead of receiving pushed updates.
- The JWT is stored in `localStorage`. There are no refresh tokens, no password reset and no email verification.

## Deployment

- **No HTTPS.** The demo deployment serves the dashboard and API over plain HTTP through Nginx, so passwords and JWTs are not encrypted on the way. Port 80 is kept limited to known IPs. The fix is a domain name and a Let's Encrypt certificate (Certbot) on the same Nginx.
- **The token Copy button needs HTTPS.** Browsers allow clipboard access only on https or localhost; on plain http the dashboard asks the user to select the token and copy it by hand.
- **Nothing monitors Pulse itself.** If the API instance stops, no alert is sent. A real setup would add an outside uptime check on `/api/health`.
- **The rate limit is kept in memory**, per API process: counts reset on restart and are not shared between instances.
- **The API cannot run on a serverless platform** (such as Vercel). The evaluator is a loop that must run every 10 seconds between requests, so the API needs a long-running process.
