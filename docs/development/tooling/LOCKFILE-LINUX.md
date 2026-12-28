# Linux-canonical package lockfile

CI runs on **Linux** (GitHub Actions `ubuntu-latest`). Several dependencies use **optional**,
platform-specific native bindings (e.g. `@parcel/watcher`, `@next/swc-linux-x64-gnu`, next-intl’s
`@swc/core`). If `package-lock.json` is generated on macOS, it may not include the Linux optional
deps, and CI can fail when running `npm ci --include=optional`.

To keep the lockfile correct for CI, generate or refresh it **under Linux**.

## Normal development (Linux org-sandbox)

Normal human and agent development runs in the Linux `org-sandbox` container (org-shared
`org-agent-sandbox`). Run root workspace `npm install` / `npm ci`, package
builds, lint, type-check, tests, and dependency edits there. Do not install root workspace
`node_modules` on the macOS host; macOS hosts the native mobile exception only (Xcode / iOS
Simulator / Android / Maestro / BrowserStack and the standalone `apps/mobile` install).

When you add or update dependencies (e.g. `npm install <pkg>`, or editing `package.json` by hand)
inside `org-sandbox`, commit the updated `package-lock.json` from there. Because the install runs
on Linux, the lockfile stays correct for CI.

Version bumps do not need a manual refresh: the
[bump-version script](/scripts/publish/bump-version.sh) runs the Linux lockfile step automatically
before committing.

## Release, sync, and bump scripts

[`update-lockfile-linux.sh`](/scripts/development/update-lockfile-linux.sh) is kept for the
host-side release/sync/bump paths that run npm in Docker instead of `org-sandbox`. It copies the
working tree to a temporary directory, runs `npm install --include=optional` inside a Node 26 Linux
x64 container, and copies back only `package-lock.json`. It does not touch worktree `node_modules`
(root or `apps/mobile`).

From the repo root (requires Docker):

```bash
./scripts/development/update-lockfile-linux.sh
```

Commit the updated lockfile so CI and Docker builds use it. Do not add a host `npm install` or root
`node_modules` restore step after it. Forcing Linux x64 keeps optional native dependency resolution
aligned with GitHub Actions runners.

## Troubleshooting

### Missing Linux native binary inside `org-sandbox`

If root workspace commands fail inside the Linux container with errors like
`Cannot find module @esbuild/linux-arm64`, the worktree `node_modules` was installed on macOS.
Reinstall root workspace dependencies inside `org-sandbox`:

```bash
npm ci   # or: npm run deps:init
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

### `Bus error` during `node postinstall.js` (e.g. under `@swc/core`)

This can happen on **Apple Silicon** when a host-side `update-lockfile-linux.sh` run uses
**`linux/amd64`**: the container runs under emulation, and some native optional dependencies crash
during postinstall (exit code **135**).

**Fix (keep CI’s amd64 optional deps):** In **Docker Desktop → Settings → General**, enable
**Use Rosetta for x86/amd64 emulation on Apple Silicon**, then re-run
`update-lockfile-linux.sh`.

**Alternative:** Use a **native** Linux container (no QEMU) and override the platform (verify
`npm ci` on GitHub Actions still succeeds for your change):

```bash
LOCKFILE_DOCKER_PLATFORM=linux/arm64 ./scripts/development/update-lockfile-linux.sh
```

## See also

- [AGENTS.md](/AGENTS.md) – Lock file and workspace dependencies (includes this rule)
- [Contributing](../CONTRIBUTING.md) – General workflow and PR guidelines
