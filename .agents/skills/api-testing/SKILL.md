---
name: api-testing
description: When changing API routes, auth, or env-dependent behavior, add or update the corresponding integration tests and keep the test file layout consistent.
version: 1.0.0
---

# API Integration Testing (Podverse)

Testing requirement policy lives in **feature-implementation-testing**. This skill focuses on **how** to add or update API integration tests. If an API change affects behavior in `apps/web` or `apps/management-web`, also update the corresponding E2E specs (see e2e-page-tests).

Use this skill when adding or changing auth endpoints, routes, or any API behavior that depends on environment variables.

## Test file layout

| File                                                   | Scope                            | When to update                               |
| ------------------------------------------------------ | -------------------------------- | -------------------------------------------- |
| `apps/api/src/test/*.test.ts`                          | API integration tests            | Add tests for new routes or behavior changes |
| `apps/management-api/src/routes/*.integration.test.ts` | Management-API integration tests | Change when management routes change         |

- **Base URL**: Use `config.api.prefix` + `config.api.version` (from config), never hardcode `/api/v2`.
- **Test data**: Use file-unique prefixes for all emails, usernames, and identifiers so tests run without collisions.

## Test setup

**Canonical test env** lives in [`packages/helpers-config/src/podverseTestEnv.ts`](packages/helpers-config/src/podverseTestEnv.ts). Vitest setup files and Playwright E2E server prefixes import builders from `@podverse/helpers-config`. Integration tests and E2E do **not** read app dev `.env` files and only need `make test_deps` plus app builds. Inside `org-sandbox`, run `make local_env_worktree_setup` first so `infra/config/local/db.env` has the shared host Postgres owner/role credentials used by the container test-service flow.

### apps/api

- `apps/api/src/test/setup.ts` applies `buildPodverseApiTestEnv({ profile: 'apiVitest' })`.
- `apps/api/vitest.config.ts` references the setup file via `setupFiles`.
- `apps/api/src/test/podverse-test-env-startup.test.ts` asserts Vitest and web-E2E profiles pass `validateStartupRequirements()`.
- Tests that need different env override only those vars at the top of the file and load config via dynamic import in `beforeAll`.

### apps/management-api

- `apps/management-api/vitest.setup.ts` applies `buildPodverseManagementApiTestEnv({ profile: 'managementApiVitest' })`.
- `apps/management-api/vitest.config.ts` references the setup file.
- `apps/management-api/src/test/podverse-test-env-startup.test.ts` asserts Vitest and E2E profiles pass startup validation.
- For ORM-dependent tests, mock the ORM layer or ensure test DB is populated.

### Playwright E2E

- Web API server: `buildPodverseApiTestEnv({ profile: 'apiWebE2e' })` via `apps/web/playwright.e2e-server-env.ts` (sets `PODVERSE_SKIP_DOTENV=true`).
- Management API: `buildPodverseManagementApiTestEnv` via `apps/management-web/playwright.management-api-env.ts`.

## Requirements

Inside `org-sandbox`, agents run narrow API integration tests themselves with the make targets
below whenever the container test stack supports it; do not defer to the operator by default.
The shared backing services are reached by Docker DNS names without a Docker socket. If a narrow
check cannot run because the container lacks a capability, report the exact missing capability as
a setup gap instead of claiming it is operator-only.

- **Before tests:** Shared Postgres (`5432`) and Valkey (`6379`, 32 DBs) must be up and this worktree slot's test DBs created. Run `make test_deps` from repo root (reuses `podverse_local_db` and `podverse_local_keyvaldb`, creates `podverse_app_test[_sN]` and `podverse_management_test[_sN]`). Inside `org-sandbox`, run `make local_env_worktree_setup` before `make test_deps` so the shared Postgres owner/role credentials are materialized in `infra/config/local/db.env`; `test-service.sh` connects as `DB_APP_OWNER_*` over the backing network without a Docker socket.
- **Check requirements:** `node scripts/check-test-requirements.mjs` verifies the backing service hosts/ports are reachable; exits with instructions if not (including container-safe shared-service guidance inside `org-sandbox`).
- **Root command:** `npm run test:e2e:api` (or `make e2e_test_api`) runs check-requirements then both API test suites. Inside `org-sandbox` this uses the shared backing services and container psql/test DB initialization, with no Docker socket.

## Completion

Before reporting complete or handing off, run the completion health check in
**response-ending-make-verify**. In particular, inspect PR checks after pushing or updating a PR
and fix agent-fixable API test or check failures while context is loaded; run the guidance
check after guidance edits, and verify clean/pushed/current handoff.

## What to update when the API changes

1. **New route**: Add a test file in the appropriate test directory with happy path and error cases.
2. **Schema/ORM change**: Ensure entity column names match the DB so tests don't fail with "column does not exist".
3. **New env variable**: Add it to `packages/helpers-config/src/podverseTestEnv.ts` for every affected profile, then run `podverse-test-env-startup.test.ts` in api and/or management-api.

## Quick reference

- Run all API tests: `npm run test:e2e:api` from repo root.
- Run one API test file: `npm run test -w apps/api -- src/test/<file>.test.ts`
- Run management-api tests: `npm run test -w apps/management-api`
- Test env: `packages/helpers-config/src/podverseTestEnv.ts` (shared local backing infra `5432`/`6379`, container backing DNS names `TEST_DB_HOST`/`TEST_KEYVALDB_HOST`/`TEST_MQ_HOST`/`TEST_MAILER_HOST`, slot-isolated DB names `podverse_app_test[_sN]`/`podverse_management_test[_sN]` and Valkey DB index `TEST_KEYVALDB_DB`).
