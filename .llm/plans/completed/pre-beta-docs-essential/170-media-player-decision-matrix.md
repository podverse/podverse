**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Media player decision matrix pointers

One file. Keep it where it is. The tables are the short path for what `currentTime`, `mpIsPlaying`, and side effects should be after a playback decision. Tests, `packages/playback-core/PACKAGES-PLAYBACK-CORE.md`, and the media player architecture skill already cite this path. Do not move, merge, or delete the file. Do not rewrite the behavior tables.

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

apps/web/src/components/MediaPlayer/MEDIA-PLAYER-DECISION-MATRIX.md

## Tests

none

## Release scratchpad

none

## Issue

none

## Moves

No page move, merge, or deletion. The file stays at `apps/web/src/components/MediaPlayer/MEDIA-PLAYER-DECISION-MATRIX.md`.

Link retarget inside that file only:

- `apps/web/src/utils/mediaPlayer/selectItemChapterForTime.test.ts` → `packages/playback-core/src/selectItemChapterForTime.test.ts`

References removed because those files do not exist (not pages, and not moves):

- `apps/web/src/lib/playbackResumeNearEnd.test.ts`
- `apps/web/src/lib/musicSessionRestoreCurrentTime.test.ts`

## Leave unchanged

Do not edit any other file. Inbound links to this matrix stay valid.

Do not reflow or realign tables. Do not rewrite sections 1 through 7, the livestream spec list, the seed table, the cross-device tables, or the side-effects glossary, except the pointer swaps named below.

Leave these code names as written. They still exist:

- `handleLoadQueueItem`, `handleLoadQueueClip`, `handleLoadQueueItemSoundbite`, `handleLoadQueueItemAddByRSS`, `handleLoadAutoQueueItem` in `apps/web/src/hooks/useMediaPlayerControllerQueueHeadLoading.ts`
- `MediaPlayerController.tsx`, `useMediaPlayerResourceUpdate.tsx`, `AnonymousPlaybackRestoreController.tsx`, `anonymousPlaybackStorage.ts`, `mediaPlayerWindowKeyDown.ts`, `MediaPlayerControllerLiveStreamAV.tsx`, `apps/web/src/contexts/CrossDevicePlayback.tsx`, `apps/web/src/lib/crossDevicePlayback/`, `apps/web/src/lib/livePlayback/liveMediaStore.ts`
- `apps/web/src/hooks/__tests__/useMediaPlayerResourceUpdate.nearEndClamp.test.tsx`
- `apps/web/src/utils/anonymousPlaybackStorage.test.ts`
- `apps/web/src/test/mediaElementFake.ts`
- `apps/web/e2e/media-player-cross-device-remote.spec.ts` and the livestream specs named in § 6b
- `tools/web/seed-e2e.mjs`

Do not open a GitHub issue. Do not change product code. The comment in `packages/playback-core/src/clampNearEndSeconds.ts` that still names `getAbridgedAndSet` is out of scope.

## Edits

Apply these in `apps/web/src/components/MediaPlayer/MEDIA-PLAYER-DECISION-MATRIX.md`.

### 1. Opening

Replace the paragraph under the title (the one that links this file to itself as "this decision matrix" and names Phase 1 of a plan-set) with:

```markdown
Behavior baseline for the Podverse web media player. It states what
`currentTime`, `mpIsPlaying`, and side effects should be after each
playback decision (source kind × trigger). Later playback changes keep
this matrix true.
```

Leave the `## Scope` section as it is.

### 2. Loaded-metadata precedence

Replace the sentence that cites `NonLiveMediaOrchestrator.tsx` lines 390–422 with:

```markdown
Decision precedence in `onLoadedMetadata` in
[`NonLiveMediaOrchestrator.tsx`](./Controller/NonLiveMediaOrchestrator.tsx)
when no staged `pendingPlaybackDecision` is waiting: clip > soundbite >
chapter > item, then within item, podcast/video read the abridged-index
`p`; music uses intent-specific policy (`session_restore` resumes
snapshot; `explicit_play` / `fresh_transition` force `0`).
```

That fallback order is the `if (mpClipRef.current)` chain in `onLoadedMetadata`. A staged decision returns before that chain. Do not add a second explanation of `resolvePlaybackLoadDecision`.

### 3. Queue-load file

In the Triggers table, the **Queue load** cell says those handlers live in `MediaPlayerController.tsx`. They live in `apps/web/src/hooks/useMediaPlayerControllerQueueHeadLoading.ts`. `MediaPlayerController.tsx` calls `useMediaPlayerControllerQueueHeadLoading`. Say that. Keep the handler names.

In § 3, the sentence that places `handleLoadQueueItem` / Clip / Soundbite / AddByRSS on `MediaPlayerController` gets the same file. Keep the rest of § 3.

### 4. Handler names that moved

Replace these whole identifiers only. Do not touch `handleLoad*`.

- `handleLoadedMetadata` → `onLoadedMetadata`
- `handleTimeUpdate` → `onTimeUpdate`
- `handleEnded` → `onEnded`
- `handlePlay` → `onPlay`
- `handlePause` → `onPause`

In § 6, drop the line range. The intro becomes: `` `onTimeUpdate` in `NonLiveMediaOrchestrator.tsx` does: ``

Keep the numbered list under it, including the two-step clip / soundbite termination.

### 5. Near-end clamp

Replace the `## Near-end clamp (the "5-second rule")` section, including `### Sign and validity rules (Phase 2 tightening)`, through the paragraph that ends with "no existing user-facing behavior depends on negatives flowing through." Stop before `## Music playback intents`.

`getAbridgedAndSet` is not in `useMediaPlayerResourceUpdate.tsx`. `clampNearEndSeconds`, `resumeSeekFromAbridged`, and `parsePlaybackSeconds` are the current helpers. Do not say the clamp lives in only one call site.

Use this section. The rule stays in its own fenced code block:

````markdown
## Near-end clamp (the 5-second rule)

When a stored position is within 5 seconds of the duration, the load seeks to 0:

```
if (duration > 0 && currentTime >= duration - 5) {
  currentTime = 0;
}
```

The rule is `clampNearEndSeconds` in
`packages/playback-core/src/clampNearEndSeconds.ts`. Resume loads apply it
through `resumeSeekFromAbridged` in
`packages/playback-core/src/resumeSeekFromAbridged.ts`.
`parsePlaybackSeconds` in
`packages/playback-core/src/parsePlaybackSeconds.ts` returns `undefined`
for negative, non-finite, and non-numeric input. Callers that need a
number use `parsePlaybackSeconds(value) ?? 0`.
````

### 6. Music intents

Rename the heading to `## Music playback intents`.

Replace the paragraph that starts "Phase 2's `MusicItemPlaybackIntent`" with:

```markdown
`MusicItemPlaybackIntent` in `packages/playback-core/src/playbackTarget.ts`
is `session_restore`, `explicit_play`, or `fresh_transition`.
```

Keep the intent table and the paragraphs after it.

### 7. Drop the plan trail

Delete `## Phase 1 deliverable-5 substitution` and everything under it through the paragraph that ends "without losing coverage." Keep `## Coverage`.

Delete the closing blockquote that starts "Open **Phase 2** items" and its three bullets. The file ends at the cross-device coverage bullet.

In § 6b, the sentence "They must run unchanged across every phase." becomes nothing. Leave "These specs are the regression checks for livestream start, HLS playback, and live/non-live transitions."

### 8. Coverage links

In `## Coverage`, point chapter selection at `packages/playback-core/src/selectItemChapterForTime.test.ts` (both mentions). The web path `apps/web/src/utils/mediaPlayer/selectItemChapterForTime.test.ts` does not exist.

The near-end bullet points at both of these, with no phase and no substitution subsection:

- `packages/playback-core/src/__tests__/clampNearEndSeconds.test.ts`
- `apps/web/src/hooks/__tests__/useMediaPlayerResourceUpdate.nearEndClamp.test.tsx`

Leave the unit-test directory link, `mediaElementFake.ts`, `anonymousPlaybackStorage.test.ts`, the `apps/web/e2e/` link, `media-player-cross-device-remote.spec.ts`, and `apps/web/src/lib/crossDevicePlayback/`.

### 9. Check the links you left

Every markdown link in the file must resolve. After the edits, these are the links that should remain, and each target exists:

- `./Controller/NonLiveMediaOrchestrator.tsx`
- `/apps/web/src/components/Queue/AnonymousPlaybackRestoreController.tsx`
- `/apps/web/e2e`
- `/tools/web/seed-e2e.mjs`
- `/apps/web/src/hooks/__tests__/useMediaPlayerResourceUpdate.nearEndClamp.test.tsx`
- `/apps/web/src/utils/anonymousPlaybackStorage.test.ts`
- `packages/playback-core/src/selectItemChapterForTime.test.ts`
- `./Controller/__tests__/`
- `/apps/web/src/test/mediaElementFake.ts`
- `/apps/web/e2e/media-player-cross-device-remote.spec.ts`
- `/apps/web/src/lib/crossDevicePlayback/`

There must be no link whose target is this same file. There must be no `lines 390`, `lines 502`, or `lines 144`.
