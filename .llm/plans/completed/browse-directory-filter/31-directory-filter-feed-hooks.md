**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R2, R16, R17, R24, R25

## Runs after

30

## Files

packages/orm/src/services/feed/feedPolicy.ts
packages/orm/src/services/feed/feed.ts
packages/orm/src/services/channel/applyChannelMerge.ts
packages/orm/src/services/channel/channel.ts
packages/orm/src/services/item/item.ts
packages/orm/src/services/liveItem/liveItem.ts
packages/orm/src/services/clip.ts
packages/parser/src/lib/rss/parser.ts
apps/api/src/test/directory-filter-feed-index.integration.test.ts

## Tests

`apps/api/src/test/directory-filter-feed-index.integration.test.ts`, same app harness as `apps/api/src/test/channel-search-title.integration.test.ts` (start the test app, seed a channel with `channel_about` and `feed_policy`). No new route. No Meilisearch process.

- A channel with about, `public_visible` true, and a non-empty title is an upsert on `directory-channels`. The same channel with `public_visible` false is a delete. A channel with no about row is a delete.
- An active item with a title on that channel is an upsert on `directory-items` with `live` false. A `live_item` row flips `live` to true. `item_flag_status_id` other than Active is a delete. A clip with `sharable_status_id` Public, a title, and that public feed is an upsert on `directory-clips`. Unlisted and private clips are deletes.
- Set the fake bridge after `startTestApp`. Startup registers the real bridge and would replace one set earlier. After `setDirectoryFilterIndexBridge` with a fake `apply` that returns `ok`, `ChannelService.update` of the title, then `flushDirectoryFilterPending`, sends one feed note. `FeedService.refreshFeedPolicy` that leaves `public_visible` false flushes a feed note with `wait: true`.
- `ItemService.deleteMany` notes `op: 'delete'` for the item `id_text` and for clip `id_text` values that pointed at those items.
- Replace the bridge with null in `afterEach` via `setDirectoryFilterIndexBridge(null)`.

No Playwright spec and no Maestro flow.

## Release scratchpad

none

The index behavior is the scratchpad entry on plan 30. These hooks do not add a second one.

## Issue

https://github.com/podverse/podverse/issues/474

## What this plan is

The write hooks for feeds, channels, items, livestreams, and clips. Plan 30 owns the note map, the loader, and the engine call. This plan only records notes and flushes at the boundaries below. It does not change list SQL.

Import `noteDirectoryFilter` and `flushDirectoryFilterPending` from `@podverse/orm`. Do not import `@podverse/directory-filter-engine` or `@podverse/directory-filter-index` from orm or parser.

A note does not call Meilisearch. Flush does, when the bridge from plan 30 is registered. Swallow nothing yourself; those two functions already catch. Call them after the product save has committed, not inside an open transaction that might still roll back.

## Feed policy

`FeedPolicyService.recomputePolicy` only records a note. It does not flush. After `policyReadWriteRepo().save` and `recomputePersonsForFeed`, if `saved.public_visible === false`, note `{ kind: 'feed', id: String(feedId), op: 'sync', wait: true }`. If it is true, the same note with `wait: false`.

Flush only after the transaction commits. A flush that uses `AppDataSourceReadWrite` from inside a still-open transaction on another connection will not see the new policy.

- `FeedService.refreshFeedPolicy`: flush after its transaction resolves.
- `FeedService.applyFeedModerationChanges`: flush only in the branch that opens `AppDataSourceReadWrite.transaction`, after that transaction resolves. When `params.manager` is set, do not flush. The caller's transaction has not committed.
- `verifyAndApplyDuplicateMerges` in `applyChannelMerge.ts`: flush after the transaction that calls `applyMerge` (the one that runs `setFeedLifecycleState` with a manager). That re-read sees merged and archived items written with raw SQL, which never calls `ItemService`.
- `revertChannelMerge`: flush after its transaction resolves.

`setFeedLifecycleState` without a manager (the archiver) commits inside `applyFeedModerationChanges`, so that flush is enough. The parser `finally` covers the direct `recomputePolicy` call near the start of `parseRSSFeedAndSaveToDatabase`.

`setCondition` does not recompute the policy row. Do not note there.

## Channel and item edits

`ChannelService.update`: after a successful save, note the channel's `feed_id` as `{ kind: 'feed', op: 'sync', wait: false }`. Do not flush inside `update`. A parse updates the channel and then many items; one flush at the end sends one feed sync.

`ChannelService.getOrCreateByFeed`: note that feed only on the branch that inserts a channel. A found row notes nothing.

`ItemService.update`, `updateFlagStatus`, and `updateManyFlagStatus`: after the save, note each distinct parent feed with `wait: false`. Do not flush. Resolve feed ids with one parameterized query (`item` joined to `channel`) when the channel relation is not loaded. `item.channel_id` is an integer column.

`ItemService.deleteMany`: a feed `sync` re-reads remaining items, so a removed item would stay in `directory-items`. Before `manager.delete`, select each item's `id_text`, its channel's `feed_id`, and the `id_text` of clips whose `item_id` is in the set. After the transaction commits, note:

- `{ kind: 'feed', id: String(feedId), op: 'sync', wait: false }` for each distinct feed, so the channel and the items that remain are refreshed
- `{ kind: 'item', id: itemIdText, op: 'delete', wait: false }` for each removed item
- `{ kind: 'clip', id: clipIdText, op: 'delete', wait: false }` for each of those clips. They keep a snapshot and lose `item_id`, so the feed re-read will not see them

`kind: 'item'` with `op: 'delete'` is the arm plan 30 already defined. Do not add a kind and do not edit the loader.

Flush at the end of `deleteMany`, after the transaction commits. During a parse that flush also sends notes already pending, and `finally` syncs again. That extra sync is fine.

Do not change `getMany` or any other list method in `item.ts` or `channel.ts`.

## Live items

`LiveItemService.update`: after the save, note the parent feed `wait: false`. Do not flush. Do not note in `markEndedByItemIds`. Ending a live item leaves the `live_item` row in place, so `live` stays true. Area D drops ids that fail `getManyUpcomingLiveItems`.

## Clips

Clip privacy is the clip's own `sharable_status_id` plus the parent feed. Feed sync already refreshes clips on that feed. These hooks cover a clip edit that does not re-parse the feed.

`ClipService.create`: if `dto.sharable_status_id` is Public, note `{ kind: 'clip', id: saved.id_text, op: 'sync', wait: false }` and flush. If it is not Public, do not note. A new private clip has no document.

`ClipService.update`: the method loads `clip` before `_update`. Remember whether that row was indexable (Public, `item_id` not null, title non-empty after trim). Both `_update` return paths (the source-removed branch and the full branch) go through one helper after a successful save. Note `{ kind: 'clip', id, op: 'sync', wait: false }` when the saved row is Public with an item and a non-empty title. Note `{ kind: 'clip', id, op: 'sync', wait: true }` when the previous row was indexable and the saved row is not. When neither is true, do not note. Flush after the note.

`ClipService.delete`: load the clip first. If it was Public, note `{ kind: 'clip', id: clip_id_text, op: 'delete', wait: true }` after `_delete` returns, then flush. If it was not Public, do not note.

Do not change `getManyPublic` or the other list methods.

## Parser

`parseRSSFeedAndSaveToDatabase` in `packages/parser/src/lib/rss/parser.ts`:

- Do not flush after the early `recomputePolicy` call. The note stays pending until items are saved.
- In the `finally` block, after the feed log and lock updates, call `flushDirectoryFilterPending` when `feed?.id` is set. That includes the lock-loser and the failure paths. A second flush with an empty map returns. This is what publishes item and channel notes recorded during the parse, and person notes plan 33 records into the same map.

A successful parse therefore syncs the feed twice when `refreshFeedPolicy` flushes before items are written, and `finally` flushes again after them. Keep both. The second one is the one that includes the items.

## Tests and list SQL

Area D adds the column match to `ChannelService.getMany`, `ItemService.getMany`, and `ClipService.getManyPublic`. Leave those methods as they are. Keep every note and flush this plan adds.

## Do not

- Do not edit the engine client, env, infra, API controllers, or list SQL.
- Do not wait inside `ItemService.update` or `ChannelService.update`.
- Do not note `markEndedByItemIds`.
