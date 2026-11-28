**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Media engine docs — current status

Docs only. Behavior stays the same. Edit markdown under
`apps/mobile/modules/podverse-media-engine/` and nowhere else. Do not edit the repo-root
`README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `apps/mobile/APPS-MOBILE.md`, `.cursor/`, or
`docs/proposals/`.

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Issue

none

This set does not change behavior. Do not open a GitHub issue.

## Files

- `apps/mobile/modules/podverse-media-engine/README.md`
- `apps/mobile/modules/podverse-media-engine/GO-NO-GO.md`
- `apps/mobile/modules/podverse-media-engine/CARPLAY-ENTITLEMENT.md`
- `apps/mobile/modules/podverse-media-engine/NATIVE-CACHE-SPIKE-IOS.md`
- `apps/mobile/modules/podverse-media-engine/NATIVE-CACHE-SPIKE-ANDROID.md`

Leave these files byte-for-byte unchanged. They are already the short path for a real task:

- `apps/mobile/modules/podverse-media-engine/CARPLAY-SIMULATOR-CHECKLIST.md`
- `apps/mobile/modules/podverse-media-engine/ANDROID-AUTO-DHU-CHECKLIST.md`
- `apps/mobile/modules/podverse-media-engine/ANDROID-AUTO-DECLARATION.md`

## Moves

none

No rename, merge, or deletion. Phase-1 proposal details assert these paths with `test -f`, and
area V may only replace a URL. There is no replacement path.

## Tests

none

## Release scratchpad

none

## Keep these strings

Proposal detail 108 greps the module README for `VideoSurfaceHost`, `anti-pattern`, and
`load(source)`. Those three strings stay in `README.md`.

Inbound fragments that must keep working:

- Heading `### Protected media (`source.basicAuth`)` stays, so
  `#protected-media-sourcebasicauth` still resolves (`docs/features/ADD-BY-RSS.md`).
- Heading `## Player UI single-surface ownership (Track 11.18 — anti-pattern)` stays.
- A link to `./GO-NO-GO.md` stays in the README.
- The heading that contains the words `Durable storage + read helpers` stays. The spike pages
  cite that section by those words.

Do not reflow a paragraph or table you are not changing.

## What is true in the code

Use these facts. Do not describe any of them as a stub, a reservation, or work that has not
landed.

- Cache writes persist. `PodverseMediaEngineModule.swift` and `PodverseMediaEngineModule.kt`
  call `PodverseNativeCache.write` (and `writeLibraryChildren`). A failed write does not roll
  back the phone-side change. The JSON shapes stay in
  `apps/mobile/src/data/nativeCache/projection.ts`. Do not add payload fields to the README.
- On-disk names, both platforms, under `native-cache/`: `queue-snapshot-av.json`,
  `queue-snapshot-music.json`, `advance-window.json`, `downloads-index.json`,
  `library-index.json`, `history-index.json`, `live-index.json`, `playback-journal.json`,
  `account-context.json`, plus `library-children/<sanitized channel id>.json`. Sanitizing keeps
  letters, digits, `-`, `_`, and `.`, and replaces every other character with `_`
  (`sanitizeFileName` in `ios/PodverseNativeCache.swift`).
- `debugDump` logs every `PodverseNativeCacheKind`, not three kinds
  (`PodverseNativeCache.swift` `debugDump()`, `PodverseNativeCache.kt` `debugDump`).
- iOS cache directory: App Group container for `group.com.podverse.app.next` when that
  container resolves, otherwise Application Support `native-cache`.
  `appGroupIdentifier` is `"group.com.podverse.app.next"`.
- Android cache directory: `context.filesDir/native-cache/`.
- `writeAccountContext`: when the JSON `signedIn` field is false, both platforms call
  `clearAccountScopedFiles` and then write `account-context.json`.
- Android browse (`PodverseMediaLibraryService.onGetChildren`): root ids `podcasts`, `music`,
  `queue`, `downloads` with titles Podcasts, Music, Queue, Downloads. A `channel/<id>` parent
  lists items from `readLibraryChildren`. Podcasts also lists live entries from `live-index.json`.
  Queue also lists history. Do not keep the README's `library/<kind>/<idText>` mediaId scheme.
- iOS browse (`PodverseCarPlaySceneDelegate`): tabs Podcasts, Music, Queue (title Recent when
  signed out), Downloads. Channel lists read `library-children`. No SQLite and no network on
  that path.
- CarPlay entitlement and the App Group are in `apps/mobile/app.config.ts`. The scene delegate
  is connected from `apps/mobile/plugins/withPodverseCarPlay.js`. The remaining operator task
  for CarPlay is `CARPLAY-SIMULATOR-CHECKLIST.md`, not a portal request and not more scene code.
- `PlaybackEngineDebugPanel` is still mounted from `apps/mobile/src/screens/HelloWorldScreen.tsx`.
- The 2026-07-13 GO in `GO-NO-GO.md` stands. It does not record that the two checklists have
  been run. Do not write that seamless car acceptance is finished.

## README.md

1. Delete the blockquote that starts `Not seamless yet.` Do not replace it with a claim that
   acceptance is finished. Under the existing GO sentence, add one sentence that car browse and
   play are implemented in this module, and that the operator pages are
   `CARPLAY-SIMULATOR-CHECKLIST.md` and `ANDROID-AUTO-DHU-CHECKLIST.md`. Keep the GO link.

2. In the Android shared-engine section, replace the browse-tree bullet that says root is
   Library + Downloads and that deeper hydration is a follow-up. State the `onGetChildren`
   parents and titles from the facts above, including channel items from `library-children`.
   Keep the tolerant-parse sentence (unknown keys ignored, bad payload yields an empty list).
   Keep "JS never owns the tree" and "SQLite is never read here."

3. In that same section, replace `App-force-stopped read/browse is proven later` with a pointer
   to `ANDROID-AUTO-DHU-CHECKLIST.md`. Where the Play Console declaration is mentioned and has
   no link, link `ANDROID-AUTO-DECLARATION.md`.

4. In the iOS CarPlay scene section, replace the browse bullet that says the root is Library +
   Downloads. State the four tabs from `PodverseCarPlaySceneDelegate`, including Recent when
   signed out, and that a channel's items come from `library-children`.

5. Retitle `## Reserved native-cache write methods (step 2.35 / detail 114)` to
   `## Native-cache methods`. Delete the paragraph that says signatures are reserved and that
   native persist is a no-op stub. Replace it with two sentences: both platforms persist each
   payload through `PodverseNativeCache`, best-effort, and the JSON shapes live in
   `apps/mobile/src/data/nativeCache/projection.ts`.

6. Keep the existing method rows. Add a row for each method the table omits, matching the
   columns already in the table:

   - `writeLibraryChildren(channelIdText, payloadJson)` → `library-children/<sanitized id>.json`
   - `writeHistoryIndex(payloadJson)` → `history-index.json`
   - `writeLiveIndex(payloadJson)` → `live-index.json`
   - `writeAccountContext(payloadJson)` → `account-context.json`, and a false `signedIn` clears
     account-scoped files first on both platforms
   - `writePlaybackJournal(payloadJson)` → `playback-journal.json`
   - `readPlaybackJournal()` → returns the journal string, or null when absent

   Do not add `setJsOwnsAdvance` to this table. The CarPlay section already describes it.

7. In the durable-storage filename cell, add the filenames that are missing:
   `history-index.json`, `live-index.json`, `playback-journal.json`, `account-context.json`,
   and `library-children/<sanitized channel id>.json`. Keep the location column as it is.

8. Replace the kinds bullet that lists only `queue / downloads / libraryBrowse` with: kinds are
   every case of `PodverseNativeCacheKind` in `ios/PodverseNativeCache.swift` and
   `android/src/main/java/expo/modules/podversemediaengine/PodverseNativeCache.kt`. Do not paste
   a second filename list there.

9. In the spike subsection directly under `Durable storage + read helpers`, say `debugDump`
   logs every kind. Say the CarPlay scene calls it on connect. Delete the claim that the iOS
   helper is only reserved and that the entitlement has not landed. Keep the links to both
   spike pages.

10. In the JS adapter section, replace the sentence that the debug panel may be removed once
    player UI lands. State that `PlaybackEngineDebugPanel` on the Hello World screen exercises
    the bridge.

11. In `## Player UI single-surface ownership (Track 11.18 — anti-pattern)`, keep the heading
    and the anti-pattern sentence. Change the lead-in `When video lands` to present tense. The
    one surface is `VideoSurfaceHost`; opening the full player re-parents it. Do not drop the
    words `VideoSurfaceHost` or `anti-pattern`.

## GO-NO-GO.md

Leave the phone-engine table, the car-foundation table, the native-cache spike table, the
2026-07-13 GO decision, and the opening statement that GO does not mean car is done.

Replace the `## Deferred` section. Do not say steps 12.7–12.15 are still to build. Write:

- Browse and play are implemented in this module. The manual runs that are still the operator's
  are `ANDROID-AUTO-DHU-CHECKLIST.md` and `CARPLAY-SIMULATOR-CHECKLIST.md`.
- The 2026-07-13 GO does not record that those checklists have been run.
- Entitlement and App Group for `com.podverse.app.next` are provisioned
  (`CARPLAY-ENTITLEMENT.md`). The Play Console declaration is `ANDROID-AUTO-DECLARATION.md`.
- Tab parity beyond the implemented tree stays in `docs/proposals/mobile/car-ux-parity/`. Do
  not edit that tree.
- Keep the existing sentence that app-closed browse depends on the native cache, not on keeping
  JS or the Activity alive.

In `## No-go remediation`, replace `stop before Tracks 10/11/12` with: if background audio
regresses, or a second player, session, or command center appears, stop car UI work and fix
the engine first. Keep the three re-check bullets (iOS audio session, Android foreground
service, second player). Delete the sentence about filing a follow-up before re-running the
gate.

## CARPLAY-ENTITLEMENT.md

Make the first screen say what the operator does now.

- Lead with: for `com.podverse.app.next`, the CarPlay audio entitlement and App Group
  `group.com.podverse.app.next` are already on the App ID, the entitlements are in
  `apps/mobile/app.config.ts`, and `PodverseCarPlaySceneDelegate` is connected by
  `apps/mobile/plugins/withPodverseCarPlay.js`. The remaining operator task is
  `CARPLAY-SIMULATOR-CHECKLIST.md`.
- Delete the callout that says browse and play are the remaining agent work.
- Delete the recommended-sequence block that says the operator is at "submit the entitlement
  request."
- Move the Apple request steps under a heading `## Request the entitlement for another bundle
  id`. First sentence: skip this section for `com.podverse.app.next`. Keep the portal URL, the
  `com.apple.developer.carplay-audio` key, the entitlements XML, and the note that an agent
  cannot submit the Apple form.
- In those steps, delete the instruction to move `appGroupIdentifier` off nil and the claim
  that storage is Application Support only. For another bundle id, the group string in the
  portal, `app.config.ts`, and `PodverseNativeCache.appGroupIdentifier` must match.
- Keep `## What already exists in code` and the verify commands. Keep the cross-links.

## NATIVE-CACHE-SPIKE-IOS.md

This page stays the file-level read procedure. It is not a blocked spike.

- Open with: the entitlement and the CarPlay scene are in place. Ongoing browse-and-play proof
  is `CARPLAY-SIMULATOR-CHECKLIST.md`. This page is how to read the JSON without that window.
- Delete every claim that the entitlement is not provisioned, that the preferred path is
  blocked, and that the scene or `CPListTemplate` browse is still a future step.
- Say `debugDump` logs every kind, not three.
- Point the container commands at the group container first. **Mobile CarPlay** tab:

```bash
xcrun simctl get_app_container booted com.podverse.app.next group.com.podverse.app.next
```

  The files are in that directory's `native-cache/`. Keep the data-container path
  (`get_app_container` … `data`, then `Library/Application Support/native-cache`) as the
  fallback the code uses when the group container does not resolve. Put the fallback second.
- Delete the empty Evidence paste block.
- Keep the GO line as file-level GO. Say in-scene proof is the simulator checklist.
- Keep the cross-links. Keep the heading words the page uses to cite the README section
  `Durable storage + read helpers`.

## NATIVE-CACHE-SPIKE-ANDROID.md

This page stays the force-stop logcat procedure.

- Open with: `PodverseMediaLibraryService.onCreate` reads the cache through `debugDump` with
  the Activity not started. Browse and play are implemented. The operator checklist is
  `ANDROID-AUTO-DHU-CHECKLIST.md`.
- Delete every claim that the browse tree is out of scope or deferred to a later step.
- Say `debugDump` logs every kind, not three.
- Keep the DHU steps and the `adb shell am force-stop` / `adb logcat -s PodverseNativeCache:I`
  steps. Label that shell block **Mobile Android Auto**.
- Delete the empty Evidence paste block.
- In limitations, keep force-stop versus swipe-away, and keep empty-cache reads returning null.
  Delete the limitation that says the browse tree is not built.
- Keep the GO line. Point full head-unit acceptance at `ANDROID-AUTO-DHU-CHECKLIST.md`.
- Keep the cross-links and the `Durable storage + read helpers` citation.

## Do not

- Do not rename `README.md`. This directory keeps that filename.
- Do not edit the three leave-unchanged files, even to "fix" a link. Their links still resolve.
- Do not edit `docs/proposals/`, `.cursor/`, or `apps/mobile/APPS-MOBILE.md`.
- Do not add a code sample that changes the engine, and do not file an issue for the stale
  sentences this plan corrects.
