## Web pages check the session once per request

- Surfaces: web
- Change: the server render asks the API for the signed-in account (`/auth/me`) at most once per
  request, shared by the root layout and the page, and no longer calls `/auth/check-session`
  first. My Profile and profile pages reuse that one answer instead of asking again.
- Who notices: signed-in listeners; pages that check the session (Browse, Subscribed, playlists,
  profiles, queues, history, notifications, My Profile) answer sooner. Nothing on screen changes.
- Operator steps: none

## Web full page loads start their account, queue, and category calls together

- Surfaces: web
- Change: the root layout requests the site config, the signed-in account, the queue summary, and
  the category list at the same time instead of one after another. The queue summary is still
  rendered on the server and still dropped while the terms screen is up.
- Who notices: signed-in listeners on a first load or reload; nothing on screen changes.
- Operator steps: none

## Authenticated API requests skip the account settings repair when nothing is missing

- Surfaces: api, workers, parser (every caller of `AccountService.get`)
- Change: loading an account checks the rows it already loaded, plus one parallel check of
  notification preference categories, before repairing missing settings rows. An account with
  every row in place now costs one account query instead of five sequential queries. A missing
  settings row, missing default notification types, or a missing preference category is still
  repaired on that read, exactly as before.
- Who notices: logged-in users on web and mobile; every authenticated call answers sooner,
  `/auth/me` most of all
- Operator steps: none

## `/auth/me` answers faster for accounts with many follows

- Surfaces: api
- Change: `GET /auth/me` loads the account's follows, notification settings, and other lists with
  one query per list instead of one join across all of them, and looks up the MetaBoost sender id
  at the same time. The response is unchanged. The old join returned one row per combination of
  list entries, so its cost grew with every follow.
- Who notices: logged-in web visitors (every server-rendered page checks the session through
  `/auth/me`) and mobile users when the app refreshes the account
- Operator steps: none

## Mobile Browse no longer waits on a token refresh for public lists

- Surfaces: mobile
- Change: Browse playlists, users, clips, livestreams, playlist tag search, and the category list
  are sent without a bearer, so they never wait for an access-token refresh. Podcasts, albums,
  artists, episodes, tracks, and people still wait, because the server hides the viewer's excluded
  channels in them. The category list no longer reloads when the access token refreshes.
- Who notices: signed-in listeners who open Browse after the app sat open or in the background for
  more than about 15 minutes
- Operator steps: none

## Web detail pages load their content without waiting on the session

- Surfaces: web
- Change: detail pages (episode, track, clip, chapter, official clip, livestream, playlist, profile,
  Podcast Index feed, person, takedown notice), embeds, and the merged-id redirect fetch their
  content straight away. They still send the visitor's token, so private playlists and clips
  answer the same, but they no longer wait for a sign-in check first.
- Who notices: signed-in listeners opening detail pages; they load as fast as signed out.
- Operator steps: none

## Podcast, album, and artist pages open as fast signed in as signed out

- Surfaces: web
- Change: the podcast, album, and artist pages no longer wait for a sign-in check before loading,
  and they request their soundbites, live items, episode or track list, podroll, and remote items
  at the same time instead of one after another.
- Who notices: everyone opening a podcast, album, or artist page; signed-in listeners most, whose
  podcast page took well over a second on alpha and should now take about the signed-out time.
- Operator steps: none

## Mobile podcast screen loads without waiting on a token refresh

- Surfaces: mobile
- Change: Opening a podcast sends the channel, podroll, remote items, official clips, clips, and
  live items without a bearer, so they never wait on an access-token refresh, and a refresh no
  longer loads the channel a second time. The channel request also starts alongside the local
  official-clips check instead of after it. Podcast settings reads the channel the same way. The
  episode list sync and every write still use the signed-in session.
- Who notices: signed-in listeners opening a podcast after the app sat open or in the background
  for more than about 15 minutes
- Operator steps: none

## Mobile album and artist screens load without waiting on a token refresh

- Surfaces: mobile
- Change: Album and artist screens send the channel, podroll, live items, and the artist's albums
  and tracks without a bearer, so they never wait on an access-token refresh. A refresh no longer
  reloads the album, artist, tracks, or podroll (the album Tracks tab no longer flashes its spinner
  when the token refreshes). The album's track list and live items now load in parallel. The
  season track list and every write still use the signed-in session.
- Who notices: signed-in listeners opening albums or artists after the app sat open or in the
  background for more than about 15 minutes
- Operator steps: none

## Mobile refreshes a due sign-in token as soon as the app resumes

- Surfaces: mobile
- Change: When a signed-in app comes back from the background with an access token that has
  expired or is about to, the refresh starts right away instead of on the first tap, so the first
  screen the listener opens usually has a fresh token ready. No extra refreshes: a token that is
  still valid sends nothing, and Offline Mode and signed-out sessions send nothing.
- Who notices: signed-in listeners returning to the app after more than about 15 minutes
- Operator steps: none

## Mobile episode and track screens load without waiting on a token refresh

- Surfaces: mobile
- Change: Episode and track screens fetch the item, its channel, chapters, official clips, clips,
  and transcript without a bearer, so they never wait on an access-token refresh. A refresh while
  an episode tab is loading no longer fetches that tab twice.
- Who notices: signed-in listeners opening an episode or track after the app sat open or in the
  background for more than about 15 minutes, most of all from Browse
- Operator steps: none

## Subscribed lists paint server rows immediately

- Surfaces: web
- Change: Subscribed Podcasts, Artists, and Albums include the server page in the first HTML.
  Stored Add by RSS feeds mix in when the browser read returns. The full subscription walk and
  the Add by RSS refresh finish in the background and the list re-sorts, with no spinner over
  rows already painted. The spinner stays only while an empty server page is still waiting on
  that read, so a library of only Add by RSS feeds does not flash empty. Episodes, Tracks, and
  Livestreams also keep their server rows on screen during that read. On Podcasts, a non-empty
  filter term narrows those painted rows immediately. The results count and the no-matches
  message stay blank, and the term does not add a spinner. When the full subscribed list is
  ready, Podcasts switches to the complete filtered result and shows the same count as before.
- Who notices: signed-in people opening Subscribed, especially when they also follow Add by RSS
  feeds or type in the Podcasts filter
- Operator steps: none

## Mobile podcast episodes show stored rows right away

- Surfaces: mobile
- Change: A podcast whose episodes are already on the device shows them immediately instead of a
  spinner while the episode sync runs. When the sync finishes the list updates in place (live
  items, if any, appear at the top then), and it is left alone when nothing changed. A sort change
  or pull-to-refresh during a slow sync no longer gets overwritten by the older load. First visits
  with nothing stored still show the spinner.
- Who notices: anyone reopening a podcast they have opened before or follow, most of all on a slow
  connection or right after the app resumes
- Operator steps: none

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
