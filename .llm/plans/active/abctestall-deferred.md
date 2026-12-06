# abctestall deferred

Previous entries were cleared before this sweep. Entries below are from this run only.

## media-player-cross-device-remote: queue adoption does not start playback

- Command: `npm run test:e2e -w @podverse/web -- e2e/media-player-cross-device-remote.spec.ts`
- Assertion: `aside#media-player button[data-media-player-playing="true"]` was not visible at `media-player-cross-device-remote.spec.ts` in "When one browser loaded its queue first, it adopts the episode the other browser left, near that position."
- What I tried: Read the failure snapshot. Device B had paused "E2E Podcast No Stored Position". Device A was on the chaptered episode page, and the persistent player still showed that paused episode with a Play button. The other tests in this file passed.
- Competing explanations: Opening the chaptered episode on the second browser adopted the shared paused queue instead of starting the episode the test opened. Or playback never reached the playing attribute within the default expect timeout.
- Operator decision: Whether the second browser should start the episode it opened while another browser's paused queue is the account queue, and whether this assertion should wait on that handoff.

## media-player-cross-device-remote: narrow remote bar does not show the track title

- Command: `npm run test:e2e -w @podverse/web -- e2e/media-player-cross-device-remote.spec.ts`
- Assertion: `aside#media-player` text "E2E Music Track Two" was not visible within 20s in "When a remote browser is narrow, the bar shows jump controls and track skip stays on the full player."
- What I tried: The same file's other remote-player tests passed on this run. I did not change player code for this one.
- Competing explanations: The narrow remote browser was still on the home player state and never received the track. Or the title is rendered somewhere the locator does not see at that width.
- Operator decision: Whether the narrow remote bar is supposed to show the track title, and which step failed to publish it.

## iOS Maestro flows that failed after a matching native install

These ran on iPhone 17 Pro E2E against this worktree's E2E Metro, after the app was rebuilt so the Worklets native binary matched the JavaScript. Each command is `npm run mobile:e2e:test -- --platform ios <area>`. I did not change player or screen code for these. A later rerun is the way to tell a stale screen from a product change.

## add-by-rss: episode detail summary

- Command: `npm run mobile:e2e:test -- --platform ios add-by-rss`
- Assertion: `id: add-by-rss-episode-detail-summary` was not visible. The episode screen was showing the title, date, and play button.
- What I tried: Rebuilt the E2E app and reran the flow. The summary block was not on the screen that was showing.
- Competing explanations: The summary is below the fold and the flow does not scroll to it. Or this episode has no summary in the seeded feed.
- Operator decision: Whether that episode should render a summary, and whether the flow should scroll to it.

## add-by-rss-anonymous-sections: chapter row

- Command: `npm run mobile:e2e:test -- --platform ios add-by-rss-anonymous-sections`
- Assertion: `id: add-by-rss-episode-detail-chapter-row` was not visible.
- What I tried: The flow ran after the native rebuild. I did not change the episode detail screen.
- Competing explanations: The chapter row is below the fold. Or the anonymous feed did not parse chapters.
- Operator decision: Whether this fixture episode has chapters, and whether the flow should scroll to the row.

## add-by-rss-artist: artist link

- Command: `npm run mobile:e2e:test -- --platform ios add-by-rss-artist`
- Assertion: text matching `E2E Add-by-RSS Artist` on `id: add-by-rss-track-detail-artist-link` was not visible.
- What I tried: Rebuilt the app and ran the flow. I did not change track detail.
- Competing explanations: The track detail never received the artist name. Or the link uses a different id.
- Operator decision: Whether that track should link the artist, and which id the row uses.

## add-by-rss-device-credentials: RSS root

- Command: `npm run mobile:e2e:test -- --platform ios add-by-rss-device-credentials`
- Assertion: `id: rss-root-screen` was not visible.
- What I tried: Rebuilt the app and ran the flow.
- Competing explanations: The signed-in device never opened the Add by RSS root. Or the screen id changed.
- Operator decision: Which screen this flow should land on after saving device credentials.

## add-by-rss-livestream: livestream summary

- Command: `npm run mobile:e2e:test -- --platform ios add-by-rss-livestream`
- Assertion: `id: add-by-rss-livestream-detail-summary` was not visible.
- What I tried: Rebuilt the app and ran the flow.
- Competing explanations: The livestream detail has no summary for this fixture. Or the summary is below the fold.
- Operator decision: Whether this livestream fixture has a summary the detail screen should show.

## add-by-rss-track: home row

- Command: `npm run mobile:e2e:test -- --platform ios add-by-rss-track`
- Assertion: text `E2E Add-by-RSS Track` on `id: home-feed-row-title-.*` was not visible.
- What I tried: Rebuilt the app and ran the flow.
- Competing explanations: The track never appeared on Home. Or the row title id no longer matches that pattern.
- Operator decision: Whether Home should list that track after the add, and which test id the title uses.

## auth-sessions: signed out from another device

- Command: `npm run mobile:e2e:test -- --platform ios auth-sessions`
- Assertion: text matching `You were signed out from another device.` was not visible.
- What I tried: Rebuilt the app and ran the flow.
- Competing explanations: The other-session sign-out never reached this device. Or the copy is different from that sentence.
- Operator decision: Whether this device should show that sentence, and what the screen showed instead.

## banner-notification: banner still visible

- Command: `npm run mobile:e2e:test -- --platform ios banner-notification`
- Assertion: `id: banner-notification` was visible when the flow expected it hidden.
- What I tried: Rebuilt the app and ran the flow. I did not change the banner.
- Competing explanations: The dismiss action did not hide the banner. Or the fixture still has a banner to show.
- Operator decision: Whether that step should have dismissed the banner.

## boost-entry: boost sheet

- Command: `npm run mobile:e2e:test -- --platform ios boost-entry`
- Assertion: `id: boost-sheet` was not visible.
- What I tried: Rebuilt the app and ran the flow.
- Competing explanations: The entry control did not open the sheet. Or the sheet uses a different id.
- Operator decision: Which control should open the sheet on that screen.

## boost-messages: boosts section still visible

- Command: `npm run mobile:e2e:test -- --platform ios boost-messages`
- Assertion: `id: podcast-detail-section-boosts` was visible when the flow expected it hidden.
- What I tried: Rebuilt the app and ran the flow.
- Competing explanations: The chip that hides boosts did not apply. Or the section id stays mounted while the rows hide.
- Operator decision: Whether that chip should remove the section from the screen.

## boost-send: boost sheet

- Command: `npm run mobile:e2e:test -- --platform ios boost-send`
- Assertion: `id: boost-sheet` was not visible.
- What I tried: Rebuilt the app and ran the flow.
- Competing explanations: The send entry did not open the sheet. Or the sheet id changed.
- Operator decision: Which control on that screen should open the sheet.

## browse: podcasts media type

- Command: `npm run mobile:e2e:test -- --platform ios browse`
- Assertion: `id: browse-media-type-podcasts` was not visible.
- What I tried: Rebuilt the app and ran the flow.
- Competing explanations: Browse opened on a different tab. Or the media-type control id changed.
- Operator decision: What Browse shows on first open, and which id the podcasts control uses.

## custom-api: clear confirm

- Command: `npm run mobile:e2e:test -- --platform ios custom-api`
- Assertion: `id: custom-api-clear-confirm` was not visible.
- What I tried: Rebuilt the app and ran the flow.
- Competing explanations: Clear did not open the confirm. Or the confirm id changed.
- Operator decision: Whether Clear should show that confirm, and which id it uses.

## home: follow list

- Command: `npm run mobile:e2e:test -- --platform ios home`
- Assertion: `id: home-follow-list` was not visible after 4m 31s.
- What I tried: Rebuilt the app and ran the flow. I did not raise the timeout.
- Competing explanations: The signed-in home never rendered the follow list. Or the list id changed.
- Operator decision: Whether that account's home should show the follow list.

## library-playlists: tag field

- Command: `npm run mobile:e2e:test -- --platform ios library-playlists`
- Assertion: `id: playlist-form-tags-tag-0` was not visible.
- What I tried: Rebuilt the app and ran the flow.
- Competing explanations: The playlist form no longer shows a tag field. Or the id changed.
- Operator decision: Whether the create form should show that tag field.

## make-clip: created dialog

- Command: `npm run mobile:e2e:test -- --platform ios make-clip`
- Assertion: `id: make-clip-created-dialog` was not visible after 3m 32s.
- What I tried: Rebuilt the app and ran the flow. I did not raise the timeout.
- Competing explanations: The clip was not created. Or the dialog id changed.
- Operator decision: Whether that make-clip path should show the created dialog.

## offline-mode: description

- Command: `npm run mobile:e2e:test -- --platform ios offline-mode`
- Assertion: `id: more-offline-mode-description` was not visible.
- What I tried: Rebuilt the app and ran the flow.
- Competing explanations: Offline mode did not open. Or the description id changed.
- Operator decision: Whether More should show that description for the offline state this flow sets.

## opml-signed-out: export button

- Command: `npm run mobile:e2e:test -- --platform ios opml-signed-out`
- Assertion: id matching `opml-export-button` was not found.
- What I tried: Rebuilt the app and ran the flow.
- Competing explanations: A signed-out visitor no longer sees export. Or the button id changed.
- Operator decision: Whether a signed-out OPML screen should show export.

## perf-browse-chip-switch: home row

- Command: `npm run mobile:e2e:test -- --platform ios perf-browse-chip-switch`
- Assertion: `id: home-feed-row-.*` was not visible.
- What I tried: Rebuilt the app and ran the flow.
- Competing explanations: Home had no rows when the chip switch ran. Or the row id pattern changed.
- Operator decision: Whether Home should have a row before that switch, and which id it uses.

## playback-cross-device: share on the full player

- Command: `npm run mobile:e2e:test -- --platform ios playback-cross-device`
- Assertion: `id: full-player-share` was not visible as enabled.
- What I tried: Rebuilt the app and ran the flow.
- Competing explanations: The full player never opened. Or share stays disabled for that item.
- Operator decision: Whether share should be enabled for the item this flow plays.

## podcast-episode: boost submit

- Command: `npm run mobile:e2e:test -- --platform ios podcast-episode`
- Assertion: id matching `boost-sheet-submit` was not found.
- What I tried: Rebuilt the app and ran the flow.
- Competing explanations: The boost sheet did not open. Or the submit control id changed.
- Operator decision: Whether that episode should open a boost sheet with that submit id.

## queue-screen: empty queue

- Command: `npm run mobile:e2e:test -- --platform ios queue-screen`
- Assertion: `id: library-queue-empty` was not visible.
- What I tried: Rebuilt the app and ran the flow.
- Competing explanations: The queue was not empty. Or the empty-state id changed.
- Operator decision: Whether this flow's queue should be empty at that step.

## track: mini player

- Command: `npm run mobile:e2e:test -- --platform ios track`
- Assertion: `id: mini-player` was not visible.
- What I tried: Rebuilt the app and ran the flow.
- Competing explanations: Playback never started. Or the mini player id changed.
- Operator decision: Whether that track should start playback and show the mini player.

## person: seeded channel title

- Command: `npm run mobile:e2e:test -- --platform ios person`
- Assertion: text `E2E Podcast Seed Channel` was not visible.
- What I tried: Rebuilt the app and ran the flow after the API was healthy. Later flows in the same run passed.
- Competing explanations: The person screen does not list that channel. Or the title is below the fold.
- Operator decision: Whether this person fixture should show that channel title.
