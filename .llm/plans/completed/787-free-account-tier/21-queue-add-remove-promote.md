**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R32, R33, R85

## Runs after

none

## Files

apps/api/src/lib/auth/index.ts
apps/api/src/controllers/queue/queuePlaybackMembership.ts
apps/api/src/controllers/queue/queueResource.ts
apps/api/src/controllers/queue/queueResourceClip.ts
apps/api/src/controllers/queue/queueResourceItem.ts
apps/api/src/controllers/queue/queueResourceItemAddByRSS.ts
apps/api/src/controllers/queue/queueResourceItemSoundbite.ts
packages/orm/src/services/queue/queueResource.ts
apps/api/src/test/queue.test.ts
packages/orm/src/services/queue/queueResource.playbackCreate.test.ts

## Tests

Update `apps/api/src/test/queue.test.ts` and add `packages/orm/src/services/queue/queueResource.playbackCreate.test.ts`. No Playwright spec or Maestro flow. Leave `packages/orm/src/services/queue/queueResource.playback.test.ts` as it is. That file stubs the write helper, so the create-guard tests belong in the new file, which runs the real helper.

## Release scratchpad

## Playing a saved queue row stays available after membership ends

- Surfaces: api
- Change: A session can post now-playing for a clip, item, soundbite, or Add by RSS item, and can replay playback events, when that row is already in the queue, even when the membership is no longer valid. A post or replay that would insert a row returns the existing membership-expired 403 and writes nothing: no new row, and no move of another row. A session with a valid membership can still insert through those routes. Switching the active queue stays available. Adding a row through the add routes still requires a valid membership. An API key still requires a valid membership on the whole route.
- Who notices: a signed-in person whose Trial or Premium has ended, when they play or replay a queue or history row the server already has, or when they try to add one through now-playing or replay.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Create versus an existing row

A session with a valid membership keeps today's insert on now-playing and on playback replay. A session without a valid membership may update or remove a `QueueResource` that is already on that queue, including a history row. A call that would insert returns 403 and writes nothing.

The 403 body is the one `sendMembershipExpired` already sends: `code` `membership_expired`, `i18nKey` `membership.membership_expired`, and the same `message` and `renewPath`. Export `sendMembershipExpired` from `apps/api/src/lib/auth/index.ts`. Leave `passesAccountGates` and `verifyApiKeyAndMembership` as they are. An API key still enforces membership before the handler runs.

`skipMembershipStatus: true` does not load `account_membership_status`. After `verifyQueueOwnership` succeeds, load the account with `AccountService.get` and relation `account_membership_status`, then `hasValidMembership` from `@podverse/helpers`. Pass that boolean into the service as `allowCreate`. A missing account row is the existing server error, not the membership 403.

Put the load and the `instanceof` response in `apps/api/src/controllers/queue/queuePlaybackMembership.ts`. The five handlers below call it. Leave `apiKeyAccess` as it is (`queue` / `create` on now-playing, `queue` / `update` on replay).

Set `skipMembershipStatus: true` on:

- `QueueResourceClipController.addClipToNowPlaying`
- `QueueResourceItemController.addItemToNowPlaying`
- `QueueResourceItemAddByRSSController.addItemAddByRSSToNowPlaying`
- `QueueResourceItemSoundbiteController.addItemSoundbiteToNowPlaying`
- `QueueResourceController.replayPlaybackEvents`

In `packages/orm/src/services/queue/queueResource.ts`, thread `allowCreate` (default `true`) from those public methods through `addResourceToNowPlaying`, `_addResourceToNowPlayingTransactional`, `addItemAddByRSSToNowPlaying`, `_addItemAddByRSSToNowPlayingTransactional`, and `replayPlaybackEvents` into `applyLinkedPlaybackWriteTransactional` and `applyAddByRssPlaybackWriteTransactional`.

Add routes (`next`, `last`, `between`, `history`) keep `allowCreate` at the default and keep `skipMembershipStatus: false`. They still insert for a member and still return the membership 403 from the gate when the membership is missing.

Inside both write helpers, after the stale return and the removed-zone return, a missing row means this write would insert. When `allowCreate` is false, throw `QueuePlaybackCreateRequiresMembershipError` before list-position work. That throw is before `listPositionClaimingNowPlaying`, so a refused insert does not move the current now-playing row and does not set `is_active_queue`. Export the error class from this file. The package index already re-exports the file.

These are not inserts. Leave them on the existing path, including when `allowCreate` is false:

- A row already stored for that clip, item, soundbite, or Add by RSS hash. `findAddByRssQueueResource` is the Add by RSS lookup. Any list position counts, including history.
- Updating that row, including moving it to now-playing, which may move a different existing now-playing row to history.
- A stale write that saves nothing.
- Zone `removed` when no row exists (no delete).
- A replay event whose catalog id is missing (`getByIdText` returns null). The batch continues and inserts nothing for that event.

`replayPlaybackEvents` already runs one transaction. If any event would insert and `allowCreate` is false, throw inside that transaction so earlier saves in the batch roll back. The response is the membership 403 and the batch writes nothing. Leave the request schema as it is, including the empty-batch 400. Leave the batch-limit error as it is.

`QueueController.updateIsActiveQueue` stays `skipMembershipStatus: true`. Leave the handler.

`promoteFirstUpcomingToNowPlaying` stays `skipMembershipStatus: true`. It moves an existing upcoming row or returns the current now-playing row. It does not insert.

## Flags that stay

Leave `skipMembershipStatus` as it is on every handler other than the five named above.

Add stays membership. The route is an add even when the service moves a row that is already in the queue: `addClipToQueueNext`, `addClipToQueueLast`, `addClipToQueueBetween`, `addClipToHistory`, and the same next/last/between/history handlers for item, Add by RSS, and soundbite.

Remove stays available: `removeClipFromQueue`, `removeItemFromQueue`, `removeItemAddByRSSFromQueue`, `removeItemSoundbiteFromQueue`.

Reads stay available: `QueueController.getAllPrivate`, `getAllByAccountAbridged`, `getNowPlayingByQueueIdText`, `getAllUpcomingByQueueIdText`, `getHistoryResourcesByQueueIdText`.

`accountQueueHistoryLimitNotice` is not a queue-router write. Leave it.

## Tests

`queue.test.ts` builds a member in `buildDefaultAccountForQueueTests`. For an expired session, set `membership_expires_at` in the past with `mockImplementation` for the whole example, so every `AccountService.get` in that example sees it. `mockResolvedValueOnce` is consumed by the auth load and would hide the handler's second load.

- Each add route, with the body the member success case already sends: status `403`, `code` `membership_expired`, and that route's service mock not called.
- Each delete route: the status the member case already expects, and the remove mock called.
- `POST /:queue_id_text/resources/promote-upcoming`: the status the member case already expects, and `qrPromoteUpcomingMock` called.
- The five read routes: `200`.
- `POST /:queue_id_text/update-is-active` with `{ is_active_queue: true }` and an expired session: `200`, and `queueUpdateIsActiveMock` called.
- Each of the four now-playing routes, expired session, service mock resolves: the member success status, and the now-playing mock called with `allowCreate` false.
- Each of the four now-playing routes, expired session, service mock throws `QueuePlaybackCreateRequiresMembershipError`: `403`, `code` `membership_expired`, `i18nKey` `membership.membership_expired`.
- Item now-playing, member session: `201`, and `addItemToNowPlaying` called with `allowCreate` true.
- Replay, member session: keep `returns 200 and forwards normalized replay payload`, and expect `allowCreate` true on that call.
- Replay, expired session, mock resolves: `200`, and `replayPlaybackEvents` called with `allowCreate` false.
- Replay, expired session, mock throws `QueuePlaybackCreateRequiresMembershipError`: `403`, `code` `membership_expired`.

In `queueResource.playbackCreate.test.ts`, run the real write helpers with a fake manager whose transaction keeps saves only when the callback resolves:

- Missing linked row, `allowCreate` false: throws `QueuePlaybackCreateRequiresMembershipError`, and `create`, `save`, and `delete` are not called.
- Existing linked row, including a negative history `list_position`, `allowCreate` false: `save` is called, `create` is not.
- Missing linked row, `allowCreate` true: `create` still runs.
- The same three cases for an Add by RSS hash, using the existing hash lookup.
- Replay of two events, `allowCreate` false: the first updates an existing row, the second would insert. The call throws, and the first save is not kept.
- Replay of `queue_remove` for a missing row, `allowCreate` false: no throw and no `create`.
