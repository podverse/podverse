**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R1, R2, R3, R24, R25, R26, R29, R85

## Runs after

10, 21, 40

## Files

apps/mobile/src/data/repositories/playbackOutbox.ts
apps/mobile/src/data/repositories/playbackOutbox.test.ts
apps/mobile/src/data/repositories/playbackOutboxRepository.ts
apps/mobile/src/playback/PlaybackProvider.tsx

## Tests

Extend `apps/mobile/src/data/repositories/playbackOutbox.test.ts` with the cases under **When a play may reach the account queue**. No API integration test, Playwright spec, or Maestro flow. Plan 21 already covers the server. Do not add a device flow.

## Release scratchpad

## Playing on a free account does not add a queue row

- Surfaces: mobile
- Change: Playback on a free account stays on the phone and does not add a queue or history row. Playing a row the server already has still updates that row. A membership refusal drops the queued playback write and does not stop the audio.
- Who notices: a signed-in person whose Trial or Premium has ended, while they play.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Server contract this plan follows

Plan 21 is the server half. Do not edit `apps/api` or `packages/orm`.

A session without a valid membership may post now-playing and may replay when every event updates or removes a `QueueResource` that is already on that queue, including a history row. An insert returns `403` with `code` `membership_expired` and writes nothing, including no move of the current now-playing row. `update-is-active` stays available. `promote-upcoming` stays available. An API key still requires a valid membership on the whole route.

`queue_history_sync` stays `membership` (plan 10). That key is queue sync, history sync, now-playing handoff, remote playback control, and playback-position sync. The on-device snapshot is plan 40.

## When a play may reach the account queue

Add `shouldSendPlaybackToAccountQueue` in `apps/mobile/src/data/repositories/playbackOutbox.ts`:

```ts
export function shouldSendPlaybackToAccountQueue(input: {
  queueSyncAllowed: boolean;
  resourceAlreadyInQueue: boolean;
}): boolean
```

Return true when `queueSyncAllowed` is true. Return true when `queueSyncAllowed` is false and `resourceAlreadyInQueue` is true. Return false otherwise.

`queueSyncAllowed` is `canUse('queue_history_sync')` once `isTierKnown` is true. While the account snapshot is still null, treat `queueSyncAllowed` as false and do not enqueue. The next meaningful event after the snapshot arrives sends, if the rule above allows it. Do not open a dialog from that wait.

`resourceAlreadyInQueue` is true only when this play started from a stored queue or history row:

- Set a ref true at the start of `playQueueResource` in `PlaybackProvider`. Queue row tap, history row play (plan 42), and `beginLocalQueueHead` / `tryOptimisticNext` when the next resource is already a queue resource all go through that path or must set the same ref.
- Set the ref false at the start of a play that is not a stored row: `startItemPlayback`, `startClipPlayback`, `startSoundbitePlayback`, and `startAddByRssPlayback` when the caller is not `playQueueResource`. An auto-queue advance (`advanceAutoQueue`, `advanceAddByRssFeed`) is not a stored queue row. Set the ref false there.
- Position ticks, pause, seek, and complete keep the ref from the play that started them. Do not clear it on those events.

Do not fetch the network from `writePlaybackEvent` to discover the row. The ref is the signal. A stale ref that posts an insert is handled under **Membership refusal**.

## writePlaybackEvent

Anchor: `const writePlaybackEvent = useCallback` in `PlaybackProvider.tsx`. It already returns false when `statusRef.current !== 'authenticated'`. After that status check, return false before `playbackOutboxRepository.enqueue` when `shouldSendPlaybackToAccountQueue` is false.

The on-device snapshot writer is separate (`writeLastPlaybackSnapshotForTarget`). Do not skip it here. Plan 40 owns sign-in. A skipped server write still leaves the snapshot.

When the function returns false for this reason, do not call `postNowPlayingEvent` and do not call `reqQueueUpdateIsActiveQueue`. A stored-row play still posts, and that post may still claim the active queue. `update-is-active` is allowed. `postNowPlayingEvent` already claims before the now-playing post. Leave that order for a play this rule allows.

Do not call `openGate` from `writePlaybackEvent`. A play is not the renew prompt. Plan 42 opens the dialog on add, reorder, and mark as played.

Leave `useCrossDevicePlayback`. `featureEnabled` already requires `canUse('queue_history_sync')`. The handoff effect in `PlaybackProvider` already returns when `handoffGate !== 'allow'`. Do not edit `apps/mobile/src/playback/crossDevice/`.

`accountPlayback` stays membership on the API. This plan does not call it for a free account, because cross-device stays off.

## Membership refusal

A post that the server treats as an insert returns `403` `membership_expired`. `mapMembershipDenial` in `apps/mobile/src/membership/membershipDenial.ts` is the parser. Use it. Do not open the gate.

In `playbackOutboxRepository.ts`:

- `postNowPlayingEvent`: on that denial, delete the outbox rows for that event's account, queue, and resource, then return false. Do not throw.
- `replayOneQueueBatch`: the `postPlaybackReplay` call throws today and the rows stay, so the next drain retries. On that denial, delete the batch's outbox rows and return `{ deletedRows: rows.length, replayedEvents: 0 }`. Do not throw. Do not write `playback_local_state` for that batch.
- `replayPlannedQueueActions`: the same denial deletes nothing that was not queued, and it does not throw out of the reconcile in a loop. Skip the rest of that push. Reads in `drainAndReconcile` (`fetchRemotePlaybackState`) stay. They are how the queue screen shows rows the server already has.

A refusal is not an error-log entry. `attachSyncLogDetails` runs inside `postPlaybackReplay` before the throw. Catch the denial in `replayOneQueueBatch` after that, and do not rethrow, so the sync job does not record it. Do not add a catalog string.

Audio already started locally. A false return from `writePlaybackEvent` must not pause or clear now-playing.

## Tests

In `playbackOutbox.test.ts`:

- `queueSyncAllowed` true, `resourceAlreadyInQueue` false: send.
- `queueSyncAllowed` true, `resourceAlreadyInQueue` true: send.
- `queueSyncAllowed` false, `resourceAlreadyInQueue` true: send.
- `queueSyncAllowed` false, `resourceAlreadyInQueue` false: do not send.

Do not add a SQLite test for the delete. The repository change is the call to `mapMembershipDenial` plus the delete that the function's true branch already uses for an empty batch.
