# Contributing

## Setup

See [QUICKSTART.md](/docs/QUICKSTART.md) for complete setup instructions including:

- Prerequisites (Docker, Node.js 24 LTS, see `.nvmrc`)
- Infrastructure services (database, message queue, cache)
- Building packages and running apps

### Quick Reference

```bash
npm run lint    # Run linting
npm run build   # Build all
npm run dev:api # Start API (localhost:3000)
npm run dev:web # Start web app (localhost:3002)
```

Build order details and dependency-safe sequencing are documented in
[DOCS-DEVELOPMENT-TOOLING-BUILD-ORDER.md](tooling/DOCS-DEVELOPMENT-TOOLING-BUILD-ORDER.md).

## Workflow

### Starting a Feature

Start every change in a sibling worktree on a `<type>/<slug>` branch from `origin/develop`.
The primary checkout is read-only for agents; do not switch its branch or edit files there.

```bash
git fetch origin develop
git worktree add -b feature/add-podcast-chapters ../podverse_feature_add_podcast_chapters origin/develop
cd ../podverse_feature_add_podcast_chapters
git submodule update --init --recursive
make sandbox_deps
make sandbox_exec CMD="make local_env_worktree_setup"
```

The branch name is `<type>/<slug>` (for example `feature/add-podcast-chapters`). See
[Branch naming](llm/DOCS-DEVELOPMENT-LLM.md#branch-naming). Follow the shared
**git-worktree-sibling** skill for workspace setup; env and override details are in
[Local Env Overrides](env/LOCAL-ENV-OVERRIDES.md#start-a-feature-in-a-new-work-tree).

### During Development

1. Code and lint: `npm run lint`
2. Use `import type` for imports that are only used in type positions (annotations, generics, etc.); the ESLint rule `@typescript-eslint/consistent-type-imports` enforces this and can auto-fix with `npm run lint:fix` (or `eslint --fix`).
3. Commit with issue reference: `Fix bug #123`

### Dependencies and lockfile

Normal development runs inside the Linux `org-sandbox` container (org-shared `org-agent-sandbox`). Run root workspace installs, builds, lint, type-check, and tests there; do not install root workspace `node_modules` on the macOS host. macOS hosts only the native mobile exception (Xcode / iOS Simulator / Android / Maestro / BrowserStack and the standalone `apps/mobile` install).

If you **add or change dependencies** (or bump version), do it inside `org-sandbox` so `package-lock.json` stays Linux-canonical for CI, then commit the updated lockfile. The bump/sync/release scripts still call `./scripts/development/update-lockfile-linux.sh` internally. See [Lockfile (Linux)](tooling/LOCKFILE-LINUX.md) for details.

### Completing a Feature

When the implementation and its checks pass, commit in the worktree, push the branch, and open
the pull request. Agents do this automatically and return the pull request URL.

### Shell script formatting (optional)

We keep `prettier-plugin-sh` installed for formatting `.sh` scripts, but it is **not** part of `npm run lint` or CI. When used over the full repo, the plugin’s Go/WASM runtime can emit `panic: reflect: unimplemented: AssignableTo with interface` to stderr (the run still completes successfully). To avoid that in standard validation, the plugin is excluded from the default Prettier config.

To format shell scripts on demand, run:

```bash
npm run format:shell
```

This runs Prettier with the plugin only on `**/*.sh`. Use it at your discretion when you want to tidy shell scripts.

## Code Review Guidelines

### For Authors

- Keep PRs focused and reasonably sized
- Include issue reference in PR description
- Respond to feedback promptly
- Wait for a maintainer to run CI before requesting approval

### For Reviewers

- Review within 24-48 hours when possible
- Be constructive and specific
- Approve when satisfied, don't over-nitpick
- Test locally for significant changes
- Comment `/test` to trigger CI on external PRs

### CI for External Contributors

To prevent abuse of GitHub Actions, CI does not run automatically on PRs from external contributors. A maintainer must comment `/test` on the PR to trigger the CI workflow.

Renovate pull requests follow the same rule. A maintainer comments `/test` before merging one.

The `/test` CI workflow runs lint/type-check/builds (including `apps/mobile` ESLint via
`npm run lint`) — it does **not** run unit or E2E suites (web Playwright or mobile Maestro).
Operators run those locally before merge.

The CI workflow runs:

- Database migration verification
- Linting (workspaces + `apps/mobile` + repo scripts) and type checking
- Package builds
- App builds
- OpenAPI validation/lint/bundle checks when OpenAPI-related files change (`.github/workflows/openapi-validate.yml`)

### OpenAPI Evidence Merge Blocker

For any PR that changes API route behavior, auth semantics, validators, or request/response contracts, missing OpenAPI evidence is a merge blocker.

Required evidence in PR description:

- `./scripts/nix/with-env npm run openapi:check` result summary
- changed route parity mapping (source route -> OpenAPI path/method -> operationId)
- explicit 401 vs 403 notes for changed protected endpoints
- explicit justification when route behavior changed but no spec edits were required

## PR Checklist

Before submitting a PR:

- [ ] Code compiles without errors (`npm run build`)
- [ ] Linting passes (`npm run lint`)
- [ ] Changes are tested manually
- [ ] Commit messages reference issues
- [ ] PR description explains the change
- [ ] Documentation updated if needed
- [ ] For API route or contract changes, OpenAPI sync evidence is included (see `.github/PULL_REQUEST_TEMPLATE.md`)

## Release/Deployment Process

Podverse ships **Docker images to GHCR** via GitHub Actions (not Jenkins for app releases).

- [PUBLISH.md](/docs/operations/deploy/PUBLISH.md) — tag patterns and workflows
- [PRODUCTION-RELEASE.md](/docs/operations/deploy/PRODUCTION-RELEASE.md) — RTM operator runbook
- [ALPHA-DEPLOYMENT.md](/docs/operations/deploy/ALPHA-DEPLOYMENT.md) — Docker Compose alpha host

npm packages are embedded in Docker images; they are not published separately to npm for deploys.

Jenkins under `infra/pipelines/jenkins/` is for **alpha server** automation only, not GHCR RTM.

## LLM Development (Optional)

If you use AI assistants, standing guidance lives under `.cursor/` and feature plans live under
`.llm/plans/`. See [DOCS-DEVELOPMENT-LLM.md](llm/DOCS-DEVELOPMENT-LLM.md).
