**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# App directory docs

Keep the five path-named app pages. Each one is the directory doc the documentation convention requires. Strip the setup, Docker, and route catalogs that repeat another page or name routes and ports the repo no longer uses. Leave the account-event rules that the architecture page sends readers here to find.

Do not edit `docs/`, `ENV.md`, `README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `.cursor/`, `docs/proposals/`, or `.llm/`.

## Rows

R7, R18, R19, R20, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

12, 140, 151

Plan 12 keeps `docs/development/k8s/REMOTE-K8S-GITOPS.md` and the heading `## Management network access`. Plan 140 keeps `## Account events` in `docs/architecture/ARCHITECTURE.md` and the sentence that sends proxy requirements to `apps/api/APPS-API.md`. Plan 151 keeps `apps/workers/ENV.md` as the variable list for each worker command. Do not start until those pages are saved.

## Files

- apps/api/APPS-API.md
- apps/web/APPS-WEB.md
- apps/workers/APPS-WORKERS.md
- apps/management-api/APPS-MANAGEMENT-API.md
- apps/management-web/APPS-MANAGEMENT-WEB.md

## Tests

none

Documentation only. No product behavior change, so there is no unit, API, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none

These paths stay:

- `apps/api/APPS-API.md`
- `apps/web/APPS-WEB.md`
- `apps/workers/APPS-WORKERS.md`
- `apps/management-api/APPS-MANAGEMENT-API.md`
- `apps/management-web/APPS-MANAGEMENT-WEB.md`

## What stays the task page elsewhere

- Local setup, run, and Docker image builds: `docs/QUICKSTART.md`
- Variable lists: each app's `ENV.md` (do not edit those files)
- Account-event contract, publishers, and playback routes: `docs/architecture/ARCHITECTURE.md#account-events`
- Worker command scripts: `apps/workers/package.json`
- CronJob schedules: `infra/k8s/base/cron/*.cronjob.yaml`
- CronJob schedule contract: `infra/k8s/INFRA-K8S.md#cronjob-contract`
- OPML procedure: `docs/features/OPML.md`
- Management network access: `docs/development/k8s/REMOTE-K8S-GITOPS.md#management-network-access`

Do not copy those procedures back onto the app pages. Do not add a sentence that the queue is RabbitMQ. The queue in the operator pages is ActiveMQ Artemis, and these pages should not restate it.

## apps/api/APPS-API.md

Replace the file with the page below. Keep the account-event sentences as they stand in the current file (membership limit, Redis playback connection, `session.ended`, 30-minute backstop, `jwt` cookie, and the three proxy rules). Those sentences are not in the architecture page. The architecture page points at this file for the proxy rules, so they have to remain here.

```markdown
# @podverse/api

Data API for Podverse clients.

Local setup, run, and Docker image builds: [QUICKSTART](/docs/QUICKSTART.md).
Environment variables: [ENV.md](ENV.md).

## OpenAPI

The API serves its own docs. No session.

- OpenAPI UI: `/api/v2/docs`
- OpenAPI YAML: `/api/v2/docs.yaml`

Route modules live in `apps/api/src/routes/`. The OpenAPI page is the route list.

## Account event stream

The stream contract, publishers, and cross-device playback routes are
[Account events](/docs/architecture/ARCHITECTURE.md#account-events).

`playback.*` is in use for exclusive active-device handoff. The four routes
`POST /account/playback/presence`, `POST /account/playback/state`,
`POST /account/playback/commands`, and `POST /account/playback/commands/{command_id}/start-failed`
each require a membership and share a limit of 240 requests per minute per account on each API
pod. The stream carries `playback.snapshot`, `playback.state`, `playback.devices`,
`playback.command`, and `playback.start_failed`. None of those carries an SSE id. Playback
presence and state live in Redis under `podverse:playback:<account_id>:` on the API's
`podverse-api-playback` connection.

Ending a session from anywhere closes that session's streams on every pod at once, through a
`session.ended` event on `podverse:account-events`. The stream sends `session.ended` with the
signed-out notice and then ends. Streams still end after 30 minutes; that is the backstop when the
event is lost (a Redis outage) and when an account is deleted. A session-ended 401 on this route
keeps the `jwt` cookie, because `EventSource` cannot read the body.

A proxy in front of the API must:

- Not buffer `text/event-stream` responses.
- Allow idle connections longer than 25 seconds, the heartbeat interval.
- Serve HTTP/2 to browsers where possible, so open tabs do not use up the per-origin connection
  limit.
```

Delete the old endpoint bullets (`/auth/*`, `/user/*`, `/podcast/*`, `/episode/*`, `/clip/*`, `/playlist/*`). Those names are not the route modules. Do not write a new hand-maintained route list.

## apps/web/APPS-WEB.md

Replace the file with:

```markdown
# @podverse/web

Next.js application for Podverse.

Local setup, run, and Docker image builds: [QUICKSTART](/docs/QUICKSTART.md).
Environment variables: [ENV.md](ENV.md).

OPML import and export: [OPML](/docs/features/OPML.md).
```

Delete the feature bullet list, the env-file table, and the Docker sections. Quickstart already has the sidecar build and the env-file table. The feature list is not a task.

## apps/workers/APPS-WORKERS.md

Replace the file with the page below. The command example is a fenced `bash` block containing only `npm run mq_rss_run_parser -w apps/workers`.

~~~~markdown
# @podverse/workers

Background commands for Podverse.

Day-to-day parser consumers: [QUICKSTART](/docs/QUICKSTART.md) (`npm run dev:workers:parsers` from the monorepo root).

Each command is an npm script in `apps/workers/package.json`. Run it from the monorepo root:

```bash
npm run mq_rss_run_parser -w apps/workers
```

Do not `cd` into `apps/workers`.

Which variables a command checks: [ENV.md](ENV.md).

CronJob schedules are the yaml files in `infra/k8s/base/cron/`. The schedule contract is [INFRA-K8S.md](/infra/k8s/INFRA-K8S.md#cronjob-contract).
~~~~

Delete the command table, the repeated root and `cd apps/workers` examples, the Docker section, the worker-type list, the notifications scheduling section, and the local and Kubernetes checklists. The command table omits scripts that are in `package.json` (billing, v4, image shrink, add-by-rss, OPML). The scheduling section names some CronJobs correctly and omits others, including `worker-billing-reconcile`. The yaml is the schedule list. Quickstart is the consumer walkthrough. `ENV.md` already says validation is per command.

## apps/management-api/APPS-MANAGEMENT-API.md

Replace the file with:

```markdown
# @podverse/management-api

Admin API for the Podverse management system. It uses its own PostgreSQL database, separate from the app database.

Local setup and run: [QUICKSTART](/docs/QUICKSTART.md).
Environment variables: [ENV.md](ENV.md).

## OpenAPI

- OpenAPI UI: `/api/v2/docs` (management session required)
- OpenAPI YAML: `/api/v2/docs.yaml` (management session required)

Those docs use the same session check as the other management routes, including on a local
server. Beta and production should also publish this API, and management web, only on a VPN.
See [Management network access](/docs/development/k8s/REMOTE-K8S-GITOPS.md#management-network-access).

Route modules live in `apps/management-api/src/routes/`. The OpenAPI page is the route list.
```

Delete the setup steps, the per-resource route bullets, and the database port line. Do not write `5999`. `scripts/local-env/setup.sh` rewrites a management `DB_PORT` of `5999` to `5432`. Do not write an `API_PORT` default. The example file is `apps/management-api/.env.example`; the variable list is `ENV.md`. The route bullets omit billing, notification campaigns, feed merge, and flagged listeners. Do not replace them with a new list.

Keep the management-network link and the `#management-network-access` fragment. Plan 12 keeps that heading.

## apps/management-web/APPS-MANAGEMENT-WEB.md

Replace the file with:

```markdown
# @podverse/management-web

Next.js admin interface. It talks to the management API.

Local setup, run, and Docker image builds: [QUICKSTART](/docs/QUICKSTART.md).
Environment variables: [ENV.md](ENV.md).
```

Delete the setup steps, Docker sections, and env-file table. Do not write a dev-server port. The current page says port `3100`. `apps/management-web/package.json` script `dev` is `next dev -p 3102`. Quickstart is the run page.
