**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Lighthouse page: logged-out runbook

`tools/web-perf/lighthouse/TOOLS-WEB-PERF-LIGHTHOUSE.md` is the runbook. It still describes a signed-in suite and a test user, a Podcast Index override in `@podverse/external-services`, a feed URL without `/feeds/`, and a read of `apps/web/env/local.env`. `runAllTests` in `tools/web-perf/lighthouse/src/lighthouse-runner.ts` returns `loggedOut` only (homepage and podcast channel). The feed URL is `DEFAULT_TEST_FEED_URL` in `tools/test-assets/src/constants.ts`: `http://localhost:2111/feeds/feed-podcast-1.rss`. The parser uses `createMockPodcastIndexService` in `packages/parser/src/lib/mockPodcastIndexService.ts`. The runner loads `.env.api`, `.env.web`, and `.env.lighthouse` from `tools/web-perf/lighthouse/`. Replace the page with the runbook below. Keep the manual reset commands, because `tools/web-perf/lighthouse/src/database-setup.ts` and `src/index.ts` point the operator at this file.

## Rows

R7, R18, R19, R20, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- tools/web-perf/lighthouse/TOOLS-WEB-PERF-LIGHTHOUSE.md

## Tests

none

## Release scratchpad

none

## Issue

none

Do not open a GitHub issue. This set does not get an issue. Do not edit `.env.lighthouse.example`.

## Moves

none. The page stays at `tools/web-perf/lighthouse/TOOLS-WEB-PERF-LIGHTHOUSE.md`.

These targets stay, so the links below keep their paths:

- `tools/web-perf/lighthouse/docker/env/ENV.md` (plan 153 edits the template paths inside it and does not move it)
- `tools/test-assets/TOOLS-TEST-ASSETS.md` (this area leaves that file as it is)
- `/apps/api/.env.example`

No earlier plan moves those paths.

## Edit

Replace the whole file with:

````markdown
# Lighthouse

Playwright and Lighthouse audit the logged-out homepage and the podcast channel page of `apps/web`. The runner writes a JSON report under `tools/web-perf/lighthouse/reports/web/` and compares it with an earlier report when one exists.

## Prerequisites

- Node.js 24 (repo `.nvmrc`; the Nix flake provides it)
- Playwright browsers, once, from the repo root: `npx playwright install`
- Docker, for the test database, message queue, and key-value store
- The test-assets server (below)

## Setup

1. From `tools/web-perf/lighthouse`, copy the examples and edit them:

   ```bash
   cp .env.api.example .env.api
   cp .env.web.example .env.web
   cp .env.lighthouse.example .env.lighthouse
   ```

   The test database is port **5111**, separate from the dev database on 5432. The examples are set up for that database.

   Lighthouse does not validate env itself. It uses:

   - `apps/api/src/lib/startup/validation.ts`
   - `apps/web/scripts/validate-env.ts`

   Keep `.env.api` and `.env.web` aligned with those validators. For the API, use the same section order and variable grouping as [`apps/api/.env.example`](/apps/api/.env.example).

   The web app reads `NEXT_PUBLIC_*` from the runtime-config sidecar. `.env.web` needs `RUNTIME_CONFIG_URL` and `RUNTIME_CONFIG_PORT`.

   When the runner starts the API, it does not load `apps/api/.env`. The Lighthouse `.env.api` is the API env for the run.

   Set `WEB_PORT` in `.env.lighthouse` to `3111`. `.env.web.example` sets `NEXT_PUBLIC_WEB_DOMAIN` to `localhost:3111`, and `tools/web-perf/lighthouse/src/index.ts` frees port 3111 before start. The lighthouse example file sets `WEB_PORT` to `3002`; change it to `3111` after copying.

2. Docker. The suite uses its own containers and ports:

   - Database: `podverse_lighthouse_test_db` (port 5111)
   - Message queue: `podverse_lighthouse_mq` (AMQP on port 5673)
   - Key-value DB: `podverse_lighthouse_keyvaldb` (Valkey on port 6381)

   Before each run it tears those services down, starts them, resets the schema, and fills the database from the generated feed. Variable notes for the compose env files are in `tools/web-perf/lighthouse/docker/env/ENV.md`. If a run cannot reset the database, use the commands under Troubleshooting.

3. Test assets. Start the assets server before Lighthouse, in another terminal, from the repo root:

   ```bash
   npm run start -w podverse-test-assets
   ```

   The runner generates one podcast feed and its media under `tools/test-assets/assets/`, then checks that `http://localhost:2111/` answers. The feed URL is `http://localhost:2111/feeds/feed-podcast-1.rss`. The parser runs in test-assets mode and does not call Podcast Index. See `tools/test-assets/TOOLS-TEST-ASSETS.md`.

## Run

From the repo root, with the assets server already running:

```bash
npm run build -w podverse-test-assets
npm run lighthouse -w podverse-lighthouse
```

Build test-assets once so the feed constants are compiled.

If reports already exist, the CLI requires a comparison base. There is no skip. It then asks for a description of at most 50 characters. The saved name is `{number}-{description}` (`001`, `002`, …). If that name already exists, it asks before overwriting.

The suite loads the logged-out homepage and the podcast channel page for the generated feed. It does not sign in.

## Reports

Files: `tools/web-perf/lighthouse/reports/web/report-{identifier}.json`. The identifier keeps letters, numbers, hyphens, and underscores.

`screenshotsEnabled` records whether screenshots were taken before each audit.

Scenarios are `loggedOut.homepage` and `loggedOut.podcastChannelPage`.

## Comparison

The comparison reads performance score, LCP, FID, CLS, page load time, and resource counts. A change of more than 5% counts. Lower is better for LCP, FID, and load time. Higher is better for the performance score. Lower is better for CLS.

## Configuration

- `LIGHTHOUSE_MEDIAN_RUNS` (default `5`): runs per scenario; the median is kept.
- `LIGHTHOUSE_CONTEXT_MODE` (default `fresh`): `fresh` opens a new browser context per run. `single` reuses one context per scenario and clears the cache between runs.
- `LIGHTHOUSE_SAVE_SCREENSHOTS="true"` in `.env.lighthouse` writes `{report-id}-homepage.png` and `{report-id}-podcast-channel.png` next to the report. Any other value leaves screenshots off.

## Database

The test database on port 5111 is separate from the dev database on 5432. The suite drops and creates schema `public`, runs linear migrations for `--database app`, bootstraps user roles, and then parses the generated feed. There is no SQL seed file.

## Docker sync

When infra Docker images, commands, or env files for the database, message queue, or key-value store change, update `tools/web-perf/lighthouse/docker` to match.

## Troubleshooting

**Page not found:** The database fill step did not run, or the web app is not on `WEB_PORT`.

**Lighthouse cannot find a browser:** Run `npx playwright install` from the repo root.

**Database connection fails:**

- `docker ps` should show `podverse_lighthouse_test_db`
- `.env.api` uses port 5111
- Reset runs `/docker-entrypoint-initdb.d/0001_create_app_db_users.sh` so the roles in `tools/web-perf/lighthouse/docker/env/db.env` exist
- `docker logs podverse_lighthouse_test_db`
- If `category` is missing after reset, linear migrations did not apply

Manual reset from the repo root. This is the command `tools/web-perf/lighthouse/src/index.ts` prints:

```bash
docker compose -f tools/web-perf/lighthouse/docker/docker-compose.yml up -d
DB_HOST=127.0.0.1 DB_PORT=5111 DB_APP_OWNER_USER=podverse_app_owner DB_APP_OWNER_PASSWORD=mysecretpw DB_APP_NAME=podverse_app bash scripts/database/run-linear-migrations.sh --database app
```

Then load `.env.api` and run `npm run generate_and_parse -w podverse-test-assets`.

## Repeatability

Run on a quiet machine. On macOS, fewer background apps makes the median steadier.
````

Do not add a signed-in section, a test-user section, a Podcast Index setup step, or a second copy of the Docker reset in Setup. Do not say the feed URL is `http://localhost:2111/feed-podcast-1.rss`. Do not say the runner reads `apps/web/env/local.env`. Do not say the web app is always `http://localhost:3111` without the `WEB_PORT` sentence above.

## Leave unchanged

Do not edit `tools/web-perf/lighthouse/src/`, `tools/web-perf/lighthouse/docker/env/ENV.md`, the `.env` examples, or `.cursor/skills/lighthouse-docker-sync/SKILL.md`. Do not edit `tools/test-assets/TOOLS-TEST-ASSETS.md`. Do not delete `tools/web-perf/lighthouse/reports/web/report-002-monorepo-tools-rework-summary.md` (plan 214).
