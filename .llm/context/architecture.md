# Podverse Architecture

## Module dependency order

A package may import only from a lower tier. How to run a build is
[Build Order Of Operations](/docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-BUILD-ORDER.md).
The ordered `build:packages` script in the root `package.json` is that sequence. This table is
who may import whom.

| Tier | Packages                                                                                                                                                                                                                                              |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | design-tokens, external-services-object-storage, helpers, i18n-catalog, integrations-web, observability, v4v-helpers, worker-commands                                                                                                                 |
| 2    | extension-metrics-sdk, external-services-apple-app-store, external-services-firebase, external-services-google-play, external-services-paypal, helpers-backend, helpers-browser, helpers-config, helpers-validation, http-request-core, playback-core |
| 3    | external-services-strike, helpers-requests, management-api-requests, orm, ui, v4v-metaboost                                                                                                                                                           |
| 4    | billing, directory-filter-engine, external-services-podcast-index, notifications, parser-mapping, v4v-btc-ln                                                                                                                                          |
| 5    | parser, directory-filter-index                                                                                                                                                                                                                        |
| 6    | mq                                                                                                                                                                                                                                                    |

## Directory structure

- `apps/` — api, web, workers, management-api, management-web, mcp, and mobile. Mobile installs
  outside the root npm workspaces. `apps/mcp` does not depend on other `@podverse/*` packages.
- `packages/` — `@podverse/*` libraries
- `tools/` — development tools, including qa
- `infra/` — local config under `infra/config/`, Docker, and Kubernetes. App database
  migrations live in `infra/k8s/base/ops/source/database/linear-migrations/`.

## Technologies

- Node.js 24, TypeScript (strict), npm workspaces
- Next.js 16, Express 5, PostgreSQL, TypeORM

## App Descriptions

### apps/api

REST API server built with Express 5. Handles all client requests, authentication, and data queries. Entry point: `src/index.ts`. Routes organized by resource in `src/routes/`.

### apps/web

Next.js 16 web application. App Router. Internationalized via `next-intl`.

### apps/workers

Background job processors. Handles feed parsing, notification delivery, and scheduled tasks. Connects to PostgreSQL and ActiveMQ Artemis.

### apps/management-api

Admin API for internal operations. Separate from main API for security isolation.

### apps/management-web

Admin dashboard (Next.js). Used for content moderation and system management.

### apps/mcp

MCP server. A tool call runs when `MCP_RELEASE` matches the API meta release, using that
API's live OpenAPI document. It does not import other workspace packages. The HTTP listener is
`MCP_TRANSPORT=http` and answers `GET /health` before that match.

## Common Code Patterns

### Service Pattern

Business logic in `*Service` classes with static methods. Located in `packages/orm/src/services/`.

### DTO Pattern

Data Transfer Objects in `packages/helpers/src/dto/`. Used for API request/response typing.

### Entity Pattern

TypeORM entities in `packages/orm/src/entities/`. Each entity maps to a database table.

### Logger Pattern

Use `@podverse/helpers` logger. Import and use: `logger.info('message', { context })`.

## Where to Find X

| Looking for...        | Location                                                |
| --------------------- | ------------------------------------------------------- |
| API routes            | `apps/api/src/routes/`                                  |
| Database entities     | `packages/orm/src/entities/`                            |
| Database services     | `packages/orm/src/services/`                            |
| Shared types/DTOs     | `packages/helpers/src/dto/`                             |
| Feed parsing logic    | `packages/parser/src/`                                  |
| Web pages             | `apps/web/src/app/`                                     |
| Web components        | `apps/web/src/components/`                              |
| Environment templates | `infra/config/env-templates/`                           |
| Docker configs        | `infra/docker/`                                         |
| Database migrations   | `infra/k8s/base/ops/source/database/linear-migrations/` |
| K8s manifests         | `infra/k8s/`                                            |

## Troubleshooting

Local setup failures: [QUICKSTART](/docs/QUICKSTART.md). Package build order: the table above and
[Build Order Of Operations](/docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-BUILD-ORDER.md).

## Deployment

Alpha environment runs on K3s with GitOps via ArgoCD:

- **Base manifests:** `infra/k8s/base/` (shared resources for all environments)
- **Alpha overlays:** `infra/k8s/alpha/` (environment-specific config, image tags)
- **ArgoCD:** App of Apps pattern; root app syncs `alpha/apps/` which deploys all components
- **Kustomize:** Used for overlays; requires `--load-restrictor LoadRestrictionsNone`
- **Secrets:** SOPS-encrypted in repo-root `secrets/`; generators in `infra/k8s/scripts/secret-generators/`

See [INFRA-K8S.md](/infra/k8s/INFRA-K8S.md),
[REMOTE-K8S-GITOPS.md](/docs/development/k8s/REMOTE-K8S-GITOPS.md), and
[k8s skill](/.cursor/skills/k8s/SKILL.md).
