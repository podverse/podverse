# How to run mobile E2E

From the **monorepo root**. Use the VS Code / Cursor tabs from
`org-shared/.vscode/terminals.json` — exact names below. Do not paste
leave-running processes into the same shell as one-shot commands. Metro, the mobile E2E API,
and test-assets block until you stop them.

This file is a **numbered runbook**. Do **not** run Maestro until
[section 6](#6-run-maestro). One-flow commands, the
[complete area list](#complete-area-list), and `:all` live there. They need the earlier
tiers, a native tree, leave-running services, health checks, and installed E2E binaries.

A cold wipe (`clean:all`, `mobile:reset`) lives in
[FULL-REPO-VERIFICATION-COMMANDS.md](/docs/testing/FULL-REPO-VERIFICATION-COMMANDS.md).
Use that file from step 0 when you want every repo test after a reset. This file is the
mobile slice plus the unit / API / web steps that must come first.

## 1. Before mobile — unit, API, and web

Finish these before any Maestro command. Skip this section only when those tiers already
passed on this checkout and you are debugging a mobile flow.

**Root** — package and app unit tests (does **not** include `apps/mobile`):

```bash
npm run test:unit
```

**Mobile** — mobile Vitest and type-check (standalone install; excluded from root
`test:unit` and root `type-check`):

```bash
npm --prefix apps/mobile run test
npm run type-check:mobile
```

**Root** — static checks and builds (full-repo pass):

```bash
npm run lint
npm run type-check
npm run openapi:check
npm run i18n:validate
npm run build
```

**Root** — API integration plus web and management-web Playwright (HTML reports):

```bash
make test_deps
make e2e_test_report
```

`e2e_test_report` starts the web E2E servers, runs API integration tests, then all web and
management-web variants. Reports stay closed by default; add `E2E_OPEN_REPORT=1` to open the
report hub when the run finishes, or `E2E_STEP_SCREENSHOTS=false` to skip per-step screenshots.

API integration only (still needs `make test_deps`):

```bash
npm run test:e2e:api
```

## 2. First-time native (once per machine)

Do this once per machine, after an Expo / React Native upgrade, or when the generated
`ios/` / `android/` trees do not match the installed packages. `mobile:e2e:ios` and
`mobile:e2e:android` assume those trees already exist.

**Mobile**:

```bash
npm run mobile:install
npm run build:packages
npm run mobile:prebuild
```

For a clean recover (reinstall mobile deps, then prebuild), use `npm run mobile:reset`
instead of `mobile:install` + `mobile:prebuild`. Detail:
[APPS-MOBILE.md](/apps/mobile/APPS-MOBILE.md).

The `video-transition` flow needs the committed fixture
`tools/test-assets/assets/e2e/videos/e2e-video-short-30s.mp4`. If it is missing,
regenerate E2E media once (idempotent, skip-if-exists):

**Root**:

```bash
npm run generate:e2e-media -w podverse-test-assets
```

## 3. Prepare test databases

Every full-suite or API-backed run. **Mobile** (one-shot; exits):

```bash
make mobile_e2e_deps
```

`npm run mobile:e2e:test:all` and any API-backed `mobile:e2e:test` run also call
`make mobile_e2e_seed` before Maestro. You do not need a separate seed step.

MQ is not a mobile E2E prerequisite. Local Artemis maps to host port `5684` because Maestro
device discovery reserves localhost `5555–5683` for emulator ADB. The runner exits **78**
if another host service sits in that range — see [Blocked runs](#blocked-runs-exit-78).

## 4. Leave-running services

Start these and leave them up. Do not continue until each tab is listening.

### Cold start (nothing running)

No **Dev**, **Mobile Metro**, or **Workers** required. First-time native
(`mobile:install` / `mobile:prebuild`) is [section 2](#2-first-time-native-once-per-machine).

**Mobile** (one-shot):

```bash
make mobile_e2e_deps
bash scripts/mobile/ensure-devices.sh e2e
```

Then this section’s three leave-running tabs, [section 5](#5-confirm-health-then-install-the-app)
health + **Mobile E2E iOS** / **Mobile E2E Android**, then **Mobile Maestro**. Example
playback flow: `npm run mobile:e2e:test -- --platform ios player-screen`.

### Pause local for Maestro

Do **not** reuse **Dev**’s `dev:test-assets`. It binds `localhost` (often IPv6-only).
Mobile E2E needs **Mobile E2E test-assets** (`BIND_ADDRESS=0.0.0.0` on `:2111`).
That wrapper will not start if **Dev** already owns the port.

- **Stop:** **Dev** (`dev:all:watch`) and **Mobile Metro**. Leave **Workers**.
- **Start:** **Mobile E2E Metro** (`mobile:dev:e2e`), **Mobile E2E API**,
  **Mobile E2E test-assets**. Then health + **Mobile E2E iOS**. Leave
  `"iPhone 17 Pro"` on its current screen. Use `"iPhone 17 Pro E2E"`.
- **Resume:** stop **Mobile E2E Metro** and **Mobile E2E test-assets**. Stop the
  API with `npm run mobile:e2e:api:stop` — `mobile:e2e:api:bg` detaches, so
  closing that tab leaves `:4230` running. Quit the E2E app and leave it quit
  (`xcrun simctl terminate "iPhone 17 Pro E2E" com.podverse.app.next`).
  Restart **Dev** and **Mobile Metro**. Reload `"iPhone 17 Pro"`. Opening the
  E2E app while **Mobile Metro** owns `:8081` keeps the old `:4230` bundle and
  prints its errors in that tab.

UI-only areas (`hello-world`, …) can stay on **Mobile Metro** and skip API / test-assets.

**Mobile E2E Metro** (leave running — not `mobile:dev` in **Mobile Metro**):

```bash
npm run mobile:dev:e2e
```

That injects iOS `http://localhost:4230/api/v2` and Android `http://10.0.2.2:4230/api/v2`,
plus `EXPO_PUBLIC_MOBILE_E2E=1` and `EXPO_PUBLIC_BOOST_LIGHTNING_ENABLED=1`. After changing
those flags, reload or reinstall the E2E app so Metro rebundles.

**Mobile E2E API** (leave running):

```bash
npm run mobile:e2e:api:bg
```

Restart this after API fixture code changes (`PODVERSE_E2E_FIXTURES` / search / add-by-RSS
fixtures) — `e2e-api.sh` rebuilds on start. The Maestro runner fails fast if `/api/v2/health`
does not report `fixturesEnabled: true`. The runner briefly stops and restarts this managed
API around its database reseed so Postgres can be recreated without invalidating the API
connection pool. Leave the API up when only Metro restarts.

`npm run mobile:e2e:api:health` checks `/api/v2/health` and `/api/v2/health/ready`.
`/health` can return 200 while `/health/ready` is 503 because Postgres `:5732` or
Valkey `:6679` is down. That database comes from `make mobile_e2e_deps`. Stop a
background API with `npm run mobile:e2e:api:stop`.

**Mobile E2E test-assets** (leave running — required for the full suite and any playback
flow):

```bash
npm run mobile:e2e:test-assets
```

Same `podverse-test-assets` fixtures as web, but this wrapper binds `0.0.0.0` so iOS
`127.0.0.1` and Android `10.0.2.2` can play. Do not reuse **Dev**’s `:2111`. Stop with
`npm run mobile:e2e:test-assets:stop`.

## 5. Confirm health, then install the app

**Mobile** (one-shot; exits):

```bash
npm run mobile:e2e:api:health
npm run mobile:e2e:test-assets:health
```

Do not install or run Maestro until both health commands succeed. The API health payload
must show `fixturesEnabled: true`.

**Mobile E2E iOS** (wait until it finishes):

```bash
npm run mobile:e2e:ios
```

**Mobile E2E Android** (wait until it finishes):

```bash
npm run mobile:e2e:android
```

## 6. Run Maestro

**Mobile Maestro** (exit when done). Prefer one platform at a time so you can read the
report before the next run replaces `latest`.

### Preflight

Before a sweep (or when the environment may have drifted), run:

```bash
npm run mobile:e2e:preflight
```

Exit **78** means the environment is blocked. One Error line names each problem: Metro on
`:8081` is not the E2E bundle, the API on `:4230` is missing / unmanaged / without fixtures,
test-assets on `:2111` is down, Docker is down, free disk is under 30 GB, or the installed
native stamp does not match this checkout (reinstall with `npm run mobile:e2e:ios`). Fix
those, then rerun. `./scripts/abctest/run.sh` runs this check before an iOS-bound set.

### One flow

`<area>` is the basename of `apps/mobile/e2e/<area>.yaml` (not `shared/`).

```bash
npm run mobile:e2e:test -- --platform ios <area>
npm run mobile:e2e:test -- --platform android <area>
```

A comma-separated list runs several areas in one invocation and writes **one** report hub
(`latest` points at that hub). Reports do not open automatically; pass `--open-report` or set
`E2E_OPEN_REPORT=1` only when you want the browser opened:

```bash
npm run mobile:e2e:test -- --platform ios hello-world,locale-switch-home-smoke
```

Omit `--platform` to run both phones. Bare `npm run mobile:e2e:test` is UI-only
`hello-world` only. Which stack each area needs is in
[One flow at a time](#one-flow-at-a-time).

### Complete area list

Every phone `<area>` you can pass. Each line is one top-level file under
`apps/mobile/e2e/`. Prefer iOS first; fix it, then run the same area on Android.

**iOS**

```bash
npm run mobile:e2e:test -- --platform ios about
npm run mobile:e2e:test -- --platform ios add-by-rss
npm run mobile:e2e:test -- --platform ios add-by-rss-anonymous
npm run mobile:e2e:test -- --platform ios add-by-rss-anonymous-artist
npm run mobile:e2e:test -- --platform ios add-by-rss-anonymous-podroll
npm run mobile:e2e:test -- --platform ios add-by-rss-anonymous-sections
npm run mobile:e2e:test -- --platform ios add-by-rss-artist
npm run mobile:e2e:test -- --platform ios add-by-rss-credentials
npm run mobile:e2e:test -- --platform ios add-by-rss-device-credentials
npm run mobile:e2e:test -- --platform ios add-by-rss-directory-match-anonymous
npm run mobile:e2e:test -- --platform ios add-by-rss-directory-match-signed-in
npm run mobile:e2e:test -- --platform ios add-by-rss-episode-sections
npm run mobile:e2e:test -- --platform ios add-by-rss-livestream
npm run mobile:e2e:test -- --platform ios add-by-rss-remote-items
npm run mobile:e2e:test -- --platform ios add-by-rss-sign-in
npm run mobile:e2e:test -- --platform ios add-by-rss-track
npm run mobile:e2e:test -- --platform ios album
npm run mobile:e2e:test -- --platform ios alternate-enclosure
npm run mobile:e2e:test -- --platform ios download-format
npm run mobile:e2e:test -- --platform ios api-health
npm run mobile:e2e:test -- --platform ios archived-clip
npm run mobile:e2e:test -- --platform ios artist
npm run mobile:e2e:test -- --platform ios artist-unsubscribe
npm run mobile:e2e:test -- --platform ios auth-change-password
npm run mobile:e2e:test -- --platform ios auth-login
npm run mobile:e2e:test -- --platform ios auth-logout
npm run mobile:e2e:test -- --platform ios auth-sessions
npm run mobile:e2e:test -- --platform ios authenticator-settings
npm run mobile:e2e:test -- --platform ios auto-queue-advance
npm run mobile:e2e:test -- --platform ios banner-notification
npm run mobile:e2e:test -- --platform ios boost-entry
npm run mobile:e2e:test -- --platform ios boost-messages
npm run mobile:e2e:test -- --platform ios boost-send
npm run mobile:e2e:test -- --platform ios browse
npm run mobile:e2e:test -- --platform ios custom-api
npm run mobile:e2e:test -- --platform ios deep-link
npm run mobile:e2e:test -- --platform ios detail-sort-prefs
npm run mobile:e2e:test -- --platform ios engine-audio-spike
npm run mobile:e2e:test -- --platform ios error-log
npm run mobile:e2e:test -- --platform ios hello-world
npm run mobile:e2e:test -- --platform ios history-screen
npm run mobile:e2e:test -- --platform ios hls-playback
npm run mobile:e2e:test -- --platform ios home
npm run mobile:e2e:test -- --platform ios identity-remap
npm run mobile:e2e:test -- --platform ios library-downloads
npm run mobile:e2e:test -- --platform ios library-playlists
npm run mobile:e2e:test -- --platform ios livestream-player-controls
npm run mobile:e2e:test -- --platform ios locale-switch-home-smoke
npm run mobile:e2e:test -- --platform ios make-clip
npm run mobile:e2e:test -- --platform ios membership-checkout
npm run mobile:e2e:test -- --platform ios membership-gate
npm run mobile:e2e:test -- --platform ios notifications-inbox
npm run mobile:e2e:test -- --platform ios offline-mode
npm run mobile:e2e:test -- --platform ios opml
npm run mobile:e2e:test -- --platform ios opml-signed-out
npm run mobile:e2e:test -- --platform ios perf-browse-chip-switch
npm run mobile:e2e:test -- --platform ios perf-chip-switch
npm run mobile:e2e:test -- --platform ios perf-scroll
npm run mobile:e2e:test -- --platform ios play-mini-player
npm run mobile:e2e:test -- --platform ios playback-cross-device
npm run mobile:e2e:test -- --platform ios playback-ended-livestream-restore
npm run mobile:e2e:test -- --platform ios playback-multi-device-handoff
npm run mobile:e2e:test -- --platform ios playback-offline-reconciliation
npm run mobile:e2e:test -- --platform ios playback-resume-on-relaunch
npm run mobile:e2e:test -- --platform ios player-screen
npm run mobile:e2e:test -- --platform ios playlist-detail-tags
npm run mobile:e2e:test -- --platform ios podcast-episode
npm run mobile:e2e:test -- --platform ios push
npm run mobile:e2e:test -- --platform ios queue-add
npm run mobile:e2e:test -- --platform ios queue-screen
npm run mobile:e2e:test -- --platform ios recommendations
npm run mobile:e2e:test -- --platform ios remote-item-stubs
npm run mobile:e2e:test -- --platform ios removed-content
npm run mobile:e2e:test -- --platform ios removed-content-log
npm run mobile:e2e:test -- --platform ios search
npm run mobile:e2e:test -- --platform ios search-unparsed
npm run mobile:e2e:test -- --platform ios settings-developer
npm run mobile:e2e:test -- --platform ios settings-downloads
npm run mobile:e2e:test -- --platform ios settings-select
npm run mobile:e2e:test -- --platform ios show-notes
npm run mobile:e2e:test -- --platform ios signup-add-by-rss-limit
npm run mobile:e2e:test -- --platform ios subscriptions-anonymous
npm run mobile:e2e:test -- --platform ios tab-root-header
npm run mobile:e2e:test -- --platform ios tab-switch-playback
npm run mobile:e2e:test -- --platform ios taste-profile
npm run mobile:e2e:test -- --platform ios taste-profile-consent
npm run mobile:e2e:test -- --platform ios terms-account-access
npm run mobile:e2e:test -- --platform ios terms-taste-profile-consent
npm run mobile:e2e:test -- --platform ios track
npm run mobile:e2e:test -- --platform ios v4-carryover-anonymous
npm run mobile:e2e:test -- --platform ios v4-download-carryover
npm run mobile:e2e:test -- --platform ios v4v-nwc-connect
npm run mobile:e2e:test -- --platform ios v4v-providers
npm run mobile:e2e:test -- --platform ios video-transition
```

**Android**

```bash
npm run mobile:e2e:test -- --platform android about
npm run mobile:e2e:test -- --platform android add-by-rss
npm run mobile:e2e:test -- --platform android add-by-rss-anonymous
npm run mobile:e2e:test -- --platform android add-by-rss-anonymous-artist
npm run mobile:e2e:test -- --platform android add-by-rss-anonymous-podroll
npm run mobile:e2e:test -- --platform android add-by-rss-anonymous-sections
npm run mobile:e2e:test -- --platform android add-by-rss-artist
npm run mobile:e2e:test -- --platform android add-by-rss-credentials
npm run mobile:e2e:test -- --platform android add-by-rss-device-credentials
npm run mobile:e2e:test -- --platform android add-by-rss-directory-match-anonymous
npm run mobile:e2e:test -- --platform android add-by-rss-directory-match-signed-in
npm run mobile:e2e:test -- --platform android add-by-rss-episode-sections
npm run mobile:e2e:test -- --platform android add-by-rss-livestream
npm run mobile:e2e:test -- --platform android add-by-rss-remote-items
npm run mobile:e2e:test -- --platform android add-by-rss-sign-in
npm run mobile:e2e:test -- --platform android add-by-rss-track
npm run mobile:e2e:test -- --platform android album
npm run mobile:e2e:test -- --platform android alternate-enclosure
npm run mobile:e2e:test -- --platform android download-format
npm run mobile:e2e:test -- --platform android api-health
npm run mobile:e2e:test -- --platform android archived-clip
npm run mobile:e2e:test -- --platform android artist
npm run mobile:e2e:test -- --platform android artist-unsubscribe
npm run mobile:e2e:test -- --platform android auth-change-password
npm run mobile:e2e:test -- --platform android auth-login
npm run mobile:e2e:test -- --platform android auth-logout
npm run mobile:e2e:test -- --platform android auth-sessions
npm run mobile:e2e:test -- --platform android authenticator-settings
npm run mobile:e2e:test -- --platform android auto-queue-advance
npm run mobile:e2e:test -- --platform android banner-notification
npm run mobile:e2e:test -- --platform android boost-entry
npm run mobile:e2e:test -- --platform android boost-messages
npm run mobile:e2e:test -- --platform android boost-send
npm run mobile:e2e:test -- --platform android browse
npm run mobile:e2e:test -- --platform android custom-api
npm run mobile:e2e:test -- --platform android deep-link
npm run mobile:e2e:test -- --platform android detail-sort-prefs
npm run mobile:e2e:test -- --platform android engine-audio-spike
npm run mobile:e2e:test -- --platform android error-log
npm run mobile:e2e:test -- --platform android hello-world
npm run mobile:e2e:test -- --platform android history-screen
npm run mobile:e2e:test -- --platform android hls-playback
npm run mobile:e2e:test -- --platform android home
npm run mobile:e2e:test -- --platform android identity-remap
npm run mobile:e2e:test -- --platform android library-downloads
npm run mobile:e2e:test -- --platform android library-playlists
npm run mobile:e2e:test -- --platform android livestream-player-controls
npm run mobile:e2e:test -- --platform android locale-switch-home-smoke
npm run mobile:e2e:test -- --platform android make-clip
npm run mobile:e2e:test -- --platform android membership-checkout
npm run mobile:e2e:test -- --platform android membership-gate
npm run mobile:e2e:test -- --platform android notifications-inbox
npm run mobile:e2e:test -- --platform android offline-mode
npm run mobile:e2e:test -- --platform android opml
npm run mobile:e2e:test -- --platform android opml-signed-out
npm run mobile:e2e:test -- --platform android perf-browse-chip-switch
npm run mobile:e2e:test -- --platform android perf-chip-switch
npm run mobile:e2e:test -- --platform android perf-scroll
npm run mobile:e2e:test -- --platform android play-mini-player
npm run mobile:e2e:test -- --platform android playback-cross-device
npm run mobile:e2e:test -- --platform android playback-ended-livestream-restore
npm run mobile:e2e:test -- --platform android playback-multi-device-handoff
npm run mobile:e2e:test -- --platform android playback-offline-reconciliation
npm run mobile:e2e:test -- --platform android playback-resume-on-relaunch
npm run mobile:e2e:test -- --platform android player-screen
npm run mobile:e2e:test -- --platform android playlist-detail-tags
npm run mobile:e2e:test -- --platform android podcast-episode
npm run mobile:e2e:test -- --platform android push
npm run mobile:e2e:test -- --platform android queue-add
npm run mobile:e2e:test -- --platform android queue-screen
npm run mobile:e2e:test -- --platform android recommendations
npm run mobile:e2e:test -- --platform android remote-item-stubs
npm run mobile:e2e:test -- --platform android removed-content
npm run mobile:e2e:test -- --platform android removed-content-log
npm run mobile:e2e:test -- --platform android search
npm run mobile:e2e:test -- --platform android search-unparsed
npm run mobile:e2e:test -- --platform android settings-developer
npm run mobile:e2e:test -- --platform android settings-downloads
npm run mobile:e2e:test -- --platform android settings-select
npm run mobile:e2e:test -- --platform android show-notes
npm run mobile:e2e:test -- --platform android signup-add-by-rss-limit
npm run mobile:e2e:test -- --platform android subscriptions-anonymous
npm run mobile:e2e:test -- --platform android tab-root-header
npm run mobile:e2e:test -- --platform android tab-switch-playback
npm run mobile:e2e:test -- --platform android taste-profile
npm run mobile:e2e:test -- --platform android taste-profile-consent
npm run mobile:e2e:test -- --platform android terms-account-access
npm run mobile:e2e:test -- --platform android terms-taste-profile-consent
npm run mobile:e2e:test -- --platform android track
npm run mobile:e2e:test -- --platform android v4-carryover-anonymous
npm run mobile:e2e:test -- --platform android v4-download-carryover
npm run mobile:e2e:test -- --platform android v4v-nwc-connect
npm run mobile:e2e:test -- --platform android v4v-providers
npm run mobile:e2e:test -- --platform android video-transition
```

`tablet` is opt-in and is not part of `:all`. See
[Tablet screenshots](#tablet-screenshots-opt-in).

### Full phone suite

```bash
npm run mobile:e2e:test:all -- --platform ios
npm run mobile:e2e:test:all -- --platform android
```

Equivalent without a platform filter (both phones in one run):
`npm run mobile:e2e:test:all` or `npm run mobile:e2e:test -- all`.

`--parallel` (`npm run mobile:e2e:test:all:parallel`) runs both slots at once. It is
opt-in: both devices then compete with Metro, the API, and the Maestro JVM, which is what
produces wedged-device blocks. Use it for a green-suite sweep; leave it off while
debugging.

## 7. Open reports

**Mobile**:

```bash
open .artifacts/mobile-e2e-reports/latest/failures.json
open .artifacts/mobile-e2e-reports/latest/index.html
open .artifacts/mobile-e2e-reports/latest/ios-phone/index.html
open .artifacts/mobile-e2e-reports/latest/android-phone/index.html
```

`failures.json` is the compact fail index. Slot pages list flows fails-first and link into
`flows/<slug>/index.html`. Hub cards open slot summaries in a new tab.

Flow pages show sequence-aware command order when Maestro provides sequence metadata.
Legacy logs without that metadata are labeled as having unavailable ordering.
`failures.json` also includes the failed step and raw command-log path.

A hub that says **0 passed, 0 failed** or **No flow logs recognized** means the report
parser did not read any Maestro command log. It is not a pass and not "nothing ran." Trust
the terminal `[Passed]`/`[Failed]` lines and the screenshots. Recognized layouts are
`commands-(Title).json` and Maestro 2.12+ `<timestamp>/<Flow Title>/commands.json`.

Each `npm run mobile:e2e:test` invocation writes its own report directory under
`.artifacts/mobile-e2e-reports/`; `latest` is a symlink to the last one. Prefer a
comma-list when you want one hub for several areas.

The runbook ends here. Everything below is reference (scoped flows, tablet, failures).

## One flow at a time

The command pattern and the [complete area list](#complete-area-list) are in
[section 6](#6-run-maestro). After [sections 3–5](#3-prepare-test-databases) are up, run
**one** area in **Mobile Maestro**. Prefer iOS first; fix it, then run the same area on
Android so a shared launch failure does not burn a full Android pass. `shared/` YAML is
not a selector. The groups below are the same areas, split by required stack.

```bash
npm run mobile:e2e:test -- --platform ios <area>
npm run mobile:e2e:test -- --platform android <area>
```

Omit `--platform` to run both phones. Bare `npm run mobile:e2e:test` is UI-only
`hello-world` only.

New top-level `apps/mobile/e2e/<area>.yaml` files are included in `:all` automatically. If
a new flow needs the E2E API when run alone, add its basename to `flow_needs_e2e_api` in
[`scripts/mobile/e2e-test.sh`](/scripts/mobile/e2e-test.sh). If it needs `:2111`, add it to
`flow_needs_test_assets` in the same script.

### UI-only areas

**Mobile Metro** may stay on `npm run mobile:dev` (no `:4230`) for these UI-only
areas. API and test-assets are optional. Still install from **Mobile E2E iOS** /
**Mobile E2E Android**. API-backed areas need **Mobile E2E Metro** instead.

```text
debug-trace
error-log
hello-world
locale-switch-home-smoke
settings-select
tab-root-header
```

### API-backed areas

Same stack as [sections 3–5](#3-prepare-test-databases). Test-assets on `:2111` are
optional for this group.

Seeded login: `e2e-user@example.com` / `Test!1Aa`. Authenticated flows sign in through
`shared/login-seeded-user.yaml`, which taps the E2E-only `e2e-quick-login` control
(`__DEV__` and `EXPO_PUBLIC_MOBILE_E2E=1`) and skips the form. `auth-login` is the flow
that still walks the form (`shared/login-seeded-user-ui.yaml`). `auth-change-password`
signs in through that form as its own account (`e2e-change-password-ios@example.com` on
iOS, `e2e-change-password-android@example.com` on Android, password `Test!1Aa`), changes
that password, and changes it back. It does not use `e2e-user@example.com`.

`membership-checkout` signs in and buys through the fake billing client (`__DEV__` and
`EXPO_PUBLIC_MOBILE_E2E=1`); a release build does not select that client.

`v4v-nwc-connect`, `v4v-player-setup`, and `v4v-providers` sign in through `shared/login-seeded-user.yaml`.
They also need **Mobile E2E Metro**, because that process sets `EXPO_PUBLIC_BOOST_LIGHTNING_ENABLED`.
`v4v-nwc-connect` opens **Connect Alby Hub** and backs out of the explanation screen without
starting the browser handoff. Do not tap **Connect a Wallet**, **Open Alby Hub**, or **Use This
Link**.

```text
about
add-by-rss-remote-items
album
alternate-enclosure
download-format
api-health
archived-clip
artist
artist-unsubscribe
auth-change-password
auth-login
auth-logout
auth-sessions
authenticator-settings
boost-entry
boost-messages
boost-send
browse
custom-api
deep-link
detail-sort-prefs
history-screen
home
identity-remap
library-playlists
membership-checkout
notifications-inbox
offline-mode
opml
opml-signed-out
perf-browse-chip-switch
perf-chip-switch
perf-scroll
playback-ended-livestream-restore
playback-multi-device-handoff
playlist-detail-tags
podcast-episode
push
queue-add
queue-screen
recommendations
remote-item-stubs
removed-content
removed-content-log
search
search-unparsed
settings-developer
settings-downloads
subscriptions-anonymous
taste-profile
taste-profile-consent
terms-account-access
terms-taste-profile-consent
track
v4-carryover-anonymous
v4v-nwc-connect
v4v-player-setup
v4v-providers
```

`perf-chip-switch` and `perf-scroll` sign in as `e2e-perf@example.com` and turn on
`PODVERSE_E2E_PERF_VOLUME=1` for their own reseed (100 channels, 300 items). That seed gives every
channel one local image from the test-assets server and no item images. To measure third-party
artwork instead, export `PODVERSE_E2E_PERF_REMOTE_IMAGES=1` for that run only. The URL list is
`tools/web/perf-remote-image-urls.json`. Unset the flag before any regression flow; the runner
refuses it outside a perf flow. The report script clears app data when the flag is set so a prior
localhost image is not still on disk.
`perf-browse-chip-switch` signs in as that same perf account. `flow_is_perf` names only
`perf-chip-switch` and `perf-scroll`, so a focused `perf-browse-chip-switch` run does not
set `PODVERSE_E2E_PERF_VOLUME` by itself.

### API + test-assets areas

`:2111` must be listening (`npm run mobile:e2e:test-assets`).

`membership-gate` logs in as the seeded **Trial** `e2e-user`, taps Podcast Index directory
**Add** (`unparsedfixture`), asserts the real
`membership.feature_not_available_for_account_type` **403** gate path, and also covers the
anonymous full-player scissors gate for Make Clip.

`video-transition` uses **Play E2E video** on More → E2E → Playback
(`testID=e2e-play-video-item`). That Playback row is hidden unless
`EXPO_PUBLIC_MOBILE_E2E=1`. Maestro asserts RN placeholder `testID`s and screenshots; it
cannot confirm live video frames.
After changing `PodverseVideoSurfaceView`, play the video item on an iOS simulator,
Android emulator, and a physical device and confirm live frames (not static artwork) with
no reload or playhead jump on expand and collapse.

`add-by-rss-credentials` adds the test-assets `/basic-auth/` feed with a username and password,
signs out (which clears device-held credentials but keeps the feed), re-enters them from the
**Needs username and password** section, then plays. The E2E API resolves parses to its fixture
channel without fetching the feed, so the Basic challenge itself is checked by hand; see
[TOOLS-TEST-ASSETS.md § Credential fixtures](/tools/test-assets/TOOLS-TEST-ASSETS.md#credential-fixtures).

`add-by-rss-device-credentials` adds a protected feed while signed out, checks that a redirect
to another host does not receive the username and password, and checks that they are still on
the phone after signing in and signing out again.

`add-by-rss-directory-match-signed-in` signs in as the seeded account and adds the
directory-match fixture. The podcast page opens instead of an Add by RSS feed.

`hls-playback` uses **Play E2E HLS** on the same page (`testID=e2e-play-hls-item`). It plays
the seeded VOD HLS playlist `e2e-hls-vod.m3u8` from `tools/test-assets/assets/e2e/hls/`. If those
files are missing, regenerate E2E media (same command as the video fixture) and reseed.

`playback-cross-device` uses a host script as a second device on the seeded account and needs
the default sequential slots.

```text
add-by-rss
add-by-rss-anonymous
add-by-rss-anonymous-artist
add-by-rss-anonymous-podroll
add-by-rss-anonymous-sections
add-by-rss-artist
add-by-rss-credentials
add-by-rss-device-credentials
add-by-rss-directory-match-anonymous
add-by-rss-directory-match-signed-in
add-by-rss-episode-sections
add-by-rss-livestream
add-by-rss-sign-in
add-by-rss-track
auto-queue-advance
banner-notification
engine-audio-spike
hls-playback
library-downloads
livestream-player-controls
make-clip
membership-gate
play-mini-player
playback-cross-device
playback-offline-reconciliation
playback-resume-on-relaunch
player-screen
show-notes
signup-add-by-rss-limit
tab-switch-playback
v4-download-carryover
video-transition
```

### Clean local state between flows

`launchApp: clearState` resets the session, but signed-out subscriptions are retained by
the product. Use `--reset-data` when a flow requires an empty local SQLite database. The
runner resets app data before each selected flow and retry; relaunches inside the flow
still test persistence.

On iOS the runner copies the installed E2E app, uninstalls it, and reinstalls that copy.
Android uses `pm clear`. Neither path rebuilds the native app. The app must already be
installed in the selected E2E slot.

**Mobile Maestro**:

```bash
npm run mobile:e2e:test -- --reset-data --platform ios subscriptions-anonymous
```

### Skipping the reseed

`--skip-seed` reuses the database from the previous run and skips the API stop/start
around it. Use it when re-running the same flow against a code fix and the data state is
already correct:

```bash
npm run mobile:e2e:test -- --skip-seed --platform ios subscriptions-anonymous
```

Do not use it for the first run of a flow, after switching platforms, or for a flow whose
expectations depend on fresh fixtures.

Maestro waits use `apps/mobile/e2e/shared/timeouts.env` (`TIMEOUT_FASTEST` …
`TIMEOUT_SLOWEST`). Prefer the fastest tier that can work; see **mobile-maestro-timeouts**.

## Tablet screenshots (opt-in)

Verifies multi-column Home and podcast split detail on tablet viewports. **Not** part of
`mobile:e2e:test:all`. Use dedicated E2E tablet devices:

| Slot           | Device                      |
| -------------- | --------------------------- |
| iOS tablet     | `iPad Pro 13-inch (M4) E2E` |
| Android tablet | `Pixel_Tablet_API_33_e2e`   |

Leave-running stack is the same as [sections 4–5](#4-leave-running-services) (Metro E2E,
API, test-assets, health). Then install tablet slots and run the flow.

**Mobile E2E iOS** / **Mobile E2E Android** (exit when done):

```bash
npm run mobile:e2e:ios:tablet
npm run mobile:e2e:android:tablet
```

**Mobile Maestro** (exit when done):

```bash
npm run mobile:e2e:test -- tablet
```

Then open:

```bash
open .artifacts/mobile-e2e-reports/latest/failures.json
open .artifacts/mobile-e2e-reports/latest/ios-tablet/index.html
open .artifacts/mobile-e2e-reports/latest/android-tablet/index.html
```

## If something fails

| Message / symptom                                                                          | Fix                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Metro not listening on 8081                                                                | Local: **Mobile Metro** `npm run mobile:dev`. Maestro: **Mobile E2E Metro** `npm run mobile:dev:e2e` (stop the other first)                                                                                                                                    |
| App not installed on E2E iOS                                                               | **Mobile E2E iOS**: `npm run mobile:e2e:ios`                                                                                                                                                                                                                   |
| App not installed on E2E Android                                                           | **Mobile E2E Android**: `npm run mobile:e2e:android`                                                                                                                                                                                                           |
| App not installed on E2E iOS / Android tablet                                              | **Mobile E2E iOS** / **Mobile E2E Android**: `npm run mobile:e2e:ios:tablet` / `npm run mobile:e2e:android:tablet`                                                                                                                                             |
| `full-player-title` missing on tablet flow                                                 | Flow sets landscape; ensure tablet device is wide enough (`iPad Pro 13-inch (M4) E2E` / `Pixel_Tablet_API_33_e2e`). Re-run `ensure-devices.sh e2e-tablet`                                                                                                      |
| API-backed flow cannot reach API (`:4230`)                                                 | **Mobile E2E API**: `npm run mobile:e2e:api:bg`; then in **Mobile** `npm run mobile:e2e:api:health`                                                                                                                                                            |
| Runner exits **78**: “Mobile E2E API … is stale (no fixtures)” / missing / unmanaged       | Environment block (not a flow failure). API was started before fixture code, is down, or is unmanaged. **Mobile E2E API**: stop and `npm run mobile:e2e:api:bg` (rebuilds; health must show `fixturesEnabled: true`). Run `npm run mobile:e2e:preflight` first |
| Runner exits: playback flows need tools/test-assets on :2111                               | **Mobile E2E test-assets**: `npm run mobile:e2e:test-assets`; health: `npm run mobile:e2e:test-assets:health`                                                                                                                                                  |
| Empty search / no `search-result-row-0` / no `rss-feed-row-first`                          | Same stale-API issue, or seed missing — runner auto-seeds; restart API if fixtures flag is false                                                                                                                                                               |
| Add-by-RSS Play never shows `E2E Add-by-RSS Episode` in `playback-now-playing-title-e2e`   | Restart **Mobile E2E test-assets** (`npm run mobile:e2e:test-assets` — binds `0.0.0.0` so IPv4/`10.0.2.2` works). Reload app after JS rewrite changes.                                                                                                         |
| Network Error / “Could not sign in” / `tab-home` not visible in API-backed or `:all` runs  | Metro is UI-only (`mobile:dev` in **Mobile Metro**). Stop it; **Mobile E2E Metro**: `npm run mobile:dev:e2e`; reload/reinstall the E2E app so it targets `:4230`                                                                                               |
| Runner exits: “Metro on :8081 is UI-only”                                                  | Same as above — API-backed / full-suite flows require **Mobile E2E Metro** (`mobile:dev:e2e`)                                                                                                                                                                  |
| API start says port 4230 already in use                                                    | Free the port or stop managed process: `npm run mobile:e2e:api:stop`                                                                                                                                                                                           |
| Stuck on Expo “Development Build” launcher                                                 | Flows should run `shared/launch-and-connect.yaml` (retries Dev Client connect)                                                                                                                                                                                 |
| Assertion fails; screenshot shows “developer menu” / Continue                              | The installed binary predates the dev-client launch settings (see below). Rebuild it: `npm run mobile:prebuild`, then **Mobile E2E iOS** / **Mobile E2E Android**                                                                                              |
| `App crashed or stopped` / fail on “Development servers” mid-suite; SpringBoard screenshot | Dev Client relaunch flake after `clearState` (not a feature bug). `launch-and-connect` retries connect; optionally set `MOBILE_E2E_FLOW_RETRIES` to retry only failed flows after the suite. Focused check: `npm run mobile:e2e:test -- podcast-episode`       |
| Repeated flow starts with prior subscriptions or local rows                                | `clearState` preserves product data by design. Run the affected flow with `--reset-data` from **Mobile Maestro**                                                                                                                                               |
| Runner exits **78**: “BLOCKED by the test environment”                                     | The environment, not the flow, broke (see [Blocked runs](#blocked-runs-exit-78) below). Read the printed reason, then `bash scripts/mobile/ensure-devices.sh recover-e2e-android` or `recover-e2e-ios`                                                         |
| Runner exits **78**: “a service in the adb scan range (5555-5683) will hang Maestro”       | A non-ADB listener is using reserved host ports. Move that listener outside the range; local Artemis uses host `:5684` and container `:5672`                                                                                                                   |
| Maestro produces no output on iOS; simulator looks fine                                    | Driver acquisition hang — the runner reports `blocked: startup`. `bash scripts/mobile/ensure-devices.sh recover-e2e-ios` kills stale `maestro-driver-ios` processes and reboots the simulator                                                                  |
| Android screenshot shows “System UI isn’t responding” / “Podverse Next keeps stopping”     | System dialog above the app; every tap goes to it. Do **not** tap Close app / Wait — reboot the emulator with `recover-e2e-android` and reduce host load                                                                                                       |
| Android launcher still asks for a URL every flow                                           | `adb reverse tcp:8081 tcp:8081` did not take. Re-run `bash scripts/mobile/ensure-devices.sh e2e-android`; check `adb reverse --list`                                                                                                                           |
| Maestro missing                                                                            | Install via repo flake (`maestro`) or [Maestro docs](https://docs.maestro.dev/getting-started/installing-maestro)                                                                                                                                              |
| `play-mini-player` Android: Maestro `full-player-close` tap does not dismiss               | Expected for now — the flow uses `pressKey: Back` on Android (same `onClose` / `BackHandler` path). **Manually tap Close once** on an Android AVD/device before release to confirm real input dismisses the full player.                                       |

### Blocked runs (exit 78)

Exit **1** is a flow failure (assertion or Maestro error). Exit **78** is the environment.
A run can fail because the environment stopped working rather than because a flow is
wrong. Waiting on one of these looks like waiting on a slow test. The runner detects them
instead of waiting them out, and exits **78** — distinct from exit 1, because no flow in
that run passed or failed on its merits. Missing, stale (no fixtures), or unmanaged mobile
E2E API checks also exit **78**. Run `npm run mobile:e2e:preflight` first so a sweep stops
before those hours of false failures.
Evidence lands in `.artifacts/mobile-e2e-reports/<run>/`: per-invocation Maestro output
under `logs/<seq>-<label>.log`, and device state under
`diagnostics/<timestamp>-<label>/`. The runner recovers the disposable E2E device once
per platform, re-runs only the flows that never got a result, and exits 78 with operator
instructions if it is blocked again.

**Before any Maestro run**, two guards fail fast rather than hanging:

- **adb scan range conflict.** Maestro's device discovery opens an adb connection to every
  localhost port in **5555–5683** and waits forever for a reply. An unrelated service
  listening in that range hangs Maestro at startup with a healthy device. The runner
  probes for this and refuses to start. It affects iOS and Android identically —
  `--platform` is not a workaround. Move the listener outside the range; local Artemis
  uses host `:5684` and container `:5672`.
- **Device canary.** Each selected device gets a bounded `maestro hierarchy` probe
  (~20 s when healthy) before the database is reseeded, so a wedged device is reported in
  seconds instead of after minutes of setup.

During a run, the watchdog ends the invocation when:

| Reason    | Meaning                                                                                                                                                 | Recovery                                                           |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `startup` | Maestro never reached the device (no slot artifacts). On iOS, usually a failed `maestro-driver-ios` acquisition — the log stops after the system banner | `bash scripts/mobile/ensure-devices.sh recover-e2e-ios`            |
| `device`  | ANR/crash dialog focused, emulator not answering `adb`, or an unresponsive simulator                                                                    | `recover-e2e-android` / `recover-e2e-ios`                          |
| `stalled` | No log growth and no new slot artifacts while the device looks healthy                                                                                  | Read the log tail first — this is often a host fault, not a device |
| `timeout` | `MOBILE_E2E_RUN_TIMEOUT_SECONDS` exceeded (opt-in)                                                                                                      | —                                                                  |

If every probe says the device is healthy and Maestro still produces nothing, the fault is
on the host. `kill -QUIT <maestro-jvm-pid>` dumps its threads into the log; a stack in
`dadb.AdbReader.readMessage` or `dadb.Dadb$Companion.list` is device discovery hanging on
a host socket — the adb-scan-range conflict above.

**Disk after a sweep.** The runner deletes each run's `$TMPDIR/maestro_xctestrunner_xcodebuild_output*`
and the simulator's `tmp/Attachments`, and keeps `device-simulator.log` only for failed
flows. Old report trees under `.artifacts/mobile-e2e-reports/` stay until you remove them.
When free disk is low before the next sweep, delete unused report directories there (keep
`latest` if you still need it) and confirm Docker still starts.

Knobs (defaults are the supported configuration):

| Variable                                   | Default | Meaning                                             |
| ------------------------------------------ | ------- | --------------------------------------------------- |
| `MOBILE_E2E_STALL_TIMEOUT_SECONDS`         | `300`   | No log growth and no new slot artifacts ⇒ blocked   |
| `MOBILE_E2E_STARTUP_TIMEOUT_SECONDS`       | `180`   | Maestro never reached the device ⇒ blocked          |
| `MOBILE_E2E_RUN_TIMEOUT_SECONDS`           | `0`     | Hard per-invocation ceiling; `0` = stall check only |
| `MOBILE_E2E_WATCHDOG_INTERVAL_SECONDS`     | `15`    | Device-health poll interval                         |
| `MOBILE_E2E_IOS_DRIVER_GRACE_SECONDS`      | `90`    | Grace before a missing `maestro-driver-ios` counts  |
| `MOBILE_E2E_ANDROID_RECOVERIES`            | `1`     | Emulator reboots allowed before giving up           |
| `MOBILE_E2E_IOS_RECOVERIES`                | `1`     | Simulator reboots allowed before giving up          |
| `MOBILE_E2E_ANDROID_WATCHDOG`              | `1`     | `0` disables Android health polling                 |
| `MOBILE_E2E_IOS_WATCHDOG`                  | `1`     | `0` disables iOS health polling                     |
| `MOBILE_E2E_DEVICE_CANARY`                 | `1`     | `0` skips the pre-run device probe                  |
| `MOBILE_E2E_DEVICE_CANARY_TIMEOUT_SECONDS` | `120`   | Canary patience before declaring the device blocked |

### Dev-client developer menu

The dev client is built with `showMenuAtLaunch: false`, `skipOnboarding: true`, and
`toolsButton: false` (`expo-dev-client` plugin in `app.config.ts`). Expo keeps those
preferences in UserDefaults / SharedPreferences, which `launchApp` with `clearState: true`
wipes, so they must be build-time defaults (Info.plist and manifest meta-data) rather than a
runtime setting — Android has no JS module to change them at all. Without them the menu
sheet and its **Continue** card slide over the app on every E2E launch, cover `testID`s, and
can invalidate the accessibility tree mid-query, and the floating tools button parks over
the trailing header control (Home overflow, player actions) and opens the menu instead. The
menu still opens on demand (shake, Cmd+D / Cmd+M, three-finger long press). A binary built
before these settings needs `npm run mobile:prebuild` and a reinstall.

Top-level flows use `shared/launch-and-connect.yaml`, which wraps `launchApp` +
`shared/connect-dev-client.yaml` in a Maestro `retry` (mid-suite iOS relaunches can blank
out before “Development servers”). That shared connect flow taps the Metro URL (or types
it), then waits for `home-screen`. New flows must
`runFlow: shared/launch-and-connect.yaml` — do not assert app UI before it finishes.

The runner executes each flow once per platform by default. Set `MOBILE_E2E_FLOW_RETRIES`
to a positive number to opt into end-of-suite retries of only failed flow YAMLs. Reports
prefer the latest pass for a flow title when both a failed and a retry `commands-*.json`
exist.

Read the **failed slot** HTML (error banner + ❌ screenshot) before changing app code.

More context (device names, flow naming): [README.md](./README.md). Environment and seed
contract: [TEST-ENV.md](./TEST-ENV.md).

## Cloud BrowserStack runs

Use this checklist for a BrowserStack device-cloud spike or CI run; full details live in the
org-shared device-cloud plan/docs, [NIGHTLY-E2E.md](/docs/testing/NIGHTLY-E2E.md), and
`.agents/skills/mobile-cloud-device/SKILL.md`.

- **Local default vs cloud opt-in:** day-to-day development and coding agents run on local
  simulators/emulators above; no BrowserStack call is needed. Local BrowserStack is an explicit
  opt-in against a local ephemeral test stack via `scripts/ci/device-cloud.mjs` (manifest
  `scripts/ci/device-cloud-manifest.json`) with credentials loaded through the OpenBao wrapper.
  CI cloud mobile runs use the same adapter from `nightly-e2e.yml` and
  `scripts/ci/run-nightly-mobile-cloud.sh`; the weekly
  `.github/workflows/mobile-internal-build.yml` workflow maintains fingerprint-gated internal
  dev-client binaries while beta/production store builds stay manual-only.

- **Internal iOS build prerequisites:** EAS `.next` `internal` needs existing distribution
  certificate + internal/ad-hoc provisioning profiles for `PodverseNext` and `ImageNotification`
  **and at least one registered Apple device**. If EAS reports no registered devices, register
  one real device via `eas device:create` (Website flow), install its downloaded profile on that
  phone, and finish. Do not install the EAS build or scan its QR on that phone; BrowserStack
  re-signs the uploaded `.ipa` for its own devices, so no BrowserStack UDID is needed. Reuse the
  distribution certificate/profiles; answer encryption **yes**, `expo-updates` **no**, Apple
  login **yes**; expect a failed credential attempt to still increment the remote build number.
- **Internal ATS and cloud WebSockets:** `EAS_BUILD_PROFILE=internal` adds
  `NSExceptionDomains` for `bs-local.com` in `app.config.ts`; beta/production keep
  `NSAllowsLocalNetworking` only. Without it, iOS rejects `http://bs-local.com:8081` (Metro)
  and `:4230` (API) with `NSURLErrorDomain -1022`. Even with that HTTP exception, ATS still
  blocks the debug dev client's cleartext `ws://bs-local.com:8081` HMR (`/hot`) and network
  inspector (`/inspector/network`) WebSockets; lazy route chunk registration then triggers
  repeated `DevSettings.reload` full-bundle loads. Start Metro with `EXPO_NO_METRO_LAZY=1` so
  the initial bundle includes all routes and no lazy chunk is registered.
- **Cloud Maestro timeouts:** set `TIMEOUT_SLOWEST` to at least `120000` in the build
  `setEnvVariables` for cloud runs. The cold iOS dev bundle is ~26 MB and takes tens of seconds
  through BrowserStack Local; the 20s local default can fail during `Downloading X%...`.
- **Start the full host stack even for `hello-world`:** `npm run mobile:e2e:api:bg`,
  `npm run mobile:e2e:test-assets:bg`, then Metro with `EXPO_NO_METRO_LAZY=1` and
  `EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS`/`..._ANDROID` set to
  `http://bs-local.com:4230/api/v2`. A missing API logs a console error whose dev LogBox toast
  covers the tab bar and can swallow the first tab tap.
- **One tunnel:** `BrowserStackLocal --local-identifier podverse-spike` through OpenBao-loaded
  credentials (`bao login -no-print`, never print/paste tokens). Tear down tunnel, Metro, API,
  and test-assets after the run.
- **iOS Dev Client flow:** a fresh install shows Expo Dev Launcher onboarding (`Finding Dev
Servers` → `Next` → optional `Allow` → `Done`) handled by
  `shared/connect-dev-client-launcher.yaml`; if no tunnel URL is discovered, `Enter URL manually`
  expands the URL field centered at `50%,42%` on the 402×874 iPhone target, then wait for
  `Connect` enabled and tap it.
- **Artifacts:** use session JSON URLs (`commands_log` `/commandslogs`, `maestro_commands`
  `/commandlogs`, `device_log` `/devicelogs`, `maestro_log` `/maestrologs`); `network_log` 400
  `BROWSERSTACK_NETWORK_LOGS_NOT_CAPTURED` is expected without app network-log config; only
  request `crash_logs` when `crash_logs_count > 0`.
