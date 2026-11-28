**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Planning-workspace context pages

Correct `.llm/context/architecture.md` so the tier table matches the packages that exist, and so it is not a second build procedure. Replace `.llm/context/conventions.md`, which repeats contributor rules and includes examples those rules forbid. Correct the plan-length sentence in `.llm/LLM.md`.

Do not edit `.llm/plans/`. Do not edit `.cursor/`. Do not edit `docs/`.

## Rows

R7, R18, R19, R20, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

140

Plan 140 points `docs/architecture/ARCHITECTURE.md` at `docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-BUILD-ORDER.md` for how to build, and it does not put a tier table on that page. This file stays the tier table. Do not copy a build-script listing onto either page.

## Files

- .llm/LLM.md
- .llm/context/architecture.md
- .llm/context/conventions.md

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

- `.llm/LLM.md`
- `.llm/context/LLM-CONTEXT.md`
- `.llm/context/architecture.md`
- `.llm/context/conventions.md`
- `.llm/templates/LLM-TEMPLATES.md`
- `.llm/templates/plan-execution-autopilot-prompt.md`

## Leave

Do not edit:

- `.llm/context/LLM-CONTEXT.md` — it already says `architecture.md` holds the tier table and that this directory must not copy `docs/`
- `.llm/templates/LLM-TEMPLATES.md`
- `.llm/templates/plan-execution-autopilot-prompt.md`
- anything under `.llm/plans/`

## .llm/LLM.md

Replace the sentence that cites a 300-line plan limit. Finished plans are moved to `.llm/plans/completed/`, and the length check is not a 300-line cap.

Replace:

```markdown
Completed plan files are removed after the operator confirms the work is no longer needed. See
`.cursor/skills/plan-completion/SKILL.md` and repo rules for the 300-line plan limit.
```

with:

```markdown
Finished plans move from `.llm/plans/active/` to `.llm/plans/completed/`. See
`.cursor/skills/plan-completion/SKILL.md`. One change per plan. Past about 500 lines, check
whether it is really two changes; that is a check, not a stop. `00-*` index files have no length
limit.
```

Leave the rest of `LLM.md`, including the abcmemory table and the import-specifiers link.

## .llm/context/architecture.md

### Tier table

Replace `## Module Dependency Order`, including the current table, with the table below. A package may depend only on a lower tier. Tiers come from each package's `@podverse/*` dependencies. There is no `external-services-alby` and no `helpers-v4v`.

Do not add apps or `tools/qa` as numbered tiers. They are consumers of packages. Mobile installs outside the root npm workspaces. The old table put `qa` above the apps and stopped at `mq` too early.

```markdown
## Module dependency order

A package may import only from a lower tier. How to run a build is
[Build Order Of Operations](/docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-BUILD-ORDER.md).
The ordered `build:packages` script in the root `package.json` is that sequence. This table is
who may import whom.

| Tier | Packages |
| --- | --- |
| 1 | design-tokens, external-services-object-storage, helpers, i18n-catalog, integrations-web, observability, v4v-helpers, worker-commands |
| 2 | extension-metrics-sdk, external-services-apple-app-store, external-services-firebase, external-services-google-play, external-services-paypal, helpers-backend, helpers-browser, helpers-config, helpers-validation, http-request-core, playback-core |
| 3 | external-services-strike, helpers-requests, management-api-requests, orm, ui, v4v-metaboost |
| 4 | billing, external-services-podcast-index, notifications, parser-mapping, v4v-btc-ln |
| 5 | parser |
| 6 | mq |
```

`external-services-strike` is tier 3 because it depends on `helpers-backend` (tier 2). `mq` is tier 6 because it depends on `parser`.

### Directory structure

Replace the `## Directory Structure` list. `infra/database/` is not in the repo. Migrations are the linear SQL files.

```markdown
## Directory structure

- `apps/` — api, web, workers, management-api, management-web, and mobile. Mobile installs outside the root npm workspaces.
- `packages/` — `@podverse/*` libraries
- `tools/` — development tools, including qa
- `infra/` — local config under `infra/config/`, Docker, and Kubernetes. App database migrations live in `infra/k8s/base/ops/source/database/linear-migrations/`.
```

### Technologies

In `## Technologies`, change `Next.js 15` to `Next.js 16`. Leave Express 5, PostgreSQL, and TypeORM. `apps/web/package.json` depends on `next` `^16.4.5`. `apps/api/package.json` depends on `express` `^5.3.0`.

### App descriptions

In `### apps/web`, replace the paragraph with:

```markdown
Next.js 16 web application. App Router. Internationalized via `next-intl`.
```

Delete the session-storage clause. Leave the other four app subsections as they are. The workers subsection already says ActiveMQ Artemis.

### Where to find X

In the table, change the Database migrations cell from `infra/database/migrations/` to `infra/k8s/base/ops/source/database/linear-migrations/`. Leave the other rows.

### Troubleshooting

Replace `## Troubleshooting Tips` and every subsection under it with:

```markdown
## Troubleshooting

Local setup failures: [QUICKSTART](/docs/QUICKSTART.md). Package build order: the table above and
[Build Order Of Operations](/docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-BUILD-ORDER.md).
```

Delete the "helpers first, then orm" bullet. `helpers` is tier 1, and it is not the only tier-1 package.

### Deployment

Keep the deployment bullets. Replace the last line, which cites `infra/k8s/README.md`. That file is not in the tree.

```markdown
See [INFRA-K8S.md](/infra/k8s/INFRA-K8S.md),
[REMOTE-K8S-GITOPS.md](/docs/development/k8s/REMOTE-K8S-GITOPS.md), and
[k8s skill](/.cursor/skills/k8s/SKILL.md).
```

Leave `## Common Code Patterns` (service, DTO, entity, logger).

## .llm/context/conventions.md

Replace the file. It repeats `AGENTS.md` and the label catalog, and two samples are wrong: `process.env.DB_HOST || 'localhost'` is the fallback `AGENTS.md` forbids, and `import { Podcast } from '@podverse/orm'` names an entity that is not in `packages/orm`. `docs/ENV.md` is not a file. The issue-template list omits Question → `question`.

```markdown
# Podverse conventions

Contributor rules live in [AGENTS.md](/AGENTS.md). This page points at the task page for each topic.

- TypeScript, logging, and environment variables: [AGENTS.md](/AGENTS.md). Config reads `process.env` with no fallback. Per-app variable lists are each app's `ENV.md`.
- Import order is enforced by ESLint (`simple-import-sort`). `npm run lint:fix` from the monorepo root rewrites it.
- GitHub labels: [GITHUB-LABELS.md](/docs/repo-management/GITHUB-LABELS.md).
- Issue templates: `.github/ISSUE_TEMPLATE/`. Question uses the `question` label.
- Local env setup: [QUICKSTART](/docs/QUICKSTART.md) and [LOCAL-ENV-OVERRIDES](/docs/development/env/LOCAL-ENV-OVERRIDES.md).
```

Do not paste code samples. Do not add a second label table. `docs/repo-management/GITHUB-LABELS.md` stays the label catalog.
