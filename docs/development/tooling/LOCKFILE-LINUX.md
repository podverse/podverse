# Linux-canonical package lockfile

CI runs on **Linux** (GitHub Actions `ubuntu-latest`). Several dependencies use **optional**,
platform-specific native bindings (e.g. `@parcel/watcher`, `@next/swc-linux-x64-gnu`, next-intl’s
`@swc/core`). If `package-lock.json` is generated on macOS, it may not include the Linux optional
deps, and CI can fail when running `npm ci --include=optional`.

To keep the lockfile correct for CI, generate or refresh it **under Linux**.

## Normal development (Linux `org-sandbox`)

Normal human and agent development runs in the Linux `org-sandbox` container (org-shared
`org-agent-sandbox`). Run root workspace `npm install` / `npm ci`, package builds, lint,
type-check, tests, and dependency edits there. Do not install or restore root workspace
`node_modules` on the macOS host; macOS hosts only the native mobile exception (Xcode / iOS
Simulator / Android / Maestro / BrowserStack and the standalone `apps/mobile` install).

- Provision container-owned Linux dependencies with `make sandbox_deps`
  (`org-sandbox deps --repo podverse --worktree .`), or run `npm install` inside the worktree's
  `org-sandbox` container when changing dependencies.
- When you add or update dependencies (e.g. `npm install <pkg>`, or editing `package.json` by
  hand) inside `org-sandbox`, commit the updated `package-lock.json` from there. Because the
  install runs on Linux, the lockfile stays correct for CI.
- Version bumps do not need a manual refresh: the
  [bump-version script](/scripts/publish/bump-version.sh) runs the Linux lockfile step
  automatically before committing.

## Release, sync, and bump automation

`scripts/development/update-lockfile-linux.sh` is kept only for the release/sync/bump scripts
(`scripts/publish/bump-version.sh` and the publish sync helpers) that run npm in Docker instead of
`org-sandbox`. It copies the working tree to a temporary directory, runs
`npm install --include=optional` inside a Node 26 Linux x64 container, and copies back only
`package-lock.json`; it does not touch worktree `node_modules` (root or `apps/mobile`) and does
not need a host restore afterward. It is not the normal developer dependency-change path; use the
Linux `org-sandbox` flow for dependency edits.

## Troubleshooting

### Missing Linux native binary inside `org-sandbox`

If root workspace commands fail inside the Linux container with errors like
`Cannot find module @esbuild/linux-arm64`, the container `node_modules` was installed for the
wrong platform or is incomplete. Re-provision the container-owned Linux dependencies:

```bash
make sandbox_deps SANDBOX_DEPS_ARGS="--refresh"
# or: ../org-shared/sandbox/bin/org-sandbox deps --repo podverse --worktree . --refresh
```

Do not restore a root `node_modules` tree on the macOS host.

### Missing darwin binary for standalone mobile on macOS

The macOS host exception is the standalone `apps/mobile` install. If a native mobile command
reports a missing darwin package, reinstall standalone mobile dependencies on macOS:

```bash
npm run mobile:install
```

That updates only `apps/mobile/node_modules` and does not modify `package-lock.json`. It does not
require root workspace `node_modules` on macOS; build shared packages inside `org-sandbox`.

## See also

- [AGENTS.md](/AGENTS.md) – Lock file and workspace dependencies (includes this rule)
- [Contributing](../CONTRIBUTING.md) – General workflow and PR guidelines
