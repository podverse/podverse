**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Sync the mobile E2E flow lists

`apps/mobile/e2e/HOW-TO-RUN.md` § Complete area list and `docs/testing/FULL-REPO-VERIFICATION-COMMANDS.md` step 6 are the two copy-paste lists for a phone flow. `.cursor/skills/mobile-e2e-screenshots/SKILL.md` tells later agents to keep both lists in step with `apps/mobile/e2e/<area>.yaml`. This set does not edit `.cursor/`. Update both lists. Do not collapse them into one.

The same HOW-TO-RUN page then repeats those commands a third time under § One flow at a time, and the groups no longer match `scripts/mobile/e2e-test.sh`. Replace that third copy with names. Delete the pasted chat prompt at the end of HOW-TO-RUN.

Do not edit `scripts/mobile/e2e-test.sh`, YAML flows, `README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `docs/operations/DOCS-OPERATIONS.md`, `.cursor/`, or `docs/proposals/`.

## Rows

R6, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- apps/mobile/e2e/HOW-TO-RUN.md
- docs/testing/FULL-REPO-VERIFICATION-COMMANDS.md

## Tests

none

## Release scratchpad

none

## Issue

none

## Leave these pages alone

- `docs/testing/LOCAL-PARSER-WORKER-FEED-TEST-FLOW.md`
- `docs/testing/MOBILE-E2E-ANDROID-VS-IOS-SPEED.md` (plan 54 corrects its upgrade status)
- `docs/testing/VERIFICATION-RUN-ISSUES.md` (plan 53 deletes it)
- `apps/mobile/e2e/README.md` (plan 52)
- `apps/mobile/e2e/TEST-ENV.md` (plan 51)

## Anchors that must stay

Do not rename these headings. Inbound links use them.

- `#6-run-maestro`
- `#complete-area-list`
- `#one-flow-at-a-time`
- `#cold-start-nothing-running`
- `#pause-local-for-maestro`
- `#tablet-screenshots-opt-in`
- `#blocked-runs-exit-78`
- `#dev-client-developer-menu`
- `#2-first-time-native-once-per-machine`
- `#3-prepare-test-databases`
- `#4-leave-running-services`
- `#5-confirm-health-then-install-the-app`

Numbered sections 1–6 stay, including the unit / lint / web commands in section 1 and the mobile setup commands in sections 2–5. Those are the short path for each runbook. Do not replace them with a pointer.

## Phone flows

Every top-level `apps/mobile/e2e/*.yaml` except `tablet`, ASCII-sorted. `shared/` is not a selector. 93 names:

about, add-by-rss, add-by-rss-anonymous, add-by-rss-anonymous-artist, add-by-rss-anonymous-podroll, add-by-rss-anonymous-sections, add-by-rss-artist, add-by-rss-credentials, add-by-rss-device-credentials, add-by-rss-directory-match-anonymous, add-by-rss-directory-match-signed-in, add-by-rss-episode-sections, add-by-rss-livestream, add-by-rss-remote-items, add-by-rss-sign-in, add-by-rss-track, album, alternate-enclosure, api-health, archived-clip, artist, artist-unsubscribe, auth-change-password, auth-login, auth-logout, auth-sessions, authenticator-settings, auto-queue-advance, banner-notification, boost-entry, boost-messages, boost-send, browse, custom-api, deep-link, detail-sort-prefs, engine-audio-spike, error-log, hello-world, history-screen, hls-playback, home, identity-remap, library-downloads, library-playlists, livestream-player-controls, locale-switch-home-smoke, make-clip, membership-checkout, membership-gate, notifications-inbox, offline-mode, opml, opml-signed-out, perf-browse-chip-switch, perf-chip-switch, perf-scroll, play-mini-player, playback-cross-device, playback-ended-livestream-restore, playback-multi-device-handoff, playback-offline-reconciliation, playback-resume-on-relaunch, player-screen, playlist-detail-tags, podcast-episode, push, queue-add, queue-screen, recommendations, remote-item-stubs, removed-content, removed-content-log, search, search-unparsed, settings-developer, settings-downloads, settings-select, show-notes, signup-add-by-rss-limit, subscriptions-anonymous, tab-root-header, tab-switch-playback, taste-profile, taste-profile-consent, terms-account-access, terms-taste-profile-consent, track, v4-carryover-anonymous, v4-download-carryover, v4v, v4v-providers, video-transition

## HOW-TO-RUN § Complete area list

Replace the **iOS** command fence and the **Android** command fence. One command per line, same name order as above.

iOS line shape:

```bash
npm run mobile:e2e:test -- --platform ios about
```

Android line shape:

```bash
npm run mobile:e2e:test -- --platform android about
```

Keep the short pattern fence above the complete list (`--platform ios <area>` / `--platform android <area>`). Keep the full-suite, `--parallel`, tablet pointer, and "omit --platform runs both phones" sentences. Do not add `tablet` to these two fences.

## FULL-REPO step 6

Replace the both-phones fence that starts at `add-by-rss` and runs through `video-transition`. One command per line, same 93 names, no `--platform`:

```bash
npm run mobile:e2e:test -- about
```

Keep steps 0–5 verbatim. Keep the step 6 prose around the list: leave-running tabs, health checks, installs, one-platform suite commands, the focused `--platform` examples, the comma example `home,search`, the tablet commands, and the closing pointer to HOW-TO-RUN. Keep the sentence that this list and HOW-TO-RUN § Complete area list are the same selectors.

## Stack groups

Under `## One flow at a time`, keep one pattern fence:

```bash
npm run mobile:e2e:test -- --platform ios <area>
npm run mobile:e2e:test -- --platform android <area>
```

Replace each group's command fence with the names below, one name per line inside a `text` fence. A flow is in exactly one group. `player-screen` is only in the test-assets group.

Membership rule, already applied in the lists:

- Test-assets group = basenames for which `flow_needs_test_assets` in `scripts/mobile/e2e-test.sh` returns success, except `tablet`.
- API group = basenames for which `flow_needs_e2e_api` returns success and `flow_needs_test_assets` does not, plus five flows whose YAML signs in or types a seeded account and which that function omits.
- UI-only group = the remaining phone flows.

The five omitted by `flow_needs_e2e_api` and still listed under API are `alternate-enclosure`, `authenticator-settings`, `perf-browse-chip-switch`, `recommendations`, and `remote-item-stubs`. Document them in the API group. Do not edit the script.

### UI-only areas

error-log, hello-world, locale-switch-home-smoke, settings-select, tab-root-header, v4v-providers

Keep the paragraph that **Mobile Metro** (`npm run mobile:dev`) is enough and that API and test-assets are optional. After it, add two sentences: `v4v-providers` stays signed out. It needs **Mobile E2E Metro**, because that process sets `EXPO_PUBLIC_MOBILE_V4V_ENABLED` and the placeholder Alby client id. Do not tap Connect.

### API-backed areas

about, add-by-rss-remote-items, album, alternate-enclosure, api-health, archived-clip, artist, artist-unsubscribe, auth-change-password, auth-login, auth-logout, auth-sessions, authenticator-settings, boost-entry, boost-messages, boost-send, browse, custom-api, deep-link, detail-sort-prefs, history-screen, home, identity-remap, library-playlists, membership-checkout, notifications-inbox, offline-mode, opml, opml-signed-out, perf-browse-chip-switch, perf-chip-switch, perf-scroll, playback-ended-livestream-restore, playback-multi-device-handoff, playlist-detail-tags, podcast-episode, push, queue-add, queue-screen, recommendations, remote-item-stubs, removed-content, removed-content-log, search, search-unparsed, settings-developer, settings-downloads, subscriptions-anonymous, taste-profile, taste-profile-consent, terms-account-access, terms-taste-profile-consent, track, v4-carryover-anonymous

Keep the existing paragraphs on seeded login, `e2e-quick-login`, `auth-login`, `auth-change-password` accounts, and `membership-checkout`. Keep the perf paragraph (`e2e-perf@example.com`, `PODVERSE_E2E_PERF_VOLUME`, `PODVERSE_E2E_PERF_REMOTE_IMAGES`). Append two sentences to that perf paragraph: `perf-browse-chip-switch` signs in as that same perf account. `flow_is_perf` names only `perf-chip-switch` and `perf-scroll`, so a focused `perf-browse-chip-switch` run does not set `PODVERSE_E2E_PERF_VOLUME` by itself.

`boost-messages` moves out of the test-assets group. The runner does not require `:2111` for it.

### API + test-assets areas

add-by-rss, add-by-rss-anonymous, add-by-rss-anonymous-artist, add-by-rss-anonymous-podroll, add-by-rss-anonymous-sections, add-by-rss-artist, add-by-rss-credentials, add-by-rss-device-credentials, add-by-rss-directory-match-anonymous, add-by-rss-directory-match-signed-in, add-by-rss-episode-sections, add-by-rss-livestream, add-by-rss-sign-in, add-by-rss-track, auto-queue-advance, banner-notification, engine-audio-spike, hls-playback, library-downloads, livestream-player-controls, make-clip, membership-gate, play-mini-player, playback-cross-device, playback-offline-reconciliation, playback-resume-on-relaunch, player-screen, show-notes, signup-add-by-rss-limit, tab-switch-playback, v4-download-carryover, v4v, video-transition

Keep the existing paragraphs for `membership-gate`, `v4v`, `video-transition`, `add-by-rss-credentials`, `add-by-rss-device-credentials`, `add-by-rss-directory-match-signed-in`, `hls-playback`, and `playback-cross-device`. Do not write new paragraphs for flows that only gained a name in the list.

`banner-notification` and `v4-download-carryover` move into this group. `alternate-enclosure` moves out of it.

## Delete the sample prompt

Delete from the heading `### Sample test prompt` through the end of HOW-TO-RUN. Keep the paragraph above it that starts "Read the **failed slot** HTML". That prompt tells an agent to run and fix tests, and it names `npm run mobile:e2e:api:bg:stop`, which is not a script.

## Links

Leave cross-links that already point at the anchors above. Do not add links to pages this set deletes.

## Moves

none
