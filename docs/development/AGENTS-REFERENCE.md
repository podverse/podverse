# AGENTS reference

Reference material for AI coding assistants and contributors. The rules every request needs stay
in [AGENTS.md](/AGENTS.md); this file holds the lookups behind them.

## Lock file and workspace dependencies

All monorepo Dockerfiles use `npm ci` for reproducible installs. The root `package-lock.json` must match all workspace `package.json` files. The Make targets that build Docker images (e.g. `local_build_api`, `local_build_web`, `local_build_web_runtime_config`, `local_build_test_assets`, `local_build_all`) automatically run `sync_lockfile` first so the lock file is in sync before `npm ci` runs in the container. After adding, removing, or renaming workspace packages, run `make sync_lockfile` and commit the updated `package-lock.json` so the change is committed; the next Docker build will use the updated lock file from the context.

**Linux-canonical lockfile:** CI runs on Linux and needs Linux optional deps (e.g. `@parcel/watcher`, `@next/swc-linux-x64-gnu`, next-intl’s `@swc/core`) in the lockfile. Normal development runs inside the Linux `org-sandbox` container (org-shared `org-agent-sandbox`), so add or update dependencies there and commit the resulting `package-lock.json`. Do not install root workspace `node_modules` on the macOS host; macOS is only for the native mobile exception and standalone `apps/mobile` install. The bump/sync/release scripts still run `./scripts/development/update-lockfile-linux.sh` internally in a temporary Docker copy, and it does not touch worktree `node_modules`. See [LOCKFILE-LINUX.md](/docs/development/tooling/LOCKFILE-LINUX.md).

**Workers (example: add feeds from Podcast Index DB):**

```bash
npm run dev_pi_bulk_feeds_add_from_file -w apps/workers -- -startId 1 -endId 10 -q rss-slow
```

## Package Build Order

Build packages in this order (dependencies must be built first):

1. `helpers` (core utilities, types, DTOs) — **MUST build first**
2. `playback-core` (shared playback/queue policy) — **immediately after helpers**
3. Then in parallel:
   - `helpers-validation` (validation utilities)
   - `helpers-requests` (API request types and utilities)
   - `helpers-backend` (backend-specific utilities)
   - `helpers-browser` (browser-specific utilities)
   - `helpers-config` (configuration validation)
4. `directory-filter-engine`, `external-services-firebase`, `external-services-paypal`,
   `external-services-strike`, `external-services-apple-app-store`,
   `external-services-google-play`, `external-services-object-storage`,
   `external-services-podcast-index` (parallel)
5. `orm`
6. `directory-filter-index` (after orm; depends on orm and directory-filter-engine)
7. `notifications`, `billing` (parallel)
8. `parser`
9. `mq`

**Note:** `playback-core` depends only on `@podverse/helpers`. The 5 specialized helper packages (validation, requests, backend, browser, config) all depend on core `@podverse/helpers` but don't depend on each other, so they can build in parallel after `helpers` and `playback-core` complete.

Full stage details: [DOCS-DEVELOPMENT-TOOLING-BUILD-ORDER.md](/docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-BUILD-ORDER.md).

## Environment File Formatting

Quote style, empty values, and K8s `source/*.env` comments: `.cursor/rules/env-file-formatting.mdc`.

- **Alignment with .env.example**: All `.env` files (including `infra/config/local/*.env`) must match the organization, section comments, and variable order of their authoritative `.env.example`; only values may differ
- **Web and Management Web**: `apps/web/.env.local` and `apps/management-web/.env.local` contain only `RUNTIME_CONFIG_URL`; the runtime-config sidecar uses `apps/web/sidecar/.env` and `apps/management-web/sidecar/.env` (created by `make local_env_setup`)

## Import Order

Organize imports with blank lines between groups:

```typescript
import path from 'path'; // 1. Node built-ins

import express from 'express'; // 2. External packages

import { logger } from '@podverse/helpers'; // 3. Workspace packages
import { Podcast } from '@podverse/orm';

import { config } from './config'; // 4. Relative imports
```

Enforced by ESLint; fix with `npm run lint:fix`. Styles (CSS/SCSS) go last in components/pages.

## Shared UI and imports

- Shared primitives and the web visual baseline: `.cursor/rules/prefer-shared-ui-web-management.mdc`.
- Extracting between apps: `.cursor/skills/ui-component-promotion/SKILL.md`.
- User-facing strings: `.cursor/rules/i18n-user-facing-strings.mdc`. Shared UI copy: `.cursor/rules/shared-ui-i18n.mdc`.
- Repeated `@podverse/ui` wiring in one app: `.cursor/rules/app-local-ui-wrappers.mdc`.
- **ESM import specifiers:** `.cursor/rules/import-specifiers-tiered.mdc` and `.cursor/skills/import-specifiers-tiered/SKILL.md`. Tier B includes those apps' `e2e/**`. Prefer `"type": "module"` where applicable.
- **Type assertions:** `.cursor/rules/avoid-type-assertions.mdc`.

## Directory Structure

```
packages/           # Publishable npm packages (@podverse/*)
  helpers/          # Utilities, types, DTOs, logging
  external-services/# Third-party API integrations
  orm/              # Database entities, services, migrations
  notifications/    # Push notification services
  billing/          # Payment processor registry, billing event processing
  parser/           # RSS/Podcast feed parsing
  mq/               # Message queue operations

apps/               # Deployable applications
  api/              # REST API (Express)
  web/              # Web app (Next.js)
  workers/          # Background job processors
  management-api/   # Admin API
  management-web/   # Admin dashboard
  mobile/           # React Native + Expo (Tier 5 consumer; off Node build graph)

extensions/         # Optional extension sidecar images (operator-selected)
  prometheus/       # @podverse/extension-prometheus — OTLP + Prometheus scrape
```

## Where to Find Things

| Looking for...             | Location                                                                                                                                                                                                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API routes                 | `apps/api/src/routes/`                                                                                                                                                                                                    |
| Database entities          | `packages/orm/src/entities/`                                                                                                                                                                                              |
| Database services          | `packages/orm/src/services/`                                                                                                                                                                                              |
| Shared types/DTOs          | `packages/helpers/src/dto/`                                                                                                                                                                                               |
| Feed parsing               | `packages/parser/src/`                                                                                                                                                                                                    |
| Web pages                  | `apps/web/src/app/`                                                                                                                                                                                                       |
| Mobile app (RN + Expo)     | `apps/mobile/` — see [mobile-react-native](/.cursor/rules/mobile-react-native.mdc), [APPS-MOBILE.md](/apps/mobile/APPS-MOBILE.md); Tier 5 consumer (with web); standalone install (own lockfile); separate macOS CI track |
| Environment templates      | `infra/config/env-templates/` (app stubs link to `apps/*/.env.example`)                                                                                                                                                   |
| Workers startup validation | `apps/workers/src/lib/startup/validation.ts` (see [ENV.md](/apps/workers/ENV.md))                                                                                                                                         |
| K8s manifests              | `infra/k8s/`                                                                                                                                                                                                              |
| Extension sidecar source   | `extensions/<id>/` (K8s wiring: `infra/k8s/base/common/`)                                                                                                                                                                 |
| Jenkins pipelines          | `infra/pipelines/jenkins/`                                                                                                                                                                                                |
| GitHub Actions             | `.github/workflows/`                                                                                                                                                                                                      |

## Service Pattern

Business logic lives in `*Service` classes with static methods:

```typescript
// packages/orm/src/services/PodcastService.ts
export class PodcastService {
  static async findById(id: string): Promise<Podcast | null> {
    // implementation
  }
}
```

## ORM `varchar` lengths

- **DDL source of truth:** `infra/k8s/base/ops/source/database/linear-migrations/` (explicit `VARCHAR(n)` in SQL).
- **When to extract a number:** Prefer **domain-named** exports in `packages/orm/src/lib/` (for example
  `FEED_LIFECYCLE_REASON_KEY_MAX_LENGTH` in [`feedLifecycleLimits.ts`](/packages/orm/src/lib/feedLifecycleLimits.ts))
  when the same semantic limit is used in **multiple** TypeScript places (ORM entities, Joi, DTOs). Import from
  `@podverse/orm` at app boundaries.
- **When to keep literals:** One-off column widths used only in a single entity can stay inline in `@Column`.
- **Avoid** generic shared constants such as `VARCHAR_64` reused across unrelated columns.

## Root npm scripts

| Script                         | What it runs                                                             | Services needed                                   |
| ------------------------------ | ------------------------------------------------------------------------ | ------------------------------------------------- |
| `npm run test:unit`            | Vitest in packages and apps (excludes api/management-api)                | None (pure Node)                                  |
| `npm run test:e2e:api`         | `check-test-requirements` then Vitest in apps/api + apps/management-api  | Shared backing Postgres/Valkey (`make test_deps`) |
| `npm run test:e2e:web`         | `make e2e_test_playwright` (Playwright only; does not re-run API Vitest) | After `test:e2e:api` in `npm test`                |
| `npm run test:e2e:web:reports` | `make e2e_test_report` (HTML step-screenshot reports)                    | API Vitest + Playwright reports                   |
| `npm run test:reports`         | `test:unit` then `test:e2e:api` then `test:e2e:web:reports`              | All tiers                                         |
| `npm test`                     | `test:unit` then `test:e2e:api` then `test:e2e:web`                      | All tiers                                         |

## Test infrastructure

- **Test env (no `local_env_setup`)** — API integration tests and Playwright E2E use deterministic env from [`packages/helpers-config/src/podverseTestEnv.ts`](/packages/helpers-config/src/podverseTestEnv.ts). E2E servers set `PODVERSE_SKIP_DOTENV=true` so missing `apps/api/.env` does not fail startup. Integration tests do not read app dev `.env` files and only need `make test_deps` plus app builds; on the host/CI with no local env, `test_deps` starts an ephemeral `postgres`/`postgres` container. **Inside `org-sandbox`**, run `make local_env_worktree_setup` first so `infra/config/local/db.env` carries the shared host Postgres owner/role credentials used by `make test_deps`, `npm run test:e2e:api`, and `make e2e_test_*`.
- **`make test_deps`** — starts or waits for the shared Postgres/Valkey backing services, creates this worktree slot's test DBs (`podverse_app_test[_sN]`, `podverse_management_test[_sN]`), and applies schema. Inside `org-sandbox` it waits for the host-owned shared backing services over the backing network and initializes DBs directly with psql; it never calls Docker.
- **`make test_deps_mq`** — optional broker-backed integration dependency: ensures the shared ActiveMQ Artemis service and provisions `opml-import`, `rss-on-demand`, and `add-by-rss-on-demand` (+ DLQs). Use with `PODVERSE_RUN_MQ_INTEGRATION=1` for MQ-backed worker integration tests. Inside `org-sandbox` it waits for the host-owned shared MQ over the backing network (no Docker socket).
- **`scripts/check-test-requirements.mjs`** — TCP check for the shared Postgres/Valkey hosts and ports (and `--playwright` verifies container image Chromium); exits with host/container-appropriate instructions if unreachable.
- **`make help_test`** — prints test ports, container names, and instructions.
- **Playwright browsers:** inside `org-sandbox` use the image-installed Chromium at `/opt/ms-playwright` (`PLAYWRIGHT_BROWSERS_PATH`); no host Playwright browser or `npx playwright install` is needed. Agents run narrow API integration and web/management-web E2E Make targets themselves inside `org-sandbox` whenever the container test stack supports it; report a missing capability as a setup gap rather than deferring supported checks to the operator by default.

## API integration tests

- Vitest applies `buildPodverseApiTestEnv` / `buildPodverseManagementApiTestEnv` from `@podverse/helpers-config` (see `apps/api/src/test/setup.ts`, `apps/management-api/vitest.setup.ts`).
- Run: `npm run test:e2e:api` (or `npm run test -w apps/api` for api only).

## E2E (Playwright)

- Web ports: API 4030, sidecar 4031, web 4032. Management-web ports: 4130, 4131, 4132.
- Playwright-spawned API processes use the `apiWebE2e` / `managementApiE2e` profiles from `podverseTestEnv.ts` (not dev `.env` files).
- Seed data: `make e2e_seed` (deterministic test users).
- Reports: `make e2e_test_report` produces HTML with step screenshots in `.artifacts/e2e-reports/`. Reports do not open a browser unless `E2E_OPEN_REPORT=1`; set `E2E_STEP_SCREENSHOTS=false` on report targets to skip per-step screenshots for faster agent/CI runs.
- Apps must be built before E2E: `npm run build:packages && npm run build -w apps/api && npm run build -w apps/management-api`.

## Before Submitting Changes

Operators and PR authors verify locally:

1. **Lint passes**: `npm run lint`
2. **Builds succeed**: `npm run build:packages`
3. **Tests pass**: `npm run test:unit` (no DB needed) and `npm run test:e2e:api` (requires `make test_deps`)
4. **E2E pass** (if UI changed): `make e2e_test_web` or `make e2e_test_management_web`

## Skills and rules

- **feature-implementation-testing** — tests are required when touching api/management-api/web/management-web
- **api-testing** — how to write API integration tests
- **e2e-page-tests** — how to write E2E Playwright specs
- **ui-component-promotion** — promote shared UI across web and management-web via `packages/ui`
- **reuse-beyond-components** (rule) — `.cursor/rules/reuse-beyond-components.mdc`
- **modal-layout-contract** — `Modal`, `Modal.Body`, `Modal.Actions`; no overflow masking; modal footers match web (right-aligned, wrap)
- **management-post-save-navigation** — after successful create or primary save on management-web New/Edit (one row), navigate to the list unless an exception applies (invite link, password-only update, detail-first flows)
- **unit-test-priority-confident** — prioritize unit tests by risk
- **unit-test-design-no-overgranularity** — avoid over-testing
- **unit-test-new-code-gate** — require tests for new critical logic
- **response-ending-make-verify** — `.cursor/skills/response-ending-make-verify/SKILL.md` and `.cursor/rules/end-with-targeted-make-report-verify.mdc`
- **ui-e2e-screenshot-report** — `.cursor/skills/ui-e2e-screenshot-report/SKILL.md`
- **e2e-run-with-make-only** (rule) — always use make targets for E2E
- **mobile-list-virtualization** (rule) — for `apps/mobile/src/**/*.tsx`, user-data lists use `FlatList` / `SectionList` (not `ScrollView` + `.map()`), list owns scroll via `ListHeaderComponent`/`ListFooterComponent`
- **screen-reader-accessibility** — `.cursor/rules/screen-reader-accessibility.mdc`
- **cross-surface-change-impact** — `.cursor/rules/cross-surface-change-impact.mdc`
- **dto-changes-are-device-data-migrations** — `.cursor/rules/dto-changes-are-device-data-migrations.mdc`
- **filter-sort-persistence** — `.cursor/rules/filter-sort-persistence.mdc`

## References

- [Quick Start Guide](/docs/QUICKSTART.md) - Setup and running locally
- [Architecture](/docs/architecture/ARCHITECTURE.md) - System design and data flow
- [Sending a Lightning boost](/docs/v4v/SENDING-BOOSTS.md) - Fund a wallet and connect it on the phone or the website
- [V4V MetaBoost + LNURL](/docs/v4v/bitcoin/lnd/V4V-METABOOST-LNURL.md) - Value-for-value boost flow and local setup
- [Contributing](/docs/development/CONTRIBUTING.md) - Workflow and PR guidelines
- [API Client Boundaries](/docs/development/API-CLIENT-BOUNDARIES.md) - Shared request client/auth contracts for web, SSR, and mobile
- [Lockfile (Linux)](/docs/development/tooling/LOCKFILE-LINUX.md) - Generating package-lock.json for CI
- [i18n Guide](/docs/localization/I18N.md) - Translation system details
- [IDE Setup](/docs/development/IDE-SETUP.md) - VS Code configuration
