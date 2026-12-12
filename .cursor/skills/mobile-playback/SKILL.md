---
name: mobile-playback
description: Map web playback policy to NativePlaybackBridge and podverse-media-engine — playback-core, queue/auto-queue parity, seamless video reparenting, background Now Playing. Do not use react-native-track-player.
---

# Mobile playback and queue parity

Use when implementing or changing **mobile playback**, **queue advance**, **auto-queue**, or the
**native bridge** under `apps/mobile/`.

## When to use

- Play/pause/seek/skip/load from RN screens
- Queue now-playing updates, ended/skip orchestration, auto-queue advance
- Mini player ↔ full player **video** transitions
- Background audio, lock-screen controls, writing the **native car cache**
- Wiring `@podverse/playback-core` after PG-1 extraction

## Stack map (web → mobile)

| Web layer     | Location                                                              | Mobile equivalent                                                       |
| ------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Policy (pure) | `apps/web/src/lib/playback/` → `@podverse/playback-core`              | **Same** `@podverse/playback-core` functions                            |
| Bridge        | `useMediaElementBridge`, `mediaElementBridgeSurface.ts`               | **`NativePlaybackBridge`** TS module → `podverse-media-engine`          |
| Controls      | `useMediaPlayerControls()`                                            | RN controls store/hook exposing `seek`, `loadAndStart`, `pauseAt`, etc. |
| Orchestration | `NonLiveMediaOrchestrator`, ended handlers                            | RN orchestrator hook on engine **ended** events                         |
| Queue load    | `useQueueResourcesLoadActive`, queue wrappers                         | Same `req*` from `@podverse/helpers-requests`                           |
| Auto-queue    | `AutoQueue.tsx`; `@podverse/playback-core/autoQueue`, `autoQueueWalk` | `AutoQueueProvider` + `useAutoQueueFill`; fetchers are per client       |

Read web hooks first for behavior; reuse wrappers and policy — replace only transport and UI.

## Media engine (Track 2)

**Do not use `react-native-track-player`.** Podverse uses **`apps/mobile/modules/podverse-media-engine/`**:

- **One shared native player** per session (AVPlayer iOS / ExoPlayer Android)
- Background survival via native audio session + Android foreground **MediaSessionService**
- Lock screen / headset: `MPNowPlayingInfoCenter` + `MPRemoteCommandCenter` (iOS), MediaSession (Android)
- Bridge methods (Track 2): `load`, `play`, `pause`, `seek`, `setRate`, `getPosition`, `getDuration`, `destroy`

`NativePlaybackBridge` is the **only** place RN should imperatively drive the engine — parallels ESLint
guards on web's bridge (see **media-player-architecture**).

### Interruptions and audio profile

- Every engine load carries `audioProfile` from **`resolveEngineAudioProfile(target)`**
  (`src/lib/playback/engineAudioProfile.ts`). Build reload sources with `playbackReloadSource` so the
  initial load, the download swap, and retry agree. Spoken audio pauses for a navigation prompt;
  music and video duck.
- iOS resumes after an interruption only if audio was playing when it began. Do not auto-resume a
  user who had paused. When playback does not resume and no other app is playing, reactivate the
  session and republish Now Playing at rate 0, including when the app becomes active. An explicit
  play reloads a failed item once. Any recorded source resumes at the playhead, whatever its
  medium, including Add by RSS. A clip or soundbite with no playhead starts at its start and still
  ends at its end. A failed livestream starts at live. A session that will not activate is retried
  without replacing a healthy item. A second failure is reported and stops.
- Android pauses on becoming noisy and holds a network wake lock (`WAKE_LOCK`). Keep both.
- iOS video detaches its `AVPlayerLayer` in the background so playback continues as audio,
  except while fullscreen picture-in-picture is taking the layer.
- Full policy: `modules/podverse-media-engine/README.md`.

## Playback policy flow

```text
Play action → RN resource-update hook
  → resolvePlaybackLoadDecision (@podverse/playback-core)
  → NativePlaybackBridge.loadAndStart (or seek/pauseAt per decision)
  → podverse-media-engine
```

Handle every `PlaybackTarget.kind` (`item-podcast`, `item-video`, `item-music` + `intent`, `clip`,
`soundbite`, `chapter`, `add-by-rss`). Defer `livestream` (native HLS, separate effort).

Reference: [DOCS-MOBILE-PROCESS-PLAYBACK-QUEUE-PARITY.md §5–10](/docs/proposals/mobile/app-development-process/DOCS-MOBILE-PROCESS-PLAYBACK-QUEUE-PARITY.md).

## Queue + auto-queue on ended/skip

1. Move now-playing to history (same POST wrappers as web).
2. If manual upcoming has items → load next manual item.
3. Else load the next auto-queue row. The eager fill usually has it already; otherwise
   `refillAutoQueueAhead` fetches it. An Add by RSS item walks its feed instead.
4. Run `playback-core` decision → bridge `loadAndStart`.
5. **Write native cache snapshot** (feeds CarPlay/Android Auto — **mobile-carplay-android-auto** rule).

**Step 1 comes before the queue read, and the order is load-bearing.** The next thing to play is the
queue's own first row (`combineQueueNowPlayingAndUpcoming` → `activeResource`), so a queue read taken
before the finished resource leaves it returns that same resource — it is still now-playing, or it
still sits upcoming when playback started from a detail screen rather than from the queue. Advancing
then restarts the track that just ended, and because the title never changes, a flow asserting "the
track is showing" passes while the product loops. Web orders these the same way
(`NonLiveMediaOrchestrator` `onEnded`).

**Read the queue for the medium of what was playing**, not whichever queue is active
(`getQueueForMedium(queues, target.channel.medium_id)`). Starting a track leaves the previous
medium's queue active until the new claim lands, so the active queue answers for the wrong medium —
skipping into a podcast from music, or finding nothing and stopping. Add-by-RSS has no channel and no
queue behind it and falls back to the active queue.

Web reference hooks: `useQueueResourceMoveNowPlayingToHistory`, `useMediaPlayerControllerQueueHeadLoading`,
`combineQueueNowPlayingAndUpcoming` (moving to playback-core).

## Same-item multi-device adoption

This reads like a bug to anyone meeting it cold. It is not. Do not "fix" it into a prompt.

- **Same item** both sides, remote newer, nothing playing locally → the position is adopted
  **silently**, no prompt. Settled in
  [744-multi-device-playback-handoff](/docs/proposals/mobile/_master-plan_/phase-2/details/744-multi-device-playback-handoff.md)
  (`Status: done`), with "no prompt" as an acceptance criterion.
- **Different item** → the handoff prompt, because only that case has an answer the app cannot
  derive.
- Both branches come from `resolveHandoffDecision` in `@podverse/helpers`, which web consumes too.
  Changing either changes both surfaces and contradicts a `done` detail. That needs an operator
  decision and an amendment first.

A deliberate local scrub writes a newer meaningful event, so `shouldAdoptRemotePosition` declines
and the playhead is not yanked forward.

While another device is active, live control replaces the prompt. See the next section.

## Cross-device playback (live control)

- **Roles:** `active` plays and publishes; `remote` sends commands; `idle` plays locally and
  claims. Route by the store's `availability === 'ready'` and `role`; read it at call time.
- **Claims:** every local start claims, whatever started it (app, lock screen, headset, car,
  command). An auto-advance while already active does not claim, so a device that lost the role
  stops on the 409 instead of taking it back.
- **Stopping for another device is silent:** pause the engine and write no playback event. A pause
  event would put this item back as the account's now-playing. That is the same rule as
  `adoptRemotePlaybackPosition`.
- **Commands** run through the normal local actions, so they write the events a tap would. Live
  items take no seek or rate. Mobile never reports `autoplay_blocked`.
- **The 744 prompt** waits while the view is `pending`, stays closed while any device is active,
  and works as before when nobody is active or the phone cannot see other devices. Do not show it
  together with live control.
- **Remote to idle:** when the role goes from `remote` to `idle` while `ready`, load a different
  shared item paused at the shared position, or move the loaded item to that position, and write
  no events. Do nothing on a cold open, while this phone is playing, during an authoring hold, for
  a live item, or when the shared state has no resource.
- **Background:** no grace period. Do not drive background work from `setTimeout` or
  `setInterval`; Android does not fire them there. Use progress samples or request settles.
- **Next and previous** commands run on the playing phone as taps of its own Next and Previous
  buttons, on its own queue. A phone in the remote role sends them instead of moving locally.
- **Commanded starts:** `play_item` starts playback. `take_over` starts playback only when the
  transferred status is `playing`; `paused` and `loading` load at the transferred position and
  stay paused. When `take_over`, `play_item`, or `seek` lands at or past the length of the file
  this phone loaded, start 5 s before that length (`clampCommandStartToFileEnd`).
- **Late end on a remote phone:** a phone in the `remote` role does not auto-advance when its own
  file ends. Only the playing device fires end reached, auto-advance, history, journal, and
  position events.
- **Don't:** add a second stream, or write remote positions anywhere.
- **Drawing the other device:** read `useCrossDevicePlayerDisplay` (mini and full player) or
  `usePlaybackRowDisplay` (rows). Do not compare `activeTarget` alone; a superseded local item
  stays loaded and paused under the remote display.
- **Remote progress** comes from `useRemotePlaybackPositionSeconds` and the store's position
  clock, never from `playbackProgressStore`. Remote duration is `state.duration_seconds`.
- **One item for chapters:** `useNowPlayingChapters` and every `useNowPlayingAddByRssSections`
  caller take the item from the display (`useDisplayedAddByRssResourceData` for Add by RSS); two
  callers asking for different items make the single-entry caches fight.
- **Failure notice is a dialog on purpose:** web uses a toast; the phone has no toast system and
  the failure can arrive after the menu closed. Keep the reasons and copy aligned, not the
  mechanism.
- **Native surfaces stay local:** lock screen, notification, and car show and control the phone's
  own player; pressing play there takes playback over.

## Last-playback snapshot (cold-start restore)

Mobile keeps a **universal** device-local now-playing snapshot in AsyncStorage
(`pv_mobile_last_playback` via `apps/mobile/src/lib/playback/lastPlaybackStorage.ts`). It sits
**outside** the account queue / history system:

| Event                                                        | Snapshot behavior                                                            |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Play / progress (throttled) / pause / background             | Write for every auth status; near-end positions clear instead of storing `0` |
| Item completes (`advance('complete')`) or now-playing clears | Clear                                                                        |
| Sign-in (`anonymous` → `authenticated`)                      | Clear — the account's server queue is authoritative                          |
| Sign-out                                                     | Leave alone — local playback keeps rewriting it                              |
| Cold start (`status !== 'unknown'`)                          | Restore once per process, **paused**, mini player visible — load, never play |

Restore is cache-first (`getLocalChannelForItem` before network) and logs failures in `__DEV__`.
`autoPlayOverride: false` uses native `load` (not `loadAndStart`). iOS `setRate` must **not** assign
`AVPlayer.rate` while paused — a non-zero rate starts audio. Store the rate and apply it on `play`.
Web deliberately differs on the snapshot: signed-in users hydrate from the server queue; only
anonymous users use `pv_web_anonymous_last_playback`. Do not merge those models. Signed-in web
uses the same empty-player promote: `POST …/resources/promote-upcoming` when the head is upcoming,
then a paused load that does not post `play`.

**Empty player + queue head:** After the snapshot restore settles (including a null snapshot), if the
player still has no target and the account queue has a head, mobile loads that head **paused**:

1. Prefer the last-active queue (`is_active_queue`): existing now-playing (`list_position` 0), else
   `POST …/resources/promote-upcoming` moves the first upcoming row to now-playing **without**
   writing `last_played_at` (app open is not a listen), then load that row paused.
2. If that queue has neither now-playing nor upcoming, try the other account queue (AV ↔ music) the
   same way. Falling back does **not** flip `is_active_queue`; that flag moves when the user actually
   presses play.
3. Offline: still load the cached head into the player; retry the promote write when a later refresh
   can reach the server. One adopt attempt per resource so a failed enclosure does not spin.

Auto-queue is **not** consulted at open. Those rows are rebuilt from whatever is already playing;
with an empty player there is no seed, and guessing the next episode from history would outrank
items the user queued on the other medium. Auto-queue still advances after skip / ended while
playback is in progress.

The snapshot still wins when it exists. Re-check when queue data changes and the player is empty
(hydrate, queue-last while nothing is loaded).

## Seamless video (mini ↔ full player)

One **persistent native video surface** for the playback session. Mini and full player screens register
**target layout rects** (x, y, width, height, corner radius); the engine **reparents** the same native
view — **no player remount** on expand/collapse.

- iOS: `AVPlayerLayer` in engine-managed overlay
- Android: Media3 `PlayerView` / `SurfaceView` on the single ExoPlayer instance
- RN renders transparent placeholders; native module positions the surface above them
- Audio-only: same engine, no visible surface

The old pattern of recreating the player on full-screen open is **forbidden** (master plan Track 2
seamless video architecture).

## Native car cache writes

Whenever queue, auto-queue, or downloads metadata changes, JS must update the native cache so car
surfaces work app-closed. Schema: Track **12.1**; implementation steps **10.22**, **12.4**, **2.35**.
`useNativeAdvanceWindow` rewrites `advance-window.json` (manual upcoming, then up to
`NATIVE_ADVANCE_WINDOW_AUTO_ROWS` automatic rows: auto-queue items, clips, and soundbites, or the
next Add by RSS episodes) after each load, refill, and queue change; native walks it only while JS
does not own advance. It also saves the window's source (`nativeAdvanceSourceRepository`), which
`adoptEngineSource` continues when the adopted item is one of its rows, and keeps whole behind the
queue when the adopted item is in the account queue.

## Player transport button (mini + full only)

The mini player and full player share one transport control (`PlayerTransportButton` +
`transportState` from `usePlayback()`):

| Engine / load                                  | Glyph      | Press                                              |
| ---------------------------------------------- | ---------- | -------------------------------------------------- |
| Start-play load issued, and playing            | Pause icon | Pause                                              |
| Paused / ready / ended, once the start settled | Play icon  | Resume                                             |
| Play requested, audio not started yet          | Spinner    | Pause (drops the request)                          |
| Error                                          | Error icon | Retry (`retryPlayback` reloads the current source) |

The glyph and its accent color match list rows and detail chrome; `appearance` decides the frame.
The full player uses `ring` — the same bordered play circle as those rows. The mini player uses
`bare`, because the bar is already its own surface and a ring inside a 56px strip crowds the artwork
and titles it sits beside; a bare glyph there takes the larger icon size bare row controls use.
Neither ever wears a filled/primary face that would read as a different kind of button.

**The spinner means "play was requested and audio has not started."** It does not mean a stall after
audio is already playing. A livestream that must reconnect or seek to the live edge, and a new
remote URL the engine has not played, spin immediately. A resume that can stay in place, a source
that is already playable, and a local file show pause immediately and spin only when audio has not
started after `PLAY_START_SPINNER_GRACE_MS` (200ms). One startup `loading` or `stalled` beat during
that grace does not replace the pause icon. `playing` returns the pause icon. After that, later
`loading` or `stalled` leave the glyph alone. A second press while the control is spinning pauses
and drops the request. After `playing`, the start latch stays up briefly so a following startup
`paused` cannot flash the play icon; if that pause is still the latest state when the latch drops,
the glyph becomes play. A thrown load or an engine `error` is the only thing that replaces the
start glyph, so a failed URL cannot leave the control spinning forever. A load that does not
autoplay (cold-start restore) goes to the play icon. `playbackTransport.ts` gates the start with
`pendingStart` and `awaitingAudible`.

The mini player's elapsed/remaining glance is the **top edge** of the bar — a flush 2px
`ProgressTrack`, not a separate bar and not a second `borderTop`. The full player's scrubber stays
a dedicated seek control.

**Do not** put loading spinners or error/retry glyphs on list-row or detail-screen play buttons
(`MediaRowActions`, episode play chrome). Those surfaces stay play/pause. The mini player and full
player already own buffering and failure, and repeating that on every row is redundant rendering.

## Full player fixed region + panes

`FullPlayerScreen` is an outer `ScrollView` (player region → chips → height-locked pane sheet) with
an inner `FlatList` for pane body. The player region does not shrink as the outer list scrolls, and
nothing is sticky or overlay-pinned. Once the sheet fills the viewport under the chips (bottom
radius on screen), outer scroll stops; remaining Summary / chapters / clips scroll inside
`FullPlayerPaneSheet`. Returning to the player is an outer gesture on the chips (or iOS status-bar
`scrollsToTop` on the outer scroller). Chips sit above the sheet and line up with that sheet's
outer border, not the inset pane text. A chip tap swaps the pane and scrolls the outer column
to its end, so the sheet fills the screen under the chips. Reduce Motion jumps there. Tapping
the chip that is already selected still scrolls. A new item still returns the outer column to
the player.
`FULL_PLAYER_REGION_BOTTOM_PADDING` separates the utility row from those chips. First paint peeks
the measured chip strip at the fold (`resolveFullPlayerLayout` reserves the strip plus the bottom
safe-area inset, minus `FULL_PLAYER_FOLD_DROP`). The drop lowers the chips and the pane; the inset
that remains is the pane color at the bottom edge. Summary copy and list rows require a scroll.
The artwork is the band that gives way, so short viewports and large OS text sizes shrink the
square instead of moving the chips.

- Use `resolveFullPlayerLayout` in `apps/mobile/src/screens/player/fullPlayerLayout.ts` for all
  region and `paneSheetHeight` math (pass `sheetBottomInset` from `tokens.spacing.md`).
- Keep transport controls on shared constants from `@podverse/helpers`
  (`MEDIA_JUMP_BACK_SECONDS` = 10, `MEDIA_JUMP_FORWARD_SECONDS` = 30).
- Previous and next are chapter-aware for whole-item playback. A tap steps chapters
  (`skipToPrevious` / `skipToNext`). When chapters exist, a 500ms hold skips the item
  (`skipToPreviousTrack` / `skipToNextTrack`) only when something is ahead. Without chapters,
  Previous restarts past 3 seconds, otherwise steps back through played auto-queue rows, then
  walks the source backward. Shuffle only restarts. Account queue history is not used. The hold
  and the remote Previous command skip the 3-second restart. Next is enabled only when something
  is next: the manual queue for the playing medium, a loaded auto-queue row, or a newer Add by
  RSS feed item. Web leaves Next enabled. Probe the live queue before mutating: a long-press
  with nothing ahead is a no-op, including when another device emptied the queue after the last
  UI refresh. A skip that cannot start the next item must leave the current item playing; only
  natural complete may clear now-playing. Clip and soundbite targets never use chapter prev/next.
- When the item completes and nothing is ahead, now-playing clears and the **focused** full player
  dismisses. Make clip holds the item (`beginAuthoringHold`) and must stay mounted: do not add
  empty-session dismiss there, and do not `goBack()` from an unfocused full player (that would pop
  make clip).
- Jump back/forward use circular rotate glyphs (`FontAwesome6` `rotate-left` /
  `rotate-right`), matching web's `FaRotateLeft` / `FaRotateRight`.
- Pane loading and chip visibility come from `useEpisodeSectionPanes` so episode detail and full
  player stay in lockstep on Summary, Clips, Chapters, Official clips, and Transcript. A chip tap
  swaps the pane and scrolls the outer column so the sheet is on screen.
- Sleep timer, playback speed, up next, and More actions open sheets (`MoreMenu` surfaces), not
  inline expansion.

The contract for this area is enforced by
[`mobile-player-fixed-region`](/.cursor/rules/mobile-player-fixed-region.mdc): only the viewer band
flexes; everything else keeps a fixed reserved height; the pane sheet owns the viewport-derived
minHeight slot.

### Playhead progress store

Native `progress` events write samples into `playbackProgressStore`. While playing, the store
interpolates those samples at **1 Hz** so clocks and fill keep moving when the engine is quiet
(typical after a seek). Leaf chrome reads via `usePlaybackProgress` / `usePlaybackPositionClock` /
`usePlaybackProgressRatio` (`useSyncExternalStore`). **Do not** put position/duration in
`PlaybackProvider` React state, and **do not** call `usePlayback()` from the full-player shell,
mini-player shell, or other screens that only need session actions — use `usePlaybackSession()` so a
ticking playhead cannot re-render a `SectionList` once a second.

The native event sink is **owner-scoped** (`setEventSink` / `clearEventSink(owner)`). Fast Refresh
must not let an old module's `OnDestroy` clear a newer module's sink. On mount, foreground, and when
the engine publishes `ready` / `playing`, `PlaybackProvider` reconciles from `getPosition` /
`getDuration`. iOS and Android also emit one `progress` sample when the item becomes ready so
duration lands before the periodic tick. Play paths seed duration from `item.item_about.duration`
(`resolveMediaFileDurationHintSeconds`) when the caller did not supply a hint; native
`durationSeconds > 0` still wins.

### Chapter-aware scrubber

`FullPlayerScrubber` is the only full-player progress leaf: tap seek, and drag seek once the pan
passes the horizontal activation offset (a vertical swipe on the bar scrolls the player). A white
thumb marks the playhead; the hit target is 44pt around a 6pt track. Chapter boundaries are dots
(`getChapterBoundaryRatios` from `@podverse/playback-core/chapterProgressMarkers`, none at 0 or 1),
and a pulsing band behind the track covers the active chapter/clip/soundbite. Long-press
chapter tooltip (~500ms / 2s dismiss), and hour-aware clocks (`formatHHMMSS` — same helper and
style as the progress bar, `1:19:59` not `01:19:59`; **playback-timestamp-format**).
While the finger is down, `playbackScrubPreviewStore` holds the pending second; the left clock and
`resolveNowPlayingSegment` follow that preview so the chapter name can change before the engine
seeks. Chapter artwork uses `resolvePlayerChapterArtworkUri` (`shouldUseChapterArtwork` plus
`resolveActiveChapterImageUrl`) on `FullPlayerArtwork` / `MiniPlayerArtwork`: when the active
chapter has an image and the target is not a clip or official clip, that image replaces the
item/channel art. Chapter lists use `ChapterListRow` and only show images when any chapter in the
section has one — see **mobile-chapter-artwork**. Chapters for chrome come from
`useNowPlayingChapters` (process-wide cache) plus `useActiveNowPlayingChapter` in leaves only.

### Full player chrome conventions

The player region reads as one centered column, and the transport it presents is the app's largest
touch target because it is the one a listener reaches for without looking.

- **No queue actions.** The full player never offers Add to Queue, Play Next, or Play Last,
  because the item is already playing. Mark as Played is the only list-row action it carries.
  `resolveQueueMutationTarget` serves Mark as Played; despite its name, it is not for queue
  actions.
- **Centered text.** Segment, episode title, and channel title are centered. Episode + channel share
  one title block (`FULL_PLAYER_TITLE_BLOCK_HEIGHT`) with a tight internal gap — not two bands
  separated by `FULL_PLAYER_REGION_GAP`. The title is a `MarqueeText align="center"`, so it centers
  when it fits and scrolls from the leading edge only when it overflows.
- **Band order follows web.** Title block, artwork, segment band, progress, transport, utility — the
  same order as web's player modal (`titleSection`, art, `subtitleSection`). The segment band names
  the chapter, clip, or official clip **below** the artwork. For an item with chapters or a clip,
  official clip, or chapter target it holds `FULL_PLAYER_SEGMENT_BAND_HEIGHT` for the whole item,
  the way web renders `subtitleSection` with `--media-modal-subtitle-reserve`; a chapter starting
  mid-episode fades its name into space that already exists. For an item with neither, the band
  and one region seam are omitted and the artwork takes that height.
- **Equal-width slots.** The transport row's five slots and the utility row's slots each sit in
  `flex: 1` slots with `flexDirection: 'row'` + `justifyContent: 'center'`. The local row is
  sleep, then source when the item has more than one labeled enclosure, then speed (shuffle and
  repeat for music), then the device button when two or more devices are connected, then More.
  A remote row keeps speed and the device button. A remote livestream keeps the device button.
  Showing or hiding a slot changes widths only. The row height stays
  `FULL_PLAYER_UTILITY_ROW_HEIGHT`. Main-axis centering is required because `Button` sets
  `alignSelf: 'flex-start'`, which would otherwise pin every control to the leading edge of its
  slot. Do not use `justifyContent: 'space-between'` here — unequal control widths shift the
  center control off-axis.
- **Split seam values.** Upper bands (title → artwork → segment → progress) use
  `FULL_PLAYER_REGION_GAP` (`FULL_PLAYER_REGION_GAP_COUNT` = 3). Progress → transport and
  transport → utility use the tighter `FULL_PLAYER_CONTROL_STACK_GAP` (8pt,
  `FULL_PLAYER_CONTROL_STACK_GAP_COUNT` = 2), matching web's modal progress-to-controls spacing.
  Math and styles share those constants so reserved and rendered space cannot drift.
- **Duration seed before native metadata.** `resolveMediaFileDurationHintSeconds` seeds the progress
  store from `item.item_about.duration` on every play path so clocks and seek work before AVPlayer /
  ExoPlayer report a finite duration. Native `durationSeconds > 0` overwrites the hint. The left
  clock always shows the playhead (`usePlaybackPositionClock`); seek stays gated on duration `> 0`.
- **Control sizes come from constants.** `FULL_PLAYER_TRANSPORT_ICON_SIZE`,
  `FULL_PLAYER_UTILITY_ICON_SIZE`, and `Button` size `xl`
  (`PLAYER_TRANSPORT_CIRCLE_SIZE`) — not per-callsite numbers.
- **Jump controls are circular rotate glyphs.** Jump back and forward use
  `FontAwesome6` `rotate-left` / `rotate-right` (same shapes as web `FaRotateLeft` /
  `FaRotateRight`), with the interval in the accessibility label; they do not print `-10` /
  `+30` as their face.
- **Previous/next are chapter-aware.** Tap steps chapters when the episode has them; a hold (500ms)
  skips the item when something is ahead. Without chapters, Previous restarts past 3 seconds, else
  steps back through played auto-queue rows, then walks the source backward. Shuffle only restarts.
  Account queue history is not used. The hold and the remote Previous command skip the 3-second
  restart. Next is enabled only when something is next. Web leaves Next enabled.
- **Rate is plain text.** Playback speed is a `ghost` label with no fill or border, so it does not
  read as a second primary action beside the play circle.
- **Music transport is previous, play, and next.** Shuffle and repeat sit in the utility row with
  sleep and More. Music always plays at 1x. The last audio or video speed is kept and returns
  when that kind of item plays again. The music player has no Clips chip and no create-clip
  action. An Add by RSS item whose engine profile is music follows every one of these, including
  the music queue (`isMusicPlaybackTarget`, `resolveEngineAudioProfile`).
- **The item title and the channel name open their screens.** The title opens the episode, track,
  or clip. The channel name opens the podcast, album, or artist. Add by RSS opens the local feed
  screen from the channel name when this device has that feed. The Add by RSS title is not a link.
- **Type on the player.** The item title is 28 and the chapter or clip name is 22. Position and
  duration stay at 14. Clocks use `tokens.text.link`. A channel name that opens its screen uses
  that color too.
- **Chips share the screen background.** The chip strip is opaque in the screen's own background
  color, never a tinted band, and a selected chip is the label for the pane below it — panes do not
  repeat it as a heading.
- **Flush slide-up.** V4V uses `ROOT_SLIDE_UP_SCREEN_OPTIONS` from
  `apps/mobile/src/navigation/slideUpScreen.ts` (`containedTransparentModal`, native animation
  `none`). The card moves in `SlideUpDismissGesture` over `ROOT_SLIDE_UP_ANIMATION_MS`, the same
  number the mini↔full video surface reparent uses, so the screen underneath stays mounted and
  shows through while the card moves. A fully open card stays flush: the screen paints an opaque
  root. Down-caret roots use `buildRootSlideUpDismissOptions`. The header-band pan (status inset
  - 44pt) is that JS gesture on iOS and Android. The native stack gesture stays off. The full
    player also dismisses from a downward drag on the title block (item title, artist line when
    that block includes one, and channel title). That drag shares the card translation: it does
    not widen the header band, a tap on a title still opens its screen, and an upward drag there
    still scrolls. Do not use `presentation: 'modal'` (iOS page sheet) and do not invent a second
    duration. Do not open a full-screen vertical swipe — that fights the player's scroll. See
    **mobile-screen-layout** for the caret-plus-drag dismiss contract.
- **No list bounce.** The full player's `FlatList` keeps `bounces` / `alwaysBounceVertical` off
  and `overScrollMode="never"`. There is no pull-to-refresh on that screen, so rubber-banding at
  the top must not steal the dismiss gesture.

## Bottom chrome stack (phone and tablet)

The persistent bars below the app and above the tab bar are siblings in one column, outermost first:

1. `GlobalActivityBar` (sync progress, downloads)
2. `OfflineModeBanner`
3. `NowPlayingSegmentBar` (current clip / official clip / chapter)
4. `MiniPlayer`

Sync stays at the **top** of that stack on purpose: it appears and disappears on its own schedule, so
from there its arrival pushes only itself, and the mini player controls a listener is reaching for do
not move under their thumb. Keep the same order in the tablet bottom strip.

`NowPlayingSegmentBar` names itself from `activeTarget` for clip / official-clip / chapter playback,
and for whole-episode playback follows the chapter list against the playhead with
**`selectItemChapterForTime`** from `@podverse/playback-core` — the same selection web's player and
embed use, so the chapter named on mobile matches every other surface. Do not re-implement chapter
selection per surface.

The mini player's episode title is a `MarqueeText`: it scrolls itself only when the title does not
fit, and truncates instead under Reduce Motion.

## Do / don't

- **Do** call `@podverse/playback-core` for seek/resume/auto-play/`pauseAt` decisions.
- **Do** route UI actions through the mobile controls hook → bridge (not direct engine calls from screens).
- **Do** send auto-queue source choice and walks through `@podverse/playback-core` (`autoQueue`,
  `autoQueueWalk`, `addByRSSListWalk`) with each client's fetchers. Mirror web `req*` sequences
  for the manual queue and playlists.
- **Don't** edit `useMediaElementBridge` for mobile behavior.
- **Don't** duplicate policy logic in RN or native Swift/Kotlin.
- **Don't** use Playwright or `make e2e_*` for mobile playback verification — Maestro/Detox (**mobile-e2e-screenshots**).
- **Don't** show loading or error on list/detail play controls — only mini player and full player.

## Related

- **media-player-architecture** — web non-live stack and decision matrix pointer
- **mobile-carplay-android-auto** — car native-only + cache contract
- [MEDIA-PLAYER-DECISION-MATRIX.md](/apps/web/src/components/MediaPlayer/MEDIA-PLAYER-DECISION-MATRIX.md) — behavioral reference
- Master plan **Track 2** (engine), **Track 10** (queue), **Track 11** (mini/full player UI)
