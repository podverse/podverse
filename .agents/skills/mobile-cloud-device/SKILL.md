---
name: mobile-cloud-device
description: Use when running or changing Podverse BrowserStack mobile cloud E2E, internal iOS EAS builds for cloud tests, or debugging cloud-device ATS, Dev Client onboarding, URL-entry, tab-tap, or artifact failures.
---

# Mobile cloud device runs (BrowserStack Local)

The canonical runbook is `apps/mobile/e2e/HOW-TO-RUN.md` ("Cloud BrowserStack runs") and the
org-shared device-cloud plan (`docs/testing/DEVICE-CLOUD.md`, draft PR until Phase C lands).
Use this checklist for a cloud spike or CI run so repeated gotchas stay handled.

## Before the build

- Pull/sync the merged fix commit first; build `.next` with EAS `internal` (`development` env,
  dev-client, existing distribution certificate, no store submission).
- EAS `internal` iOS needs EAS-managed internal/ad-hoc **provisioning profiles for both
  `PodverseNext` and `ImageNotification` plus at least one registered Apple device**. If EAS
  says no registered devices, register **one** real device via `eas device:create` (Website
  flow), install the downloaded profile on that phone, finish registration/Done, and remove the
  profile if desired. Do **not** install the EAS build or scan its QR on that phone; BrowserStack
  re-signs the `.ipa` for its own devices and does not need a BrowserStack UDID.
- Answer EAS prompts: encryption **yes** (standard/exempt, default), `expo-updates` **no**,
  Apple login **yes** if asked, reuse the existing distribution certificate and existing
  provisioning profiles, decline extra devices/new certificates. A failed credential attempt can
  still increment the remote build number.
- `eas-store.sh build` downloads the finished `.ipa` to `.artifacts/mobile-builds/`; record its
  build ID, commit, and path. BrowserStack re-signing drops entitlements (push, App Groups,
  Associated Domains, Keychain groups, Apple Pay); note for later flows.
- Internal builds (`EAS_BUILD_PROFILE=internal`) add ATS `NSExceptionDomains` for
  `bs-local.com` in `app.config.ts`. Beta/production keep `NSAllowsLocalNetworking` only. iOS ATS
  does not treat `bs-local.com` as local networking; without the internal exception the dev
  client fails with `NSURLErrorDomain -1022` for Metro and for API/test-assets.

## Local stack and tunnel

- Start the mobile E2E API and test-assets too, even for the UI-only `hello-world` flow:
  `npm run mobile:e2e:api:bg`, `npm run mobile:e2e:test-assets:bg`. The app calls `GET /config` at
  startup; if it fails, `console.error` triggers the React Native dev LogBox toast over the
  bottom tab bar and the first tab tap can dismiss the toast instead of navigating (`tab-more`
  false failure). Check `curl http://localhost:4230/api/v2/health`.
- Start Metro with both API base URLs pointed through the tunnel and lazy bundling off:

```bash
EXPO_NO_METRO_LAZY=1 \
EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS=http://bs-local.com:4230/api/v2 \
EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID=http://bs-local.com:4230/api/v2 \
npm run mobile:dev:e2e
```

`EXPO_NO_METRO_LAZY=1` avoids the cloud iOS reload loop: ATS blocks the debug dev client's
cleartext `ws://bs-local.com:8081` HMR and network-inspector WebSockets, and when a lazy
route chunk subsequently loads, `HMRClient.registerBundle` calls
`DevSettings.reload('Bundle Splitting – Metro disconnected')`. With lazy disabled, the
initial bundle includes all routes (no lazy chunk registration), and the remaining WebSocket
ATS errors are non-blocking noise.

- Set BrowserStack Maestro `setEnvVariables.TIMEOUT_SLOWEST` to at least `120000` for cloud
  runs. The cold iOS dev bundle is ~26 MB and takes tens of seconds through the tunnel; the
  local 20s default aborts during `Downloading X%...` before `home-screen`.

- Use one `BrowserStackLocal` tunnel with `--local-identifier podverse-spike`; expose Metro
  (:8081), API (:4230), and test-assets (:2111) via `bs-local.com`. Load BrowserStack keys only
  through the OpenBao loader/wrapper (`bao login -no-print`, never print/paste token values;
  `./scripts/nix/with-env --quiet` avoids banner-polluted stdout). Always tear down tunnel,
  Metro, API, and test-assets after the run.
- Cloud suite zip has one parent folder; upload app via `/app-automate/maestro/v2/app`, suite via
  `/app-automate/maestro/v2/test-suite`, start Android `/android/build` or iOS `/ios/build` with
  `local: "true"`, matching `localIdentifier`, `maestroVersion: "2.12.0"`, and timeout env vars.

## iOS Dev Client flow details (fresh install)

- A fresh iOS install shows Expo Dev Launcher onboarding: `Finding Dev Servers` → `Next` →
  optional system `Allow` → `Done`; `shared/connect-dev-client-launcher.yaml` handles it.
- If discovery does not show the tunnel URL, tap `Enter URL manually`; the URL field expands
  below it. On the 402×874 iPhone target its center is `50%,42%` (not `50%,34%`); after
  `inputText` wait for `Connect` enabled and tap it.
- If the app installs/launches but never reaches `home-screen`, inspect the BrowserStack device
  log for `CFNetwork`/`NSURLErrorDomain -1022` ATS errors and check the screenshot for the dev
  launcher onboarding or collapsed URL form. If the manifest/bundle downloaded (200) but the
  app stays on `Downloading X%...` and repeats the bundle GET, apply the
  `EXPO_NO_METRO_LAZY=1` / `TIMEOUT_SLOWEST=120000` runbook settings above.

## Artifact and report downloads

- Prefer the URLs returned in the BrowserStack session/test JSON instead of constructing paths:
  `commands_log` is `/commandslogs`, `maestro_commands` is `/commandlogs`, `device_log` is
  `/devicelogs`, `maestro_log` is `/maestrologs`. Request `crash_logs` only when
  `crash_logs_count > 0` and a URL exists. `network_log` 400
  `BROWSERSTACK_NETWORK_LOGS_NOT_CAPTURED` means the app is not configured for network logs, not
  a wrong path.
- Keep fixture-only artifacts under `.artifacts/` (gitignored); redact secrets and stop local
  services. Do not put secrets or signing files in the repo.
