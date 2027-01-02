# Mobile Expo (standalone install)

`apps/mobile` is **outside** the root npm workspace. Server `develop` / `staging` / `main` CI and Docker
`npm ci` never install Expo or React Native. Mobile has its own lockfile and release track.

Normal root workspace development runs inside the Linux `org-sandbox` container (org-shared
`org-agent-sandbox`): root deps, package builds, lint, type-check, and tests.
The macOS host only keeps the native mobile exception: Xcode / iOS Simulator / Android / Maestro /
BrowserStack and the standalone `apps/mobile` install. Do not install root workspace `node_modules`
on macOS.

## Layout (authoritative)

| Piece                | Location                                                    | Purpose                                                                                         |
| -------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Standalone package   | `apps/mobile/package.json`                                  | Expo SDK 58 / RN 0.88.0 runtime + `overrides`                                                   |
| Mobile lockfile      | `apps/mobile/package-lock.json`                             | Committed; install with `npm install --prefix apps/mobile` or `npm run mobile:install`          |
| Peer-deps policy     | `apps/mobile/.npmrc` (`legacy-peer-deps=true`)              | Stop `expo@*` peers pulling expo@58 / RN 0.88                                                   |
| Shared packages      | `"@podverse/helpers": "file:../../packages/helpers"` (etc.) | Symlink into `apps/mobile/node_modules/@podverse/*`                                             |
| Metro                | `apps/mobile/metro.config.js`                               | `watchFolders` → `packages/`; `nodeModulesPaths` → mobile `node_modules` only; symlinks enabled |
| Helpers runtime deps | `date-fns`, `he`, `uuid` in `apps/mobile/package.json`      | `file:` packages do not install their deps into mobile; declare them on mobile for Metro        |

Root `package.json` **must not** list `apps/mobile` in `workspaces`, and **must not** carry `expo` /
`react-native` / `metro-*` deps or Expo `overrides`.

Prefer durable layout fixes. Do **not** recommend root-hoisting Expo, `ln -sf` into root
`node_modules/`, or `NODE_PATH` workarounds.

## Prefer composite root scripts (agent guidance)

When telling the operator what to run for mobile deps / native setup, **prefer one root script**
over multi-step recipes. Bundle steps that usually go together:

| Goal                                                          | Prefer                                                      | Avoid listing by default                                                |
| ------------------------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------- |
| Root workspaces + packages + mobile JS (Linux `org-sandbox`)  | `npm run deps:init`                                         | `clean:node_modules` → `npm ci` → `build:packages` → `mobile:install`   |
| Root workspaces + packages only (Linux `org-sandbox`)         | `npm run deps:init -- --skip-mobile`                        | Clean/install commands run separately                                   |
| Standalone mobile JS + expo prebuild + CocoaPods (macOS host) | `npm run deps:init:native`                                  | The root install plus separate `mobile:prebuild` / `mobile:pod-install` |
| Failed prebuild / wiped ios+android recovery (macOS host)     | `npm run mobile:reset`                                      | Bare `prebuild:clean` then `mobile:pod-install`                         |
| Metro only (deps already installed)                           | `npm run mobile:dev`                                        | `npm --prefix apps/mobile run start`                                    |
| Native run (after prebuild exists)                            | `npm run mobile:ios` / `mobile:android`                     | Long `expo run:*` / `cd apps/mobile` chains                             |
| Signed-out manual dev client                                  | `npm run mobile:ios:uninstall` / `mobile:android:uninstall` | Deleting the home-screen icon (simulator Keychain survives)             |
| Re-run pods only                                              | `npm run mobile:pod-install`                                | Raw `pod install` under Nix/direnv                                      |
| Re-generate native trees + pods                               | `npm run mobile:prebuild`                                   | `expo prebuild` + separate pod step                                     |
| Force clean native regen (deps already OK)                    | `npm run mobile:prebuild -- --clean`                        | `npm --prefix apps/mobile run prebuild:clean` alone                     |

Give the step-by-step breakdown only when debugging a specific failing stage. On macOS, wrap
standalone mobile JS installs with `./scripts/nix/with-env` when the agent needs the flake; do
**not** wrap `mobile:ios` / `mobile:android` / `mobile:prebuild` / `mobile:pod-install` (they strip
Nix themselves). Inside `org-sandbox`, Node/npm comes from the container.

## Local workflow

From **monorepo root**:

```bash
# From the worktree root on the host: container-owned Linux node_modules (lockfile-strict)
make sandbox_deps
# Inside Linux org-sandbox for the full clean install (root workspaces + packages + mobile JS):
make sandbox_exec CMD="npm run deps:init"
make sandbox_dev_up SANDBOX_PROFILE=all   # container dev stack; make sandbox_dev_ports for URLs

# On the macOS host for the native mobile exception (standalone apps/mobile JS + prebuild/pods;
# shared packages/*/dist is built in org-sandbox):
./scripts/nix/with-env npm run deps:init:native

# Day-to-day after deps exist:
./scripts/nix/with-env npm run mobile:dev
npm run mobile:ios -- --device "iPhone 17 Pro"
```

On macOS `deps:init` manages only standalone `apps/mobile` deps; it does not install root workspace
`node_modules` or rebuild shared packages. Run root installs and `build:packages` inside
`org-sandbox`. A root workspace install never installs mobile (`apps/mobile` is outside the npm
workspaces); use `deps:init` or `mobile:install` for that tree. Script:
[`scripts/dev/deps-init.sh`](/scripts/dev/deps-init.sh).

Edit a shared package → rebuild packages (or `build:watch`) → Metro reloads from `packages/*/dist`.

## Local env setup parity (mobile + web)

Use the same local env pipeline as other apps:

- `make local_env_prepare` seeds home override files
- `make local_env_link` symlinks repo overrides to home files
- `make local_env_setup` generates app env files, including `apps/mobile/.env` from
  `apps/mobile/.env.example`

For shared local API endpoint config, prefer one canonical override entry and let
`scripts/local-env/setup.sh` derive/apply per-app values (web sidecar `NEXT_PUBLIC_API_*`,
mobile `EXPO_PUBLIC_MOBILE_API_BASE_URL_{IOS,ANDROID}` with Android emulator host derivation).
Avoid duplicating the same endpoint values across multiple templates.

Mobile env validation should reuse the shared **value-based** helpers in `@podverse/helpers`
with a mobile-local wrapper (Expo requires literal `process.env.EXPO_PUBLIC_*` references).

## Expo SDK upgrade checklist

Update **inside `apps/mobile` only**:

1. `apps/mobile/package.json` deps + `overrides` (expo, react-native, iap/native peers).
2. Keep `legacy-peer-deps=true` in `apps/mobile/.npmrc` unless a clean install proves otherwise.
3. Regenerate `apps/mobile/package-lock.json` (`npm run mobile:install`).
4. `npm run mobile:prebuild` then `npm run mobile:ios` / `mobile:android`.

Do **not** add Expo back to the root lockfile.

iOS builds set `ios.usePrecompiledModules: false` in `app.config.ts`. Shipped Expo xcframeworks are
Swift 6.3.1 until a resolved prebuild says 6.4, and Xcode 27.1's compiler will not import them.

## Common failures

| Symptom                                                                                                                                      | Cause                                                                                                                                                                                         | Fix                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Cannot find module '@podverse/helpers'`                                                                                                     | Forgot `mobile:install` or `file:` link broken                                                                                                                                                | `npm run mobile:install` after package path changes                                                                                                                                      |
| Metro cannot resolve package after shared edit                                                                                               | Stale `dist/`                                                                                                                                                                                 | `npm run build:packages` (or watch)                                                                                                                                                      |
| `Unable to resolve "date-fns/…"` from helpers                                                                                                | Helpers dep not in mobile `node_modules`                                                                                                                                                      | Add the dep to `apps/mobile/package.json`; `npm run mobile:install`                                                                                                                      |
| `Unable to resolve "@podverse/http-request-core"`                                                                                            | Transitive `file:` not installed under standalone mobile                                                                                                                                      | Add explicit `file:` dep + commonly `axios` on mobile; `npm run mobile:install`                                                                                                          |
| EAS bundle: `Unable to resolve "@podverse/…"` and `dist/index.js` does not exist                                                             | That package is missing from `MOBILE_PACKAGES`. iOS and Android share the pre-install hook.                                                                                                   | **mobile-store-builds-on-demand** § Shared package compile list. Do not commit `dist/`.                                                                                                  |
| `Bundling failed` / Unknown prop type in `react-native-screens` fabric                                                                       | Screens (or nav peers) outside Expo SDK 58 / RN 0.88.0 peer range                                                                                                                             | Re-run `npm --prefix apps/mobile exec -- expo install --fix` and keep `screens ~4.30`, `gesture-handler ~3.3`, `safe-area ~5.10`; see below                                              |
| Root `npx expo install …` → downloads `expo@58` / “expo is not installed”                                                                    | Ran Expo CLI from monorepo root; no root `expo` package                                                                                                                                       | Use `npm --prefix apps/mobile exec -- expo install …` then `npm run mobile:install`                                                                                                      |
| `expo/config-plugins` not found                                                                                                              | Incomplete mobile install / wrong expo version                                                                                                                                                | Reinstall under `apps/mobile`; check overrides pin SDK 58                                                                                                                                |
| `Cannot read properties of undefined (reading 'extract')` during prebuild                                                                    | Broken npm dependency tree / stale install                                                                                                                                                    | Keep no explicit `tar` override by default; if it recurs, capture versions and run `npm run mobile:reset`                                                                                |
| glog / Nix SDK errors on pod install                                                                                                         | direnv/Nix `DEVELOPER_DIR`                                                                                                                                                                    | Use `npm run mobile:prebuild` / `mobile:pod-install` (scripts unset Nix pollution)                                                                                                       |
| `Can't determine id of Simulator app` on `mobile:ios`                                                                                        | Stale or globally-installed Expo CLI path, or Xcode runtime/tooling not initialized                                                                                                           | Use local Expo via `npm run mobile:ios` and complete `xcodebuild -runFirstLaunch` plus required runtimes in Xcode Settings                                                               |
| `Connecting to: <simulator>` then `Error: null` after `Build Succeeded`                                                                      | Stale simulator destination cache / unavailable runtime                                                                                                                                       | Re-run with an explicit named simulator (`"iPhone 17 Pro"`), confirm it exists in `simctl list`, then retry `npm run mobile:ios -- --device "iPhone 17 Pro"`                             |
| `IPHONEOS_DEPLOYMENT_TARGET` 9.0 / 13.4 (supported range 15.0–27.0)                                                                          | CocoaPods podspecs below Xcode's simulator floor                                                                                                                                              | `withPodverseIosPodBuildSettings` + `ensure-ios-pod-build-settings.sh` via `mobile:pod-install` / `mobile:ios`                                                                           |
| `Build input file cannot be found: …/expo-sqlite/ios/sqlite3.c`                                                                              | Mobile npm install wiped the podspec's `vendor/` → `ios/` copy in `node_modules`                                                                                                              | `ensure-expo-sqlite-vendored-sources.sh` runs from `mobile:install` / `mobile:ios` / `mobile:pod-install`                                                                                |
| `Build input file cannot be found: …RCTThirdPartyFabricComponentsProvider.mm`                                                                | Same wipe; RN codegen output missing at plan time                                                                                                                                             | Rerun the build — RN's `[RN]Check rncore` script phase regenerates it                                                                                                                    |
| `cannot find 'exsqlite3_open' in scope` (+ log note `could not resolve libclang.dylib … did not match the configured compiler`)              | Nix shell `CC`/`CXX`/`LD`/`AR` leak into `xcodebuild`; Xcode 27 then disables explicit modules, so `-import-underlying-module` Swift pods lose their C symbols                                | Build via `mobile:ios` / `mobile:pod-install` (both unset those vars); never bare `xcodebuild` / `expo run:ios` from a direnv shell                                                      |
| `module '_Builtin_stdarg' is needed but has not been provided` / `failed to emit precompiled module '…ExpoSQLite-*.pcm'`                     | expo-sqlite's public `sqlite3.h` shadows the SDK header, so Xcode 27's explicit-module scan resolves the include to the SDK `SQLite3` module and omits builtin modules the real compile needs | Pods build Swift modules implicitly (`SWIFT_ENABLE_EXPLICIT_MODULES = NO`) via `withPodverseIosPodBuildSettings` + `ensure-ios-pod-build-settings.sh`; app target keeps explicit modules |
| `Command SwiftCompile failed` / `swift-frontend` SILGen crash in `AsyncFunctionDefinition.build` (xcodebuild 65, no diagnostic)              | Swift 6.4.2 crashes on `switch consume` + `case .failure(let error as any Error):` when ExpoModulesCore builds from source (`usePrecompiledModules: false`)                                   | `ensure-expo-modules-core-swift.sh` drops the cast; runs from `mobile:install` / `mobile:ios` / `mobile:pod-install` / EAS post-install                                                  |
| `the following command failed with exit code 0 but produced no further output` on `SwiftCompile` for `ExpoModulesJSI`, then `ARCHIVE FAILED` | Xcode 27 prints that line for a warning when `expo-modules-jsi`'s nested `xcodebuild` uses `-quiet`. The xcframework build itself succeeded.                                                  | `ensure-expo-modules-jsi-xcodebuild.sh` drops `-quiet`; runs from `mobile:install` / `mobile:ios` / `mobile:pod-install` / EAS post-install                                              |
| `Unable to resolve react-native-web`                                                                                                         | Expo auto web without RN-web                                                                                                                                                                  | `platforms: ['ios', 'android']` in `app.config.ts`                                                                                                                                       |
| Root `npm ci` installs Expo                                                                                                                  | Mobile re-added to root workspaces                                                                                                                                                            | Keep explicit server app list in root `workspaces`                                                                                                                                       |

### Expo `install` for native peers (SDK 58)

Do **not** run bare `npx expo install` from the monorepo root. Prefer:

```bash
npm --prefix apps/mobile exec -- expo install react-native-screens react-native-gesture-handler react-native-safe-area-context expo-secure-store
# or after editing package.json ranges:
npm run mobile:install
```

SDK 58 / RN 0.88 defaults to pin:

- `react-native-screens`: `~4.30.0`
- `react-native-gesture-handler`: `~3.3.0`
- `react-native-safe-area-context`: `~5.10.1`
- `expo-secure-store`: `~58.0.2`

After changing those native modules, rebuild E2E/manual apps (`mobile:e2e:ios` / `mobile:e2e:android`
or `mobile:ios` / `mobile:android`).

## Commands (repo root)

Prefer composites first; use the finer-grained scripts only when isolating a failure:

```bash
# One-shots
# Inside Linux org-sandbox (root workspaces + packages + standalone mobile JS):
npm run deps:init
# On the macOS host (native mobile exception only; standalone apps/mobile):
./scripts/nix/with-env npm run deps:init:native
npm run mobile:reset

# Day-to-day
./scripts/nix/with-env npm run mobile:dev
npm run mobile:ios -- --device "iPhone 17 Pro"
npm run mobile:android -- --device Pixel_6_Pro_API_33

# Finer-grained (debug / partial reruns)
npm run mobile:install
npm run build:packages # inside Linux org-sandbox
npm run mobile:prebuild
npm run mobile:prebuild -- --clean
npm run mobile:pod-install
```

**`tar` override policy:** keep no explicit `tar` override in `apps/mobile/package.json` by
default. Add a temporary pin only when `expo prebuild` fails with a reproducible `reading 'extract'`
error, and remove it once the dependency chain no longer needs it.

**Default devices (agents):**

- **Manual (dev):** `"iPhone 17 Pro"` and `Pixel_6_Pro_API_33` (what `mobile:ios` / `mobile:android`
  default to when `--device` is omitted).
- **E2E (Maestro / Make):** `"iPhone 17 Pro E2E"` and `Pixel_6_Pro_API_33_e2e` — boot via
  `bash scripts/mobile/ensure-devices.sh e2e`; never point Make at manual slots.
- Never bare `--device` (interactive picker) unless the operator asks to pick a physical device.
  See [mobile-ios-simulator](/.cursor/rules/mobile-ios-simulator.mdc).
- **Android AVD tune:** Prefer API 33 `google_apis` **arm64-v8a**. `ensure-devices.sh` applies
  ram=4096 / cores=6 / `hw.gpu.mode=host` / heap=512 and boots with `-gpu host -no-boot-anim`.
  Re-apply without boot: `bash scripts/mobile/ensure-devices.sh tune-android` (then restart the
  emulator). Do not recommend x86_64 images on Apple Silicon. Details:
  [APPS-MOBILE.md](/apps/mobile/APPS-MOBILE.md) § Dev client workflow.

## CI / publish

- Server `/test`, `publish-staging`, `publish-main`: **never** build or publish mobile binaries.
- `/test` already runs `apps/mobile` ESLint via `npm run lint` (`lint-with-summary` → `lint:mobile`).
  No Maestro / mobile unit suite in GitHub Actions — operators run `mobile:e2e:test` locally (same
  policy as web E2E staying out of `/test`).
- Marketing version: `bump-version.sh` bumps `apps/mobile/package.json` explicitly (not via
  `npm query .workspace`).

## Design tokens

Mobile depends on `@podverse/org-tokens` from npm. Do not import
`@podverse/ui`. Theme alignment: **mobile-theme-parity** skill.

## Marketing version

`apps/mobile/app.config.ts` sets `version` from `apps/mobile/package.json`. Re-run prebuild after a
bump if native trees exist.
