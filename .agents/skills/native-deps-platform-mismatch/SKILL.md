---
name: native-deps-platform-mismatch
description: Use when a native binary is missing for this platform.
version: 1.3.0
---

# Native deps platform mismatch

The Podverse lockfile is Linux-canonical but lists optional deps for every platform (see [LOCKFILE-LINUX.md](/docs/development/tooling/LOCKFILE-LINUX.md)). Normal root workspace development runs inside the Linux `org-sandbox` container (org-shared `org-agent-sandbox`). `sync-develop-to-staging.sh`, `sync-staging-to-main.sh`, `update-lockfile-linux.sh`, and `bump-version.sh` run npm in a temporary directory and do not change worktree `node_modules`. The macOS host exception is standalone `apps/mobile` (Xcode / iOS Simulator / Android / Maestro / BrowserStack).

## When to use

Errors like:

- `Cannot find module @rollup/rollup-darwin-arm64`
- `Cannot find module @next/swc-darwin-arm64`
- `Cannot find module @parcel/watcher-darwin-arm64`
- `Cannot find module sharp` (when prebuilt platform binary is missing)
- `Cannot find module @esbuild/linux-arm64` (root workspace command inside `org-sandbox`)

## Do

- Surface the error to the user with the missing package name, platform, and where the command ran.
- If a **root workspace command inside Linux `org-sandbox`** is missing a Linux native binary, the worktree `node_modules` was installed on macOS. Reinstall root workspace dependencies inside `org-sandbox` (`npm ci` or `npm run deps:init`). Do not restore root `node_modules` on the macOS host.
- If **standalone mobile on macOS** is missing a darwin binary, reinstall `apps/mobile` deps on macOS (`npm run mobile:install` or `npm run deps:init`). That only touches standalone mobile deps and does not modify `package-lock.json`. Root workspace `node_modules` is not needed on macOS; build shared packages inside `org-sandbox`.
- Do not add a reinstall step after the publish or lockfile scripts. See **reinstall-node-modules-after-linux-npm**.

## Do not

- Do not run root `npm install`, `npm ci`, `npm rebuild`, `npm install --no-save`, or `npm install --no-save --no-package-lock` on the macOS host to restore root workspace dependencies.
- Do not restore a Mac root `node_modules` tree after a Linux container/bind-mount install; root workspace commands belong in `org-sandbox`.
- Do not modify [package-lock.json](/package-lock.json), [package.json](/package.json), or [scripts/development/update-lockfile-linux.sh](/scripts/development/update-lockfile-linux.sh) unless the user explicitly asks for that work. `update-lockfile-linux.sh` stays for host-side release/sync/bump scripts.
- Do not blame the lockfile. The lockfile entries are correct; the mismatched `node_modules` tree is the broken artifact.

## Why a rule, not a "ban npm ci"

`npm ci` itself is fine. The CI Dockerfiles (e.g. [apps/api/Dockerfile](/apps/api/Dockerfile), [apps/workers/Dockerfile](/apps/workers/Dockerfile)) use it intentionally, and normal root workspace installs inside `org-sandbox` use npm normally. The agent failure mode this skill prevents is running mutating commands speculatively on the macOS host while debugging a missing-binary error – which can corrupt the lockfile, create the retired Mac-vs-Linux dependency split, or hide the underlying environment problem from the user.
