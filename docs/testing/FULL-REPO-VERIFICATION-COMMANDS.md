# Full Local Infrastructure Test

Run these commands from the monorepo root, **in order**. Do not start at step 6
(mobile Maestro). Unit tests, static checks, and web / API E2E come first.

The mobile slice (steps 5–6) matches
[HOW-TO-RUN.md](/apps/mobile/e2e/HOW-TO-RUN.md) sections 2–6. Use that file when you
already finished the earlier tiers and only need the mobile runbook.

## 0. Optional cold dependency install

Use this before the reset below when validating dependency or lockfile changes, or when diagnosing
module-resolution problems. It removes and reinstalls root and standalone mobile dependencies using
their lockfiles, including dependencies for the web E2E seeder workspace. It also builds shared
packages; the reset below is still required for clean app output and caches.

**Root**

```bash
npm run deps:init:ci
```

## 1. Reset and prepare generated state

Stop any running dev, build, or E2E processes first. This removes generated build output, TypeScript
build info, Next.js output, and local build caches without touching `node_modules` or test databases.
Shared packages are rebuilt afterward because their workspace exports resolve to `dist/`.

**Root**

```bash
npm run clean:all
npm run clean:cache
npm run build:packages
```

## 2. Unit tests

**Root**

```bash
npm run test:unit
```

**Mobile**

```bash
npm --prefix apps/mobile run test
npm run type-check:mobile
```

## 3. Static checks and builds

**Root**

```bash
npm run lint
npm run type-check
npm run openapi:check
npm run i18n:validate
npm run build
```

## 4. Web, management-web, and API E2E

**Root**

```bash
make test_deps
make e2e_test_report
```

`e2e_test_report` runs API integration tests plus all web and management-web E2E variants, then
writes the HTML reports. It does not open a browser by default; add `E2E_OPEN_REPORT=1` to open
the report hub on macOS or Linux, or set `E2E_STEP_SCREENSHOTS=false` to skip per-step
screenshots for a faster run.

## 5. Mobile native dependency sync

Regenerate the native trees and CocoaPods after the dependency install and before installing an E2E
binary. `mobile:e2e:ios` and `mobile:e2e:android` assume the generated native projects already match
the installed Expo and React Native packages.

**Mobile**

```bash
npm run mobile:reset
```

## 6. Mobile E2E

Only after steps 1–5. Prepare the test dependencies once:

**Mobile**

```bash
make mobile_e2e_deps
```

Run the required leave-running services in their named tabs:

**Mobile E2E Metro**

```bash
npm run mobile:dev:e2e
```

**Mobile E2E API**

```bash
npm run mobile:e2e:api:bg
```

**Mobile E2E test-assets**

```bash
npm run mobile:e2e:test-assets:bg
```

The runner seeds API-backed fixtures and manages the E2E API restart around reseeding. Test-assets
are required by the full suite because it includes real-media playback flows. Confirm both services
before continuing:

**Mobile**

```bash
npm run mobile:e2e:api:health
npm run mobile:e2e:test-assets:health
```

MQ is not a mobile E2E prerequisite. Local Artemis is mapped to host port `5684` because Maestro's
host-side device discovery reserves localhost ports `5555–5683` for Android emulator ADB endpoints;
its container port remains `5672`. The runner exits **78** with diagnostics if it detects another
conflict. See
[mobile E2E blocked-run handling](/apps/mobile/e2e/HOW-TO-RUN.md#blocked-runs-exit-78) for details.

Install the E2E binaries:

**Mobile E2E iOS**

```bash
npm run mobile:e2e:ios
```

**Mobile E2E Android**

```bash
npm run mobile:e2e:android
```

Run the phone suite one platform at a time in **Mobile Maestro**, reviewing each report before the
next run replaces `latest`:

```bash
npm run mobile:e2e:test:all -- --platform ios
npm run mobile:e2e:test:all -- --platform android
```

Run a focused flow on one platform while debugging:

```bash
npm run mobile:e2e:test -- --platform ios subscriptions-anonymous
npm run mobile:e2e:test -- --platform android add-by-rss
```

Every flow-specific selector is listed below and in
[HOW-TO-RUN.md § Complete area list](/apps/mobile/e2e/HOW-TO-RUN.md#complete-area-list)
(stack groups: [One flow at a time](/apps/mobile/e2e/HOW-TO-RUN.md#one-flow-at-a-time)).
These commands run the selected phone flow on both phone platforms:

```bash
npm run mobile:e2e:test -- about
npm run mobile:e2e:test -- add-by-rss
npm run mobile:e2e:test -- add-by-rss-anonymous
npm run mobile:e2e:test -- add-by-rss-anonymous-artist
npm run mobile:e2e:test -- add-by-rss-anonymous-podroll
npm run mobile:e2e:test -- add-by-rss-anonymous-sections
npm run mobile:e2e:test -- add-by-rss-artist
npm run mobile:e2e:test -- add-by-rss-credentials
npm run mobile:e2e:test -- add-by-rss-device-credentials
npm run mobile:e2e:test -- add-by-rss-directory-match-anonymous
npm run mobile:e2e:test -- add-by-rss-directory-match-signed-in
npm run mobile:e2e:test -- add-by-rss-episode-sections
npm run mobile:e2e:test -- add-by-rss-livestream
npm run mobile:e2e:test -- add-by-rss-remote-items
npm run mobile:e2e:test -- add-by-rss-sign-in
npm run mobile:e2e:test -- add-by-rss-track
npm run mobile:e2e:test -- album
npm run mobile:e2e:test -- alternate-enclosure
npm run mobile:e2e:test -- download-format
npm run mobile:e2e:test -- api-health
npm run mobile:e2e:test -- archived-clip
npm run mobile:e2e:test -- artist
npm run mobile:e2e:test -- artist-unsubscribe
npm run mobile:e2e:test -- auth-change-password
npm run mobile:e2e:test -- auth-login
npm run mobile:e2e:test -- auth-logout
npm run mobile:e2e:test -- auth-sessions
npm run mobile:e2e:test -- authenticator-settings
npm run mobile:e2e:test -- auto-queue-advance
npm run mobile:e2e:test -- banner-notification
npm run mobile:e2e:test -- boost-entry
npm run mobile:e2e:test -- boost-messages
npm run mobile:e2e:test -- boost-send
npm run mobile:e2e:test -- browse
npm run mobile:e2e:test -- custom-api
npm run mobile:e2e:test -- deep-link
npm run mobile:e2e:test -- detail-sort-prefs
npm run mobile:e2e:test -- engine-audio-spike
npm run mobile:e2e:test -- error-log
npm run mobile:e2e:test -- hello-world
npm run mobile:e2e:test -- history-screen
npm run mobile:e2e:test -- hls-playback
npm run mobile:e2e:test -- home
npm run mobile:e2e:test -- identity-remap
npm run mobile:e2e:test -- library-downloads
npm run mobile:e2e:test -- library-playlists
npm run mobile:e2e:test -- livestream-player-controls
npm run mobile:e2e:test -- locale-switch-home-smoke
npm run mobile:e2e:test -- make-clip
npm run mobile:e2e:test -- membership-checkout
npm run mobile:e2e:test -- membership-gate
npm run mobile:e2e:test -- notifications-inbox
npm run mobile:e2e:test -- offline-mode
npm run mobile:e2e:test -- opml
npm run mobile:e2e:test -- opml-signed-out
npm run mobile:e2e:test -- perf-browse-chip-switch
npm run mobile:e2e:test -- perf-chip-switch
npm run mobile:e2e:test -- perf-scroll
npm run mobile:e2e:test -- play-mini-player
npm run mobile:e2e:test -- playback-cross-device
npm run mobile:e2e:test -- playback-ended-livestream-restore
npm run mobile:e2e:test -- playback-multi-device-handoff
npm run mobile:e2e:test -- playback-offline-reconciliation
npm run mobile:e2e:test -- playback-resume-on-relaunch
npm run mobile:e2e:test -- player-screen
npm run mobile:e2e:test -- playlist-detail-tags
npm run mobile:e2e:test -- podcast-episode
npm run mobile:e2e:test -- push
npm run mobile:e2e:test -- queue-add
npm run mobile:e2e:test -- queue-screen
npm run mobile:e2e:test -- recommendations
npm run mobile:e2e:test -- remote-item-stubs
npm run mobile:e2e:test -- removed-content
npm run mobile:e2e:test -- removed-content-log
npm run mobile:e2e:test -- search
npm run mobile:e2e:test -- search-unparsed
npm run mobile:e2e:test -- settings-developer
npm run mobile:e2e:test -- settings-downloads
npm run mobile:e2e:test -- settings-select
npm run mobile:e2e:test -- show-notes
npm run mobile:e2e:test -- signup-add-by-rss-limit
npm run mobile:e2e:test -- subscriptions-anonymous
npm run mobile:e2e:test -- tab-root-header
npm run mobile:e2e:test -- tab-switch-playback
npm run mobile:e2e:test -- taste-profile
npm run mobile:e2e:test -- taste-profile-consent
npm run mobile:e2e:test -- terms-account-access
npm run mobile:e2e:test -- terms-taste-profile-consent
npm run mobile:e2e:test -- track
npm run mobile:e2e:test -- v4-carryover-anonymous
npm run mobile:e2e:test -- v4-download-carryover
npm run mobile:e2e:test -- v4v
npm run mobile:e2e:test -- v4v-nwc-connect
npm run mobile:e2e:test -- v4v-player-setup
npm run mobile:e2e:test -- v4v-providers
npm run mobile:e2e:test -- video-transition
```

Run any listed phone flow on only one platform by adding `--platform ios` or `--platform android`
before the selector:

```bash
npm run mobile:e2e:test -- --platform ios <flow>
npm run mobile:e2e:test -- --platform android <flow>
```

Run multiple listed flows together with a comma-delimited selector:

```bash
npm run mobile:e2e:test -- home,search
```

The opt-in tablet flow is separate from `all` and cannot be mixed with phone flows:

```bash
npm run mobile:e2e:test -- tablet
npm run mobile:e2e:test -- --platform ios tablet
npm run mobile:e2e:test -- --platform android tablet
```

Use `--reset-data` for a flow that requires empty local SQLite state, or `--skip-seed` when
re-running against already-correct fixtures. Tablet coverage is opt-in with the `tablet` selector.
See [HOW-TO-RUN.md](/apps/mobile/e2e/HOW-TO-RUN.md) for flow discovery, retries, reports, and
watchdog settings.
