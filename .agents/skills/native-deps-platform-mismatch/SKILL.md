---
name: native-deps-platform-mismatch
description: Use when a native binary is missing for this platform.
version: 2.0.0
---

# Native deps platform mismatch

The Podverse lockfile is Linux-canonical but lists optional deps for every platform (see
[LOCKFILE-LINUX.md](/docs/development/tooling/LOCKFILE-LINUX.md)). Normal root workspace
development runs inside the Linux `org-sandbox` container with container-owned Linux
`node_modules` volumes. The macOS host exception is standalone `apps/mobile` (Xcode / iOS
Simulator / Android / Maestro / BrowserStack).

## When to use

- `Cannot find module @rollup/rollup-darwin-arm64`
- `Cannot find module @next/swc-darwin-arm64`
- `Cannot find module @parcel/watcher-darwin-arm64`
- `Cannot find module sharp` (when the prebuilt platform binary is missing)
- `Cannot find module @esbuild/linux-arm64` (root workspace command inside `org-sandbox`)

## Do

- Surface the error to the user with the missing package name, platform, and where the command
  ran.
- If a **root workspace command inside Linux `org-sandbox`** is missing a Linux native binary,
  re-provision the container-owned Linux `node_modules`:

```bash
make sandbox_deps SANDBOX_DEPS_ARGS="--refresh"
# or: ../org-shared/sandbox/bin/org-sandbox deps --repo podverse --worktree . --refresh
```

Then rerun the command inside the container. Do not restore root `node_modules` on the macOS
host.

- If the command ran on the macOS host, stop and run it inside the worktree's Linux `org-sandbox`
  container instead (`make sandbox_deps`, then `make sandbox_dev_up` or
  `make sandbox_exec CMD="..."`). Root workspace commands belong in the container.
- If **standalone mobile on macOS** is missing a darwin binary, reinstall `apps/mobile` deps on
  macOS (`npm run mobile:install` or `npm run deps:init`). That only touches standalone mobile
  deps and does not modify `package-lock.json`. Root workspace `node_modules` is not needed on
  macOS; build shared packages inside `org-sandbox`.

## Do not

- Do not run root workspace `npm install`, `npm ci`, `npm rebuild`, `npm install --no-save`, or
  `npm install --no-save --no-package-lock` on the macOS host to restore root workspace
  dependencies.
- Do not restore a Mac root `node_modules` tree after a Linux container/bind-mount install; root
  workspace commands belong in `org-sandbox`.
- Do not modify [package-lock.json](/package-lock.json), [package.json](/package.json), or
  [scripts/development/update-lockfile-linux.sh](/scripts/development/update-lockfile-linux.sh)
  unless the user explicitly asks for that work. `update-lockfile-linux.sh` stays for
  release/sync/bump scripts internally, not normal dependency changes.
- Do not blame the lockfile. The lockfile entries are correct; the mismatched `node_modules`
  tree is the broken artifact.

## Why a rule, not a "ban npm ci"

`npm ci` itself is fine inside the Linux `org-sandbox` container (`make sandbox_deps` runs it
there), and the CI Dockerfiles (e.g. [apps/api/Dockerfile](/apps/api/Dockerfile),
[apps/workers/Dockerfile](/apps/workers/Dockerfile)) use it intentionally. The agent failure mode
this skill prevents is running mutating commands speculatively on the macOS host while debugging
a missing-binary error – which can corrupt the lockfile, create the retired Mac-vs-Linux
dependency split, or hide the underlying environment problem from the user.
