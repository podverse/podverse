## Dev boot stays quiet about Google auth, Next middleware, and the web sidecar

- Surfaces: api, management-api, web, management-web
- Change: Google Play and Firebase load a service-account JWT instead of a key file path, so startup no longer prints the Google Auth `keyFilename` deprecation. Firebase startup status ("enabled", "initialized") is logged with `console.info`; disabled and failures stay warnings and errors. Web and management-web request interception moved from `middleware.ts` to `proxy.ts` (same matchers and redirects). Management API logs a successful database connection at info, matching the main API. `dev:all:watch` and the other web dev scripts select `@podverse/web` and `@podverse/management-web` by package name, so stopping them no longer reports `Missing script: "dev"` for the sidecars.
- Who notices: anyone running the local dev stack; management-api logs show database connect lines at info
- Operator steps: restart `npm run dev:all:watch`

## Directory filter ranking rules match Meilisearch 1.58

- Surfaces: workers, api
- Change: Custom ranking rules are sent as `popularity:desc`. `desc(popularity)` made Meilisearch 1.58.0 reject index settings with HTTP 400, and every channel, episode, and person in that flush was logged as an error and left out of the index. A failed flush now logs once, with the note count.
- Who notices: operators seeding a local catalog with Meilisearch on, and browse text search on any deployment using that engine
- Operator steps: rebuild packages, then run the catalog seed again so the indexes receive the rows the rejected settings update dropped

## Android release builds refuse plain HTTP to the API

- Surfaces: mobile (Android build config)
- Change: Android builds no longer set the blanket `usesCleartextTraffic` flag. A network security config allows plain HTTP in general, so podcasts and artwork served over HTTP keep playing and loading, and refuses plain HTTP to the API host named in `EXPO_PUBLIC_MOBILE_API_BASE_URL` (or `_ANDROID`) when that URL is HTTPS. Local and E2E builds, whose API URLs are HTTP, get no deny entry and behave as before.
- Who notices: nobody, unless a build points its HTTPS API host at plain HTTP
- Operator steps: rebuild Android after pulling (`npm run mobile:prebuild -- --clean`, then `npm run mobile:android`)

## Local free-software Android APK

- Surfaces: mobile (build tooling)
- Change: `npm run mobile:fdroid:build` builds the free-software APK (`com.podverse.fdroid`, UnifiedPush, no Play Billing) from the monorepo without EAS or any signing key, checks its id, version code, release manifest, and signature, and writes it with `build-info.json` (size, SHA-256, per-phase wall time) to `.artifacts/mobile-fdroid/`. `npm run mobile:fdroid:install` puts it on a device and refuses, with an explanation, a phone that already has the F-Droid build of the old app. The APK carries a local debug signature and is not distributed.
- Who notices: contributors testing the free-software build on their own devices
- Operator steps: copy `apps/mobile/fdroid/build.env.example` to `~/.config/podverse/mobile-fdroid.env` and fill the public build values; after a recipe run, `npm run mobile:prebuild -- --clean` before the next dev Android run

## Emulator without Play services for the free-software APK

- Surfaces: mobile (dev tooling)
- Change: `npm run mobile:fdroid:emulator` creates and boots `Pixel_6_Pro_API_33_foss`, an API 33 AOSP emulator with no Google Play services, and prints the install command for the free-software APK. It stops with the `sdkmanager` command when the AOSP system image is not installed. The slot is outside dev runs and Maestro.
- Who notices: contributors testing the free-software build
- Operator steps: once per machine, install the AOSP API 33 system image when the command asks for it

## Free-software APK drops Firebase from expo-notifications

- Surfaces: mobile (build tooling)
- Change: `npm run mobile:fdroid:build` patches `expo-notifications` for the free-software APK only. That APK no longer links `com.google.firebase:firebase-messaging` or declares the Firebase messaging service; device push tokens and topic subscriptions reject there. Local notification support (scheduling, channels, the permission request, tap routing) stays, and the recipe restores the installed package when it exits. The recipe also fails when the release manifest names a Firebase component, and `build-info.json` records the patch file. Play, iOS, dev, and E2E builds are unchanged and keep FCM.
- Who notices: contributors building the free-software APK; nobody using a shipped build
- Operator steps: when `expo-notifications` is upgraded, regenerate `apps/mobile/fdroid/patches/expo-notifications+<version>.patch` (steps in `apps/mobile/fdroid/README.md`); mobile unit tests fail until the file name matches the installed version

## Free-software Android build identity

- Surfaces: mobile (build config)
- Change: Setting `MOBILE_ANDROID_FLAVOR=foss` at prebuild builds the Android app as `com.podverse.fdroid`, the id F-Droid publishes for the old app, with a `versionCode` derived from the app version (5.6.0 → 5006000, above the old app's 105004). That build requires `EXPO_PUBLIC_MOBILE_PUSH_PROVIDER=unifiedpush` and `EXPO_PUBLIC_MOBILE_BILLING=unavailable`, never links Firebase or `expo-iap`, and never copies a Google services file. Unset keeps every Play and iOS build on `com.podverse.app.next` with EAS-managed version codes.
- Who notices: contributors building the free-software APK; nobody using a shipped build
- Operator steps: none

## Free-software Android dependency scan

- Surfaces: mobile (build tooling)
- Change: `npm run mobile:fdroid:build` fails when the release classpath or the APK dex contains Firebase, Play Services, Play Billing, Play Core, ML Kit, Crashlytics, or an ad SDK. The Android Auto media descriptor is not treated as a Play Services library. The scan records Play Install Referrer (from `expo-application`, via `expo-notifications`) and the number of prebuilt Expo `local-maven-repo` directories without failing. `apps/mobile/fdroid/DRIFT.md` is the memory for those two items and for what this binary gives up. `build-info.json` gains `dependencyScan`.
- Who notices: contributors building the free-software APK
- Operator steps: while Play Install Referrer or the prebuilt Expo binaries are listed under Open blockers in `apps/mobile/fdroid/DRIFT.md`, keep the APK on our own devices

## MCP server image on the staging publish train

- Surfaces: mcp, ops
- Change: `apps/mcp` is the MCP server (`@podverse/mcp`, AGPL-3.0). Publish (staging) builds
  `ghcr.io/podverse/podverse/mcp` with the same version tag and floating tag as the other app
  images. Publish (main) promotes that image with the rest. HTTP mode listens on `MCP_HTTP_PORT`
  and serves `GET /health` when `MCP_TRANSPORT=http`. Tool calls run only when `MCP_RELEASE`
  matches the API meta release, and the tools come from that API's live `docs.yaml`.
- Who notices: operators publishing images. Alpha still pulls the previous registry until its
  image pin changes to a tag this workflow has published.
- Operator steps: after the first staging publish, point the alpha MCP deployment at
  `ghcr.io/podverse/podverse/mcp:<staging tag>`.

## Local MCP in the dev stack

- Surfaces: mcp
- Change: `make local_env_prepare` seeds `~/.config/podverse/local-env-overrides/mcp.env`
  from `dev/env-overrides/local/mcp.env.example` and adds a blank `MCP_AUTH_TOKEN` to
  `local-secrets.env` when that key is missing. `make local_env_setup` writes `apps/mcp/.env`
  for HTTP on port 3010, points it at the local API from `api.env`, copies `MCP_RELEASE` from
  `API_RELEASE`, and stores one bearer token in the home secrets file so every worktree uses it.
  `npm run dev:all`,
  `npm run dev:all:watch`, and `npm run dev:main:all` start that process.
- Who notices: local development. Restart the Dev terminal after setup.
- Operator steps: from the repo root, `make local_env_prepare` then `make local_env_setup`.

## MCP cluster manifests and config exit 78

- Surfaces: mcp, k8s
- Change: `infra/k8s` now has a `podverse-mcp` Deployment, Service, and ConfigMap for `ghcr.io/podverse/podverse/mcp`. The container command is the image `CMD` (`node dist/index.js` in `/opt/apps/mcp`). Alpha overlay tag is `X.Y.Z-staging.N`. Sync wave is 1, with web. `create_mcp_secret.sh` writes Secret `podverse-mcp-opaque` (`MCP_AUTH_TOKEN`). A failed config check collects every invalid value and the process exits 78. Host dev stays on port 3010. `make local_test_mcp` publishes the local container on `127.0.0.1:3040`.
- Who notices: operators adding MCP to a GitOps checkout. The running alpha Deployment is unchanged until that checkout retargets its image.
- Operator steps: copy the example Application into the GitOps repo, run `create_mcp_secret.sh`, and set the image to `ghcr.io/podverse/podverse/mcp`
