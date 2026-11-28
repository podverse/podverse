**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Architecture page

Correct `docs/architecture/ARCHITECTURE.md` where it names packages, directories, and entities the repo no longer has. Keep the page. Its URL stays. The account-events and cross-device playback sections are the short path for that task; do not shorten or rewrite them.

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- docs/architecture/ARCHITECTURE.md

## Tests

none

## Release scratchpad

none

## Issue

none

## Leave these sections as they are

Do not edit the wording, diagrams, or links in:

- `## User Authentication`
- `## Database` through `### Technology` and `### Caching` (edit only `### Key Entities`, below)
- `## External Service Integrations`
- `## Message Queue`
- `## Account events`, including `### Cross-device playback`
- `## Add-by-RSS`
- `## OPML import / export`

Those sections are the short path for their tasks, or they are still accurate. Do not add mobile playback, billing processors, or a new tier diagram.

## System overview

In the `## System Overview` flowchart, add a Mobile app node in the applications subgraph and an edge from that node to the API, matching the existing Web → API edge. Do not add packages or queues to that diagram.

In the feed-parsing sequence under `## Data Flow`, change the worker→database label from storing podcasts and episodes to storing the feed, channel, and items. Leave the rest of that sequence.

## Replace the dependency table and the build-order list

Delete `## Module Dependency Order` and `## Build Order`, including the note about five helper packages.

They name `external-services-alby`, which is not a package, and they omit packages the root build actually compiles (`playback-core`, `observability`, and others). The task page for build order is area M's file. Do not copy a tier table onto this page, and do not edit that file.

Put this section in their place:

```markdown
## Build order

Package build order is the root `package.json` script `build:packages`. How to run a clean build: [Build Order Of Operations](/docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-BUILD-ORDER.md).
```

## Replace the directory tree

Delete the `## Directory Structure` tree. It omits `apps/mobile`, lists Alby, and points migrations at `infra/database`, which is not in the repo.

Put this section in its place:

```markdown
## Directory structure

- `apps/` — api, web, workers, management-api, management-web, and mobile. Mobile installs outside the root npm workspaces.
- `packages/` — `@podverse/*` libraries
- `tools/` — development tools, including qa
- `infra/` — local config under `infra/config/`, Docker, and Kubernetes. App database migrations live in `infra/k8s/base/ops/source/database/linear-migrations/`.
```

Do not list every package.

## Key entities

Replace the `### Key Entities` list. There is no `Podcast`, `Episode`, `User`, `MediaRef`, or `Subscription` entity. The classes are `Feed`, `Channel`, `Item`, `Clip`, `Playlist`, and `Account` under `packages/orm/src/entities/`. Directory follows are `AccountFollowingChannel`.

Use this list:

- **Feed** — RSS feed row and its lifecycle state
- **Channel** — the show, one to one with Feed
- **Item** — an episode or track
- **Clip** — a user clip
- **Playlist**
- **Account** — the listener account. Directory follows are `AccountFollowingChannel`

## Links

Links already on this page use repo-root paths. Do not retarget links to billing, env catalogs, `APPS-API.md`, Add by RSS, or OPML. Other areas own those pages. Area V updates a URL if one of them moves.

## Moves

none. The page stays at `docs/architecture/ARCHITECTURE.md`.
