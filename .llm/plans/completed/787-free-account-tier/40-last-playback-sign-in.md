**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R1, R2, R3, R28, R29

## Runs after

10

## Files

apps/mobile/src/lib/playback/lastPlaybackSignIn.ts
apps/mobile/src/lib/playback/lastPlaybackSignIn.test.ts
apps/mobile/src/lib/playback/lastPlaybackStorage.ts
apps/mobile/src/playback/PlaybackProvider.tsx

## Tests

Add `apps/mobile/src/lib/playback/lastPlaybackSignIn.test.ts` for the cases under **Sign-in decision**. No API integration test, Playwright spec, or Maestro flow. The decision is a pure function. Do not add a device flow to prove it.

## Release scratchpad

## A free account keeps the on-device resume at sign-in

- Surfaces: mobile
- Change: Signing in to an account that cannot sync the queue leaves the on-device resume in place, and the mini player is not replaced by the account queue. An account that can sync the queue still drops that resume and uses the account queue.
- Who notices: someone who was listening signed out, then signs in to an account whose Trial or Premium has ended.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## What stays on the device

`pv_mobile_last_playback` in `apps/mobile/src/lib/playback/lastPlaybackStorage.ts` is the on-device resume for every person, signed in or not. The snapshot shape does not change. Do not add a field, a version, or a second key. `writeLastPlaybackSnapshotForTarget` in `PlaybackProvider` already writes it during playback for every auth status. Leave that writer.

`playback_local_state` is the account queue's position rows. This plan does not write or clear that table. Plan 41 decides which plays reach it.

Cross-device handoff stays behind `canUse('queue_history_sync')` in `useCrossDevicePlayback`. Do not edit `apps/mobile/src/playback/crossDevice/`.

## Sign-in decision

Add `shouldClearLastPlaybackOnSignIn` and `shouldAdoptAccountQueueHead` in `apps/mobile/src/lib/playback/lastPlaybackSignIn.ts`. Both take `{ queueSyncAllowed: boolean }`.

- `shouldClearLastPlaybackOnSignIn` is true only when `queueSyncAllowed` is true.
- `shouldAdoptAccountQueueHead` is true only when `queueSyncAllowed` is true.

`queueSyncAllowed` is `useAccessTier().canUse('queue_history_sync')` after `isTierKnown` is true. Plan 10 leaves that key at `membership`, so a lapsed account and an account with no valid membership are both false. A valid Trial or Premium is true. While `status === 'authenticated'` and `isTierKnown` is false, the account snapshot has not arrived. Do not clear, and do not adopt. That window is not a free account and not a member.

Rewrite the header comment in `lastPlaybackStorage.ts`. It currently says the snapshot is cleared when someone signs in. State what is true: the snapshot is cleared when the item finishes, and when a signed-in account that can sync the queue signs in. An account that cannot sync the queue keeps the snapshot. Do not mention a plan or a step number.

## Where PlaybackProvider decides

`PlaybackProvider.tsx` is large. Edit only these anchors. Do not read the file end to end.

1. The effect that starts `const previousStatus = previousAuthStatusRef.current` and contains the comment `Sign-in clears any snapshot from a prior anonymous session`. Today, `previousStatus === 'anonymous' && status === 'authenticated'` always calls `clearLastPlaybackSnapshot`, sets `lastPlaybackRestoreSettled`, and calls `adoptQueueHeadWhenPlayerEmpty`.
2. `adoptQueueHeadWhenPlayerEmpty`, at the return `if (primaryQueueIdText === null || activeTargetRef.current !== null)`.
3. The later effect that calls `adoptQueueHeadWhenPlayerEmpty` when `status === 'authenticated' && lastPlaybackRestoreSettled`.

`useAccessTier` is already how screens read the tier. Call it from `PlaybackProvider`. Do not edit `useFeatureGate.ts`.

On `anonymous` → `authenticated`:

- If `isTierKnown` is false, remember that a sign-in is waiting. Do not clear the snapshot. Do not set `lastPlaybackRestoreSettled`. Do not call `adoptQueueHeadWhenPlayerEmpty`.
- If `isTierKnown` and `shouldClearLastPlaybackOnSignIn` is true, keep today's branch: clear the snapshot, set `lastPlaybackRestoreSettled`, reset `queueHeadAdoptAttemptedRef`, and adopt the queue head.
- If `isTierKnown` and `shouldClearLastPlaybackOnSignIn` is false, leave the snapshot. If `activeTargetRef.current` is null, call the existing `restoreFromSnapshot` path with `readLastPlaybackSnapshot`. Do not adopt the queue head.

When the waiting sign-in becomes `isTierKnown`, run that same branch once. A member still clears and adopts. A free account still keeps the snapshot and does not adopt.

`adoptQueueHeadWhenPlayerEmpty` returns immediately unless `shouldAdoptAccountQueueHead` is true. A signed-out caller is unchanged: the existing `status === 'authenticated'` effects are what call it. A free account with an empty player and no snapshot stays empty. They open the queue and tap a row (plan 42). Do not load the server now-playing row into the mini player for them.

Cold start for someone already signed in still restores the snapshot first, then adopts only when `shouldAdoptAccountQueueHead` is true and the player is still empty. That is the current member fallback. Do not clear the snapshot on a cold start. The clear is the sign-in transition only, and only when the account can sync the queue.

A finish still clears the snapshot (`snapshot === 'finished'` in `writeLastPlaybackSnapshotForTarget`, and the complete paths that already call `clearLastPlaybackSnapshot`). Leave those.

## Tests

`lastPlaybackSignIn.test.ts`:

- `queueSyncAllowed` true: clear is true, adopt is true.
- `queueSyncAllowed` false: clear is false, adopt is false.

Do not mount `PlaybackProvider`.
