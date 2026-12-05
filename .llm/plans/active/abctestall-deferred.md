# abctestall deferred

## Modal video and floating portal

- Command: `make e2e_test_web` on 2026-12-04, after the cookie-intent header fix.
  Focused rerun: `make e2e_test_web_report_spec SPEC=e2e/media-player-modal-video.spec.ts,e2e/media-player-seek-after-video.spec.ts,e2e/media-player-podcast-to-livestream-transition.spec.ts`
- Assertion: In the full suite, three modal-video tests still fail because
  `modal-video-target` is hidden. `e2e/media-player-seek-after-video.spec.ts` still fails.
  `e2e/media-player-podcast-to-livestream-transition.spec.ts` now fails inside the 15s audio
  ready wait (`readyState` stays 0). Timeouts were not raised.
- What I tried: No product edit this run. The earlier floating-portal work is still in the tree
  from a previous sweep. This suite did not isolate these three specs.
- Competing explanations: The modal target is in the DOM and styled hidden, so the open path
  never shows it. Or the video element is covered and Playwright treats it as hidden. The
  transition failure matches the wider "audio readyState stays 0" entry below.
- Operator decision: Rerun the three specs with the report target. If the modal target is in
  the DOM with a hidden class, the open path is the bug. If the transition is only the ready
  wait, treat it with the audio-ready entry.

## iOS Maestro blocked on unmanaged API :4230

- Command: `npm run mobile:e2e:test -- --platform ios <area>` on 2026-12-04 for every iOS area
  in HOW-TO-RUN whose name starts with a, b, c, or d (36 areas).
- Assertion: 34 API-backed areas exited 1 before Maestro with `cannot reseed while an
  unmanaged mobile E2E API is listening on :4230`. `alternate-enclosure` reached Maestro and
  failed `id: e2e-session-authenticated is visible` (37s) inside `shared/login-seeded-user.yaml`.
  `authenticator-settings` reached Maestro and failed `id: more-screen is visible` (45s) in
  `shared/login-seeded-user-ui.yaml`. The failure screenshot is still Home. The frame before
  it shows an "API request error" toast with status 404 over the tab bar. `tab-more` is in
  the hierarchy. No exit 78.
- What I tried: `make mobile_e2e_deps` recreated `podverse_app_test` and
  `podverse_management_test` (migrations only). Did not stop the listener. `:4230` is pid
  81262, cwd `/Users/mitcheldowney/.Trash/podverse_feature_v4_migration_followups/apps/api`.
  This checkout's `.artifacts/mobile-e2e-api/api.pid` is stale (46409, not running).
  `npm run mobile:e2e:api:bg` was not started: that script rebuilds the API and then refuses
  a foreign listener. `:8081` is this checkout's `npm run mobile:dev:e2e`. The E2E app was
  missing; the first `npm run mobile:e2e:ios` failed because
  `ImageNotification.appex` had a null bundle id (generated Info.plist had lost
  `CFBundleIdentifier`). Restored that gitignored plist from the plugin template and the
  second install succeeded. Did not rerun the two Maestro failures. A reseed cannot run
  until this checkout owns `:4230`.
- Competing explanations: none for the reseed refusal. For the two Maestro failures, the
  recreated database has no seeded user, so quick login never authenticates and the form
  login never reaches More. Or the 404 toast swallowed the More tap and the screen would
  still fail login on the empty database.
- Operator decision: Stop pid 81262 (the API whose cwd is under `.Trash`). In this checkout,
  **Mobile E2E API**: `npm run mobile:e2e:api:bg`, then `npm run mobile:e2e:api:health`
  (`fixturesEnabled: true`). Then rerun the a–d areas. `:8081` is already this tree's E2E
  Metro. `:2111` is a different problem, below.
- Update from the iOS e–o step: the same pid 81262 is still the listener. Health still
  returns `fixturesEnabled: true`. Fifteen API-backed areas exited 1 before Maestro with
  the same reseed line: engine-audio-spike, history-screen, hls-playback, home,
  identity-remap, library-downloads, library-playlists, livestream-player-controls,
  make-clip, membership-checkout, membership-gate, notifications-inbox, offline-mode, opml,
  opml-signed-out. `npm run mobile:e2e:api:bg` was not started. No exit 78.
- The three UI-only areas in that range reached Maestro and failed
  `id: more-screen is visible` (~45s) after `tapOn` `tab-more`: error-log, hello-world,
  locale-switch-home-smoke. The failure screenshot is still Home, and `tab-more` is in
  the hierarchy. On error-log the earlier frame shows an API request error toast for
  `GET http://localhost:4230/api/v2/config` status 404 with an HTML body, covering the
  tab bar. That route 404 is the trash API. Did not rerun these three. Did not edit the
  flows. Rerun them after this checkout owns `:4230`.
- Update from the iOS p step: pid 81262 is still the listener. Health still returns
  `fixturesEnabled: true`. Twelve API-backed areas exited 1 before Maestro with the same
  reseed line: perf-chip-switch, perf-scroll, play-mini-player, playback-cross-device,
  playback-ended-livestream-restore, playback-multi-device-handoff,
  playback-offline-reconciliation, playback-resume-on-relaunch, player-screen,
  playlist-detail-tags, podcast-episode, push. `npm run mobile:e2e:api:bg` was not started.
  No exit 78. The handoff dialog was not reached.
- `perf-browse-chip-switch` is not in the runner's API or perf lists, so it skipped reseed
  and reached Maestro. It failed `id: e2e-session-authenticated is visible` (36s) after
  `tapOn` `e2e-quick-login-perf` in `shared/login-perf-user.yaml`. Report
  `.artifacts/mobile-e2e-reports/20261204-034531`. Did not edit the flow. Competing
  explanations: the recreated database has no perf account and the trash API cannot log
  that user in. Or, after this checkout owns `:4230`, a solo rerun still will not reseed
  because the area is omitted from `flow_needs_e2e_api` and `flow_is_perf`, so quick login
  still depends on a perf-volume seed left by `perf-chip-switch` or `perf-scroll`.
- Update from the iOS q–z step: pid 81262 is still the listener. Health still returns
  `fixturesEnabled: true`. Twenty-one API-backed areas exited 1 before Maestro with the
  same reseed line: queue-add, queue-screen, removed-content, removed-content-log, search,
  search-unparsed, settings-developer, settings-downloads, show-notes,
  signup-add-by-rss-limit, subscriptions-anonymous, tab-switch-playback, taste-profile,
  taste-profile-consent, terms-account-access, terms-taste-profile-consent, track,
  v4-carryover-anonymous, v4-download-carryover, v4v, video-transition.
  `npm run mobile:e2e:api:bg` was not started. No exit 78. `video-transition` never reached
  the retired landscape Exit assertion.
- Five areas skipped reseed and reached Maestro. Did not edit the flows.
  `recommendations`, `settings-select`, and `v4v-providers` failed `id: more-screen is
  visible` (45s, 46s, 46s) after `tapOn` `tab-more`. Reports
  `.artifacts/mobile-e2e-reports/20261204-035247`, `20261204-035606`, and `20261204-040050`.
  The failure frame is still Home, with the tab bar clear and no toast. `tab-more` is in
  the hierarchy. `tab-root-header` passed `home-search` visible on Home, then `tapOn`
  `tab-browse` completed and `id: home-search is not visible` failed (17s of the 47s
  flow). Report `.artifacts/mobile-e2e-reports/20261204-035754`. The failure frame is
  still Home, tab bar clear. `remote-item-stubs` failed `id: e2e-session-authenticated
  is visible` (37s) after `tapOn` `e2e-quick-login` in `shared/login-seeded-user.yaml`.
  Report `.artifacts/mobile-e2e-reports/20261204-035401`.
- Competing explanations for the four tab taps: a toast from the trash API covered the
  tab during the tap and was gone by the failure frame, which is what the e–o More taps
  showed. Or the tab press is recorded and the selected tab stays Home even with the bar
  clear. The login failure is the unseeded database behind the trash API.
- Update from the unnamed phone flows: pid 81262 is still the listener. Health still
  returns `fixturesEnabled: true`. `debug-trace` and `person` are not in
  `flow_needs_e2e_api`, so both skipped reseed and reached Maestro. No exit 78. Did not
  edit the flows. `debug-trace` failed `id: more-screen is visible` (45s) after `tapOn`
  `tab-more`. Report `.artifacts/mobile-e2e-reports/20261204-040605`. The earlier frame
  shows an API request error toast (status 404) covering the tab bar. The failure frame
  is still Home, tab bar clear. `person` opened People from
  `podverse-next://person/e2ePersHost1`. `person-detail-screen` and
  `person-detail-subscribe` were visible. `person-detail-sort-button` was not (45s).
  Report `.artifacts/mobile-e2e-reports/20261204-040730`. The screen is the error state
  ("Something went wrong. Please try again later…", Try Again) under an API request error
  toast, status 404. The sort chip never rendered because the person payload 404'd.
  `tablet` is in `flow_needs_e2e_api` and exited 1 before Maestro with the same reseed
  line. The flow did not start. No exit 78.

## iOS handoff prompt never appears

- Command: `npm run mobile:e2e:test -- --platform ios playback-multi-device-handoff`
- Assertion: `id: playback-handoff-dialog is visible` within `TIMEOUT_SLOWEST` after relaunch.
  Home is up. The mini player still shows paused `E2E Podcast Resume P > 0`. No dialog.
- What I tried: The seed script completed (`e2ePodResume02`, play, position 57) before
  `launchApp`. Did not raise the wait. No product edit for this assertion.
- Competing explanations: Relaunch writes the local pause of episode A back to the server
  before reconcile, so there is no different-item conflict. Or reconcile runs and the leave
  grace or timestamp rule keeps the prompt closed for the whole wait.
- Operator decision: After the seed and before relaunch, confirm the server now-playing is
  `e2ePodResume02`. After relaunch, confirm whether that row is still B when the wait ends. If
  A overwrote B, stop the local pause from posting until reconcile finishes. If B is still
  now-playing, the prompt decision is what stayed closed.
- Update from the iOS p step: the same command exited 1 before Maestro
  (`cannot reseed while an unmanaged mobile E2E API is listening on :4230`). The dialog
  was not retested. No product edit.

## iOS signed-out notice text is not matched

- Command: `npm run mobile:e2e:test -- --platform ios auth-sessions`
- Assertion: `text: "(?s)You were signed out from another device\\..*"` on `forced-logout-modal`.
  The dialog is on Settings. The pixels say "You were signed out from another device." then the
  signed-out explanation. Maestro reports the pattern is not visible. Report `20261030-185306`
  reached the dialog; the text check failed on the next run.
- What I tried: Scrolling Signed-In Devices to the center so the tap does not open the mini
  player. The notice appears as soon as the script ends this device, so the flow no longer taps
  the row while that dialog is up. The original `\\..*` pattern and a `(?s)` dotall pattern both
  failed. Did not raise the wait. Those flow edits stay in `auth-sessions.yaml`.
- Competing explanations: The dialog body is one string, and iOS exposes it with line breaks that
  Maestro's matcher still does not treat as a match. Or the alert role hides the body text from
  the hierarchy even though the screenshot shows it.
- Operator decision: In the failure hierarchy, read the accessibility label of the dialog body. If
  the sentence is there, match that exact label. If it is missing, give the body its own test id
  and assert that.

## iOS tablet binary did not build

- Command: `npm run mobile:e2e:ios:tablet`, then
  `npm run mobile:e2e:test -- --platform ios tablet`
- Assertion: the tablet flow never started. `xcodebuild` exited 65 while installing on
  `iPad Pro 13-inch (M4) E2E`. Expo reported `[CP] Copy XCFrameworks` failed for
  `Pods/ExpoModulesJSI`, with a `swift-frontend` crash in the same log.
- What I tried: One install. Did not run the Maestro flow. Did not switch the build to Android.
- Competing explanations: The shared iOS build crashed while compiling for the iPad destination.
  Or the XCFramework copy script failed because that destination's products were incomplete.
- Operator decision: Rebuild the E2E app for `iPad Pro 13-inch (M4) E2E` after the
  `swift-frontend` crash is gone, then run `npm run mobile:e2e:test -- --platform ios tablet`.
- Update from the unnamed-flows step: `npm run mobile:e2e:ios:tablet` exited 0. The build
  reported 0 errors and installed on `iPad Pro 13-inch (M4) E2E`. The `swift-frontend`
  crash did not recur. `npm run mobile:e2e:test -- --platform ios tablet` then exited 1
  before Maestro (`cannot reseed while an unmanaged mobile E2E API is listening on
  :4230`). The flow did not start. No exit 78. Rerun the flow after this checkout owns
  `:4230`. `:2111` is also required for this flow.

## Web audio readyState stays 0

- Command: `make e2e_test_web` (second run, 2026-12-04). Narrow rerun:
  `make e2e_test_web_report_spec SPEC=e2e/media-player-podcast-resume.spec.ts`
- Assertion: `waitForAudioReadyAtLeast` in `apps/web/e2e/helpers/mediaPlayerAssertions.ts` polls
  `audio.readyState` for 15s and receives `0` (expected `>= 1`). Same shape on
  `e2e/media-player-addbyrss-resume.spec.ts`, `e2e/media-player-anonymous-restore.spec.ts`,
  `e2e/media-player-chapter-seek.spec.ts`, `e2e/media-player-clip-soundbite-end-pause.spec.ts`,
  `e2e/media-player-music-playback.spec.ts`, `e2e/media-player-space-shortcut.spec.ts`,
  `e2e/media-player-livestream-hls-start.spec.ts`, `e2e/media-player-alternate-enclosure.spec.ts`,
  `e2e/media-player-playback-error.spec.ts`, `e2e/embed-clip-soundbite-end.spec.ts`, and
  `e2e/embed-routes.spec.ts` (player time stays `--:--`, artwork img stays `hidden`).
  `e2e/media-player-hls-vod-start.spec.ts` waits 45s for a response and times out.
- What I tried: No edit. Did not raise the wait. The cookie-intent fix was already in place for
  this run, and these tests got past login.
- Competing explanations: The enclosure request never starts, so `readyState` stays `0`. Or
  Chromium blocks the fixture media response and the element never fires `loadedmetadata`.
- Operator decision: On one podcast-resume failure, check the network row for the enclosure and
  whether the audio element has a `src`. If the request is missing, the player never assigned
  it. If the request failed, the fixture host is the bug.

## Cross-device queue clear returns 403 on the music queue

- Command: `make e2e_test_web`. All 12 tests in `e2e/media-player-cross-device-remote.spec.ts`.
  Narrow rerun: `make e2e_test_web_report_spec SPEC=e2e/media-player-cross-device-remote.spec.ts`
- Assertion: `clearSeededPodcastQueueResources` throws
  `Failed to clear queue e2eMusicQueue01 item e2ePodResume01 (status=403): {"message":"Forbidden"}`.
  The helper lists queues, then DELETE each seeded item. Podcast queue id `e2ePodQueue01` is the
  lower id. The thrown error is the music queue, so earlier deletes in that loop returned
  200, 204, or 404.
- What I tried: Cookie-authenticated writes now send `X-Podverse-Request-Intent: same-origin`
  from the Playwright test fixture. A fixture-page spec
  (`e2e/add-by-rss-credentials-partial-row.spec.ts`) passed, and other specs that clear queues
  on the fixture page got past this helper. These 12 tests call it on a page from
  `browser.newContext()` inside `openSignedInDevice`. Both seeded queues belong to account 1.
  Did not treat 403 as success.
- Competing explanations: `browser.newContext()` pages still omit the intent header, and the
  music queue is simply the first id the list returns, so the first DELETE is the one we see.
  Or the header is present and `verifyQueueOwnership` rejects only `e2eMusicQueue01`.
- Operator decision: Log the status of `DELETE /queue/e2ePodQueue01/item/e2ePodResume01` on that
  same page. 403 means the new context still lacks the header. 200 or 404 means the music queue
  ownership check is the bug.

## Web suite assertions that are not the audio wait or the music-queue 403

- Command: `make e2e_test_web` (second run, 2026-12-04).
- Assertion: 93 failed and 1 did not run (`e2e/media-player-blocked-host.spec.ts` line 168,
  after the previous test in that file failed). Besides the two entries above, the failures
  were: Boost button count is 1 where the episode-only podcast expects 0
  (`e2e/boost-channel-and-episode.spec.ts`); Boost dialog has no enabled "Send to Creator" or
  "Your Name" (`e2e/boost-eligibility.spec.ts`, `e2e/boost-signed-out-form.spec.ts`); heading
  `E2E Directory Artist` missing (`e2e/artists-list-date-and-view.spec.ts`,
  `e2e/media-list-chips.spec.ts`); subscribed podcast link `e2ePodChnl001` missing
  (`e2e/podcast-signed-in-navigation.spec.ts`, `e2e/podcasts-subscribed-filter.spec.ts`,
  `e2e/podcasts-unseen-badges.spec.ts`); removed-content sentences missing
  (`e2e/removed-content.spec.ts`, `e2e/playlist-and-edit-route-not-found.spec.ts`); sidebar
  brand link is not `/browse` (`e2e/navbar-chrome.spec.ts`); membership contact link missing
  (`e2e/membership-manage.spec.ts`, `e2e/membership-page-trial-limitations.spec.ts`); Search
  URL (`e2e/search-page.spec.ts`); static SEO HTML (`e2e/seo-static-pages-metadata.spec.ts`);
  recommendations count `-1` (`e2e/recommendations.spec.ts`); History Limit dialog text
  (`e2e/queue-history-limit-notice.spec.ts`); track title `E2E Music Track One` missing
  (`e2e/track-row-title-ellipsis.spec.ts`); Unsubscribe missing after an allowed-notification
  subscribe (`e2e/first-subscribe-push-already-allowed.spec.ts`).
- What I tried: Read the assertion lines. No product edit. Did not weaken the expects.
- Competing explanations: Seeded rows are absent on those pages. Or the accessible name and
  the route changed and the specs still describe the old UI.
- Operator decision: Rerun one spec from each bullet with
  `make e2e_test_web_report_spec SPEC=e2e/<file>.spec.ts` and decide from that report whether
  the seed or the assertion is wrong.
- Update from the web-variant step: the membership contact link and the History Limit dialog
  text use the API `CONTACT_EMAIL`. The web E2E profile left that as `contact@example.test`
  while those specs expect `contact-e2e@example.com`.
  `apps/web/playwright.e2e-server-env.ts` now sets `CONTACT_EMAIL` to that address. The signup
  spec passed after the change. `e2e/membership-manage.spec.ts`,
  `e2e/membership-page-trial-limitations.spec.ts`, and `e2e/queue-history-limit-notice.spec.ts`
  were not rerun.

## Custom theme packs 404 on the reused test-assets port

- Command: `npm run test:e2e:custom-themes-remote -w @podverse/web -- --reporter=list` and
  `npm run test:e2e:custom-themes-combo -w @podverse/web -- --reporter=list` (2026-12-04).
- Assertion: both specs fail in `gotoSettingsThemeSelector` because `#settings_theme_selector`
  is missing. The web server log is `Failed to load custom themes` with HTTP 404 for
  `http://localhost:2111/themes/custom-themes.minimal.json` (remote) and
  `http://localhost:2111/themes/custom-themes.multi.json` (combo). Native built-in themes
  passed; that variant does not fetch a pack.
- What I tried: Confirmed both JSON files exist under `tools/test-assets/assets/themes/` in
  this checkout. `curl` against `:2111` returns 404 for both paths. The listener is pid 13284,
  cwd `/Users/mitcheldowney/.Trash/podverse_feature_v4_migration_followups/tools/test-assets`.
  Playwright reuses that process (`reuseExistingServer: true`). Did not stop it. Did not
  change the theme URL or the selector assertion.
- Competing explanations: none for the 404. The port is held by a trashed checkout's
  test-assets process, so this checkout's fixture files are never served.
- Update from the iOS a–d step: the same pid 13284 returns 404 for
  `http://127.0.0.1:2111/e2e/audio/e2e-addbyrss-fresh-60s-440hz.mp3`.
  `npm run mobile:e2e:test-assets:bg` refused to start. Playback areas in this letter range
  never reached that check because the unmanaged API on `:4230` stopped them first.
- Update from the iOS e–o step: pid 13284 still returns 404 for that audio fixture.
  engine-audio-spike, hls-playback, library-downloads, livestream-player-controls,
  make-clip, and membership-gate also stopped at the unmanaged `:4230` reseed and never
  reached the test-assets check.
- Update from the iOS p step: pid 13284 still returns 404 for that audio fixture.
  play-mini-player, playback-cross-device, playback-offline-reconciliation,
  playback-resume-on-relaunch, and player-screen also stopped at the unmanaged `:4230`
  reseed and never reached the test-assets check.
- Update from the iOS q–z step: pid 13284 still returns 404 for that audio fixture.
  show-notes, signup-add-by-rss-limit, tab-switch-playback, v4-download-carryover, v4v,
  and video-transition also stopped at the unmanaged `:4230` reseed and never reached
  the test-assets check.
- Operator decision: Stop pid 13284 (the test-assets process whose cwd is under `.Trash`),
  then rerun the remote and combo scripts. Playwright will start this checkout's test-assets
  on `:2111`. For mobile, after that stop, **Mobile E2E test-assets**:
  `npm run mobile:e2e:test-assets:bg`, then `npm run mobile:e2e:test-assets:health`.
