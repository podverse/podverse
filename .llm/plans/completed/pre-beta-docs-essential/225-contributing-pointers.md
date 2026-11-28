**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Contributing points at the task pages

`docs/development/CONTRIBUTING.md` stays the contributor workflow page. Three stretches repeat a page that already owns the task, or point at a file plan 132 deletes. Point at the task page. Do not copy the task back.

Do not run tests. Do not edit any path that is not listed under Files. Do not edit `docs/operations/deploy/`, `docs/development/env/LOCAL-ENV-OVERRIDES.md`, or `.github/PULL_REQUEST_TEMPLATE.md`.

## Rows

R1, R2, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, R20, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

10, 132

Plan 132 deletes `docs/development/OPENAPI-PR-CHECKLIST.md`. Plan 10 is what the alpha blurb describes. The worktree edit points at a heading that already exists on the env page.

## Files

- docs/development/CONTRIBUTING.md

## Tests

none

Documentation only. No product behavior change, so there is no unit, API, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none. This page stays at `docs/development/CONTRIBUTING.md`. Do not delete it. Do not add a replacement for `OPENAPI-PR-CHECKLIST.md`.

## Leave

Leave `## Setup`, `### Quick Reference`, `### During Development`, `### Dependencies and lockfile`, `### Completing a Feature`, `### Shell script formatting (optional)`, `## Code Review Guidelines`, `### OpenAPI Evidence Merge Blocker`, and `## LLM Development (Optional)`.

In `### Starting a Feature`, leave the `npm run start-feature` block and the bullets under "This interactive script". Edit only the worktree paragraphs named below.

## Work tree

The env page `## Start a feature in a new work tree (one command)` already lists the prompts, `make local_env_worktree_setup`, direnv, `npm install`, and `PODVERSE_NIX_DEV_SHELL`. This page says the command runs `make local_env_link` and `make local_env_setup`. That second write-up is the one to remove.

Replace the worktree paragraphs (from "To start a feature in a **new work tree**" through the `make local_setup` sentence) with:

~~~~markdown
To start a feature in a **new work tree** (so the main clone stays on `develop`):

```bash
make start_feature_worktree
```

Prompts, env, Nix, and install: [Local Env Overrides](env/LOCAL-ENV-OVERRIDES.md#start-a-feature-in-a-new-work-tree-one-command).
~~~~

The bash fence is part of the page. Do not restate `local_env_link`, `local_env_setup`, or `local_db_init` here.

## OpenAPI checkbox

In `## PR Checklist`, change only the path in this checkbox:

```markdown
- [ ] For API route or contract changes, OpenAPI sync evidence is included (see `docs/development/OPENAPI-PR-CHECKLIST.md`)
```

The path becomes `.github/PULL_REQUEST_TEMPLATE.md`. The rest of the checkbox stays. Do not copy Swagger UI or Postman lines onto this page.

## Release

`docs/operations/deploy/PRODUCTION-RELEASE.md` `## End-to-end operator flow` already has the four scripts (`bump-version.sh`, `sync-develop-to-staging.sh`, `preflight-rtm-promote.sh`, `sync-staging-to-main.sh`). `PUBLISH.md` already says not to fast-forward `main` from `develop`.

Replace `## Release/Deployment Process` through the end of that section (the release-train heading, the bash block, the fast-forward sentence, and `### Documentation`). Keep the two sentences that are only on this page: images go to GHCR through GitHub Actions, and Jenkins under `infra/pipelines/jenkins/` is alpha server automation. Keep the npm-packages sentence.

```markdown
## Release/Deployment Process

Podverse ships **Docker images to GHCR** via GitHub Actions (not Jenkins for app releases).

- [PUBLISH.md](/docs/operations/deploy/PUBLISH.md) — tag patterns and workflows
- [PRODUCTION-RELEASE.md](/docs/operations/deploy/PRODUCTION-RELEASE.md) — RTM operator runbook
- [ALPHA-DEPLOYMENT.md](/docs/operations/deploy/ALPHA-DEPLOYMENT.md) — Docker Compose alpha host

npm packages are embedded in Docker images; they are not published separately to npm for deploys.

Jenkins under `infra/pipelines/jenkins/` is for **alpha server** automation only, not GHCR RTM.
```

The alpha purpose is `Docker Compose alpha host`. Do not write "preprod and local alpha". Do not copy the four scripts into this page.
