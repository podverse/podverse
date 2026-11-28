**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# README points at the task pages

`docs/QUICKSTART.md` is the local-setup page. `docs/development/env/LOCAL-ENV-OVERRIDES.md` is the env page. Deploy tasks stay on the three operations pages. `README.md` is the required repo front door. Reduce the sections that repeat those pages. Fix two links whose targets are not in the tree.

Do not run tests. Do not edit any path that is not listed under Files. Do not edit `docs/QUICKSTART.md`, the env page, `ENV.md` catalogs, `.cursor/`, or `docs/proposals/`.

## Rows

R1, R2, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, R20, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

10

Plan 10 is what makes `ALPHA-DEPLOYMENT.md` the Docker Compose alpha host. This plan only describes that page. It does not edit it.

## Files

- README.md

## Tests

none

Documentation only. No product behavior change, so there is no unit, API, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none. `README.md` stays at the repo root. Do not delete it.

## Leave

Leave these sections as they are:

- The title, the one-line description, and `## Features`
- `## Directory Structure`, including the tree
- `## License`
- `## Documentation`, except the one URL named below

Do not add a new top-level section.

## Quick Start

Replace the body of `## Quick Start` (the prerequisites line, the bash block, and the "See docs/QUICKSTART.md" sentence). Keep the heading.

```markdown
Local setup is [docs/QUICKSTART.md](docs/QUICKSTART.md): teardown, env, seed, the watch stack, admin, and mobile.

Prerequisites are Docker and Node.js 24 (repo `.nvmrc`, via direnv or nvm).
```

Do not copy `make` targets or `npm run` scripts into this section.

## Environment Configuration

Replace the whole `### Environment Configuration` subsection, including the file list. Keep the heading.

```markdown
### Environment Configuration

Home overrides and generated env files: [LOCAL-ENV-OVERRIDES.md](docs/development/env/LOCAL-ENV-OVERRIDES.md).

Each app's variable list stays in that app's `ENV.md`.
```

Do not list variable names. Do not edit any `ENV.md`.

## Docker

Replace the whole `### Docker` subsection, including the bash block, the pgAdmin sentence, and the runtime-config note. Keep the heading.

```markdown
### Docker

Local image builds and checks: [docs/QUICKSTART.md](docs/QUICKSTART.md#docker-images).
```

`## Docker Images` stays on `docs/QUICKSTART.md`. Do not remove that heading there. This plan does not edit that file.

## Deployment

Replace the whole `## Deployment` section, including the Jenkins sentence and the app `README.md` sentence. Keep the heading.

```markdown
## Deployment

- [PUBLISH.md](docs/operations/deploy/PUBLISH.md) — staging builds, main promotion, GHCR tags
- [PRODUCTION-RELEASE.md](docs/operations/deploy/PRODUCTION-RELEASE.md) — RTM operator runbook
- [ALPHA-DEPLOYMENT.md](docs/operations/deploy/ALPHA-DEPLOYMENT.md) — Docker Compose alpha host
```

Do not copy publish scripts into this section.

## Performance Testing

Replace the whole `## Performance Testing` section. Keep the heading.

```markdown
## Performance Testing

[TOOLS-WEB-PERF.md](tools/web-perf/TOOLS-WEB-PERF.md)
```

`tools/web-perf/README.md` is not in the tree. The page is `tools/web-perf/TOOLS-WEB-PERF.md`. Do not create a README there.

## Documentation

In `## Documentation`, change only the V4V URL. The link text stays `V4V MetaBoost + LNURL`.

The current target `docs/v4v/V4V-METABOOST-LNURL.md` is not in the tree. The page is `docs/v4v/bitcoin/lnd/V4V-METABOOST-LNURL.md`.

Leave the other bullets in that list.
