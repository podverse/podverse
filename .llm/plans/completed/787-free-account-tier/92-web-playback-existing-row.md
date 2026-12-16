**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R1, R2, R3, R37

## Runs after

10, 21

## Files

apps/web/src/lib/queue/queuePlaybackWrite.ts
apps/web/src/lib/queue/queuePlaybackWrite.test.ts
apps/web/src/hooks/useQueueResourceUpdateNowPlaying.tsx
apps/web/src/hooks/__tests__/useQueueResourceUpdateNowPlaying.test.tsx
apps/web/src/hooks/useQueueResourceMoveNowPlayingToHistory.tsx
apps/web/src/hooks/__tests__/useQueueResourceMoveNowPlayingToHistory.test.tsx
apps/web/src/hooks/useAddByRSSPositionSave.tsx
apps/web/src/hooks/__tests__/useAddByRSSPositionSave.test.tsx
apps/web/src/hooks/usePlayAddByRSS.tsx
apps/web/src/hooks/__tests__/usePlayAddByRSS.test.tsx
apps/web/src/lib/queue/optimisticQueueLeave.ts
apps/web/src/hooks/useOptimisticQueueLeave.ts
apps/web/src/hooks/useMediaPlayerControllerQueueHeadLoading.ts
apps/web/e2e/queue-playback-lapsed.spec.ts

## Tests

Add `queuePlaybackWrite.test.ts` for the cases under **Which write**. Extend the four hook tests named above so a member still posts and a denied sync does not insert. Add `apps/web/e2e/queue-playback-lapsed.spec.ts`. No API integration test. No Maestro flow. Do not edit `apps/api`. Plan 21 already covers the server.

## Release scratchpad

## Playing on the website does not add a queue row after membership ends

- Surfaces: web
- Change: Playback for a signed-in account that cannot sync the queue stays in the browser when that episode, clip, soundbite, or Add by RSS item is not already a queue or history row. Playing a row the server already has still updates that row. Finishing or skipping does not call the add-to-history routes. A membership refusal on a now-playing post does not stop the audio and does not open a dialog. A member still writes the queue the way they do today.
- Who notices: a signed-in person whose Trial or Premium has ended, when they play something on the website.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Which write

Plan 21: a session without a valid membership may post now-playing when that row is already in the queue, including a history row. An insert returns 403 and writes nothing. Add routes, including add-to-history and add-next, stay membership even when the row already exists. `update-is-active` stays available. `queue_history_sync` stays `membership` (plan 10). That key is queue sync, history sync, now-playing handoff, remote playback control, and playback-position sync.

Add `queuePlaybackWrite` and `queueResourceAlreadyStored` in `apps/web/src/lib/queue/queuePlaybackWrite.ts`.

```ts
export type QueuePlaybackWrite = 'member_server' | 'stored_row_server' | 'local_only';

export function queuePlaybackWrite(input: {
  queueSyncAllowed: boolean;
  resourceAlreadyStored: boolean;
}): QueuePlaybackWrite
```

- `queueSyncAllowed` true: `member_server`.
- `queueSyncAllowed` false and `resourceAlreadyStored` true: `stored_row_server`.
- `queueSyncAllowed` false and `resourceAlreadyStored` false: `local_only`.

`queueSyncAllowed` is `evaluateFeature('queue_history_sync').allowed`. Read it into a ref in each hook that writes, the same way those hooks already ref `loggedInAccount`. Do not call `blockUnlessFeature` and do not open a dialog from a playback write. Plan 91 owns the tap dialog.

`queueResourceAlreadyStored` reads `QueueResourcesAbridgedIndex`. The account abridged load (`GET /queue/resources/all-by-account-abridged`) has no list-position filter, so a history row is a key in that index. Match the post the hook would send, in that order: clip id in `clips`, else soundbite id in `item_soundbites`, else item id in `items`, else Add by RSS hash in `add_by_rss_resource_datas`. A present key is stored. The completed flag does not matter.

`queuePlaybackWrite.test.ts`:

- Sync allowed, stored or not: `member_server`.
- Sync denied, key present: `stored_row_server`.
- Sync denied, key absent: `local_only`.
- Clip id wins over item id when both are passed.
- Add by RSS hash uses `add_by_rss_resource_datas`.

## Now playing

Anchor: `useQueueResourcesUpdateNowPlaying`, the callback that already returns when the event is not meaningful.

- `member_server`: keep today's signed-in branch, including `writePlaybackHandoffLocalState`, `reqQueueUpdateIsActiveQueue`, and the now-playing post. A signed-in member with no queue for that medium still returns without the anonymous snapshot.
- `stored_row_server`: post now-playing and call `reqQueueUpdateIsActiveQueue`. Do not call `writePlaybackHandoffLocalState`. On success, return. When `parseMembershipGateError` from `@podverse/helpers-requests` returns non-null, swallow it and fall through to the local snapshot. Do not toast. Any other rejection still propagates.
- `local_only`: do not post, do not call `reqQueueUpdateIsActiveQueue`, and do not write handoff state. Run the signed-out tail that is already in this hook: `buildQueueResourceAbridgedUpdatesFromNowPlayingLike`, `setQueueResourcesAbridgedIndex`, and `writeAnonymousPlaybackSnapshotFromPlayerState` when cookie consent already allows it. A signed-in free account uses that tail. Do not add a second snapshot store.

Leave `crossDevicePlaybackStore.isLocalPlaybackWriteAllowed` as the first return. Do not edit `apps/web/src/contexts/CrossDevicePlayback.tsx`. A membership 403 on check-in already stops later check-ins.

`useQueueResourceUpdateNowPlaying.test.tsx` mocks `loggedInAccount` as `{ id: 1 }`, which `deriveMembershipState` treats as signed in and not a member. Give every existing case that expects a now-playing POST a membership `deriveMembershipState` treats as valid: `account_membership_status.account_membership_id` 2 and `membership_expires_at` in the future. Add one case with that expiry in the past, an empty abridged index, and assert the now-playing methods are not called. Add one case with that past expiry and the item id present in the index, and assert `reqQueueResourceItemAddNowPlaying` is called and `writePlaybackHandoffLocalState` is not.

## Add to history

These posts use add routes. When `queueSyncAllowed` is false, return before the request. Do not mark the row played in memory. Do not open a dialog.

- `useQueueResourcesMoveNowPlayingToHistory`: the three `*AddHistory` calls.
- `useAddByRSSPositionSave` `handleEnded` and `handleClose`: the Add by RSS history calls. `savePosition` posts now-playing. Use `queuePlaybackWrite` for that post. `local_only` skips it. Add by RSS has no anonymous snapshot kind. Do not invent one. `stored_row_server` still posts now-playing. `member_server` keeps today's post.
- `retireEndedQueueHeadItem` in `useMediaPlayerControllerQueueHeadLoading.ts`. That file is large. Edit only this function. When sync is denied, return before `reqQueueResourceItemAddHistory`. Do not clear `queueHeadAdoptedWithoutListenRef` on that return. Leave the head in place.

`usePlayAddByRSS`: the player state updates stay where they are, before the async now-playing post. The position GETs stay. They are reads. Before `reqQueueResourceItemAddByRSSAddNowPlaying`, apply `queuePlaybackWrite`. `local_only` returns without that post. `stored_row_server` and `member_server` post. The existing test account is `{ id: 1 }`. Give the cases that expect a post the valid membership shape above. Add a denied-sync case with the hash absent from the index: the player still starts, and the now-playing POST is not called.

## Skip and next

`optimisticQueueLeave.ts` `postZone` posts now-playing, history, or add-next for a row already in the leave session. Those now-playing posts are stored rows. Keep them when sync is denied. History and add-next are add routes. When sync is denied, mark that write posted without a request so the drain does not retry it, and do not call the API.

`queueSyncAllowed` lives on the leave session. `useOptimisticQueueLeave` sets it during render from `evaluateFeature('queue_history_sync').allowed`, not from a later effect. Until that setter runs, the session value is false, so an early skip cannot insert.

## Existing hook tests

`useQueueResourceMoveNowPlayingToHistory.test.tsx` and `useAddByRSSPositionSave.test.tsx` expect history posts. Point those fixtures at a valid membership, and add a past-expiry case that does not call `*AddHistory`.

## Playwright

`queue-playback-lapsed.spec.ts`. Copy `login` from `settings-developer.spec.ts`. Do not paste a password into a new line. Open `/episode/e2ePodResume03` as `e2e-api-keys-expired@example.com`.

The real account has no queue, and a missing queue would hide a bad post. Before navigation, fulfill GET `**/api/v2/queue/all-for-account/private` with one queue: `id_text` `e2eQLapsed1`, `medium_id` `MediumEnum.AV`, `is_active_queue` true. Fulfill GET `**/api/v2/queue/resources/all-by-account-abridged` with empty `items`, `clips`, `item_soundbites`, and `add_by_rss_resource_datas`. Fulfill GET now-playing with `null` and GET upcoming-all with `[]`.

Count POST `**/api/v2/queue/*/item/*/now-playing` and POST `**/api/v2/queue/*/item/*/history`. Click the episode header play button (`PlayButtonLarge`), not the more-menu Play and not Queue Next. Both counts stay 0. Do not assert audio. `capturePageLoad` after the click, with the play button as `scrollToElement`.

Do not add a stored-row browser case. The unit test covers `stored_row_server`.

## Out of this plan

Do not edit queue or history pages, `useQueueAddWithGate.ts`, `modalForMembership403.tsx`, or string catalogs. A tap that adds a row is plan 91.
