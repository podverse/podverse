**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# RSS archive pages

Make `docs/RSS-ARCHIVE-DELETE-LIFECYCLE.md` describe the archive and delete code that exists. Delete `docs/RSS-ARCHIVE-DELETE-FLAWS-AND-RECOMMENDATIONS.md`. That second page restates the lifecycle page, and the parts that do not restate it are either stale or product proposals this set does not implement.

Do not change parser, archiver, or worker code. Do not add a replacement recommendations page, a severity table, or remediation options.

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- docs/RSS-ARCHIVE-DELETE-LIFECYCLE.md
- docs/RSS-ARCHIVE-DELETE-FLAWS-AND-RECOMMENDATIONS.md

## Tests

none

## Release scratchpad

none

## Issue

none

Do not open a GitHub issue. Queue rows are not a keep reason, and takedown snapshots clip and playlist rows before deleting items. Both are what `packages/orm/src/services/archiver.ts` does. `PendingDelete` has no writer. None of those is a docs edit, and none is a change this set should file.

## Delete the flaws page

Delete `docs/RSS-ARCHIVE-DELETE-FLAWS-AND-RECOMMENDATIONS.md`.

In the lifecycle page, delete `## Related Follow-Up` and its link to that file. The only markdown link to the flaws page is that section.

## Feed lifecycle, not a flag enum

`FeedFlagStatusStatusEnum` is not in the repo. There is no `AlwaysParse` lifecycle value and no lifecycle value named Spam.

Feed lifecycle keys are `FeedLifecycleStateKeyEnum` in `packages/orm/src/entities/feed/feedLifecycleStateType.ts`:

- `active`
- `pending_archive`
- `archived`
- `merged`
- `takedown`

Spam is a feed condition, `FeedConditionTypeKeyEnum` in `packages/orm/src/entities/feed/feedConditionType.ts`: `spam_detected` and `spam_permitted`.

Replace `### Feed statuses` and every sentence that says `feed_flag_status` with this model. Item statuses stay. `ItemFlagStatusStatusEnum` in `packages/orm/src/entities/item/itemFlagStatus.ts` is still Active = 1, PendingArchive = 2, Archived = 3, PendingDelete = 4.

## Who changes status

Rewrite the feed rows of `## Who Changes Statuses`. Keep the item rows that cite `packages/parser/src/lib/rss/item/item.ts` and `packages/parser/src/lib/rss/liveItem/liveItem.ts`. Those files still set item `PendingArchive`.

Use these feed facts:

- An admin sets lifecycle through the management API, including `pending_archive`.
- Dead-feed retire apply also sets `pending_archive`. In `apps/workers/src/commands/podcastIndex/deadFeeds/flagAndMerge.ts`, `retireDeadFeeds` calls `setFeedLifecycleState` with `FeedLifecycleStateKeyEnum.PendingArchive`, reason key `podcast_index_dead`, and source `System`, and only when retire mode is `apply`. `dry_run` retires nothing. Duplicate merge apply sets `merged`, not `pending_archive`. Delete the sentence that says a Podcast Index duplicate is not sent to pending archive.
- `processPendingArchiveFeeds` sets the feed to `archived` and clears `last_parsed_file_hash` (`ArchiverService` in `packages/orm/src/services/archiver.ts`).
- Parser spam handling does not set a lifecycle state. `checkIfSpamFeed` in `packages/orm/src/lib/feedSpamThresholds.ts` compares item, live-item, and remote-item counts with the default limit 10,000 or the spam-permitted limit 100,000. `feed.spam_item_limit_override` replaces both limits when it is set (`resolveSpamFeedItemThresholds`). Over the limit, `parseRSSFeedAndSaveToDatabase` in `packages/parser/src/lib/rss/parser.ts` sets condition `spam_detected` and aborts that parse. Under the limit, it clears `spam_detected`.
- `spam_detected` without `spam_permitted` sets `parse_allowed` false. Both together leave parse allowed. That is `computeEffectivePolicyFromConditionKeys` in `packages/orm/src/lib/feedEffectivePolicyComputed.ts`. Do not document oversized, manual block, or the other conditions on this page.
- `processSpamFeeds` selects feeds whose lifecycle is `active`, with `spam_detected` active, `spam_permitted` inactive, and at least one `Active` or `PendingArchive` item. It runs the same item retention as other archive passes and does not change the feed lifecycle.

## Parse gate

Replace `checkIfFeedFlagStatusShouldParse`. That function is gone.

The gate is `shouldAttemptFeedParseFromLifecycleAndPolicy` in `packages/orm/src/lib/feedLifecycleState.ts`. The parser calls it through `assertLifecycleAndPolicyAllowParse` in `packages/parser/src/lib/rss/parser.ts`.

`pending_archive`, `archived`, `merged`, and `takedown` are not parsed. Any other lifecycle state is parsed only when `feed_policy.parse_allowed` is true (a missing policy counts as allowed).

## What a kept item is

`itemRetainedByReferenceSql` in `packages/orm/src/services/archiver.ts` keeps an item when any of these exist:

- a `clip` row
- a `playlist_resource` row on the item
- a `playlist_resource` row on a soundbite of the item
- an `item_merge_map` row whose `from_item_id` or `to_item_id` is the item

A queue row is not a keep reason. `processItems` uses the same three checks (clip, playlist including soundbite, merge map).

Say that wherever the page says retention is only `Clip` and `PlaylistResource`, including the quick summary, `processItems`, and `## Retention Decision Matrix`. Name the functions in the matrix. Do not number steps there. The old matrix says "step 3" and "step 5", which do not match `archiveAll`.

`deleteArchivedItemsWithoutClipOrPlaylist` hard-deletes `Archived` items that fail `itemRetainedByReferenceSql`, in batches.

## archiveAll order

Replace the numbered `archiveAll` list with the order in `ArchiverService.archiveAll`:

1. `processPendingArchiveFeeds` — at most `PENDING_ARCHIVE_MAX_FEEDS_PER_RUN` (1000) feeds in `pending_archive` that have a channel. Items with a retention reference become `Archived`. Other `Active` or `PendingArchive` items are deleted. The feed then becomes `archived` and `last_parsed_file_hash` is cleared. A feed with no items still becomes `archived`.
2. `processSpamFeeds` — as in the status section above. Lifecycle stays `active`.
3. `processPendingArchiveItems` — `PendingArchive` items, same retention, via `processItems`.
4. `deleteArchivedItemsWithoutClipOrPlaylist`
5. `slimArchivedItems` then `slimArchivedChannels` in `packages/orm/src/services/archivedSlimming.ts`. Archived items lose the detail tables in `ARCHIVED_ITEM_DETAIL_DELETE_TABLES`, unreferenced soundbites, and long descriptions (replaced with a preview). Archived channels lose `CHANNEL_DETAIL_DELETE_QUERIES` and get the same description preview. Caps: `ARCHIVED_SLIM_MAX_ITEMS_PER_RUN` 20,000 and `ARCHIVED_SLIM_MAX_CHANNELS_PER_RUN` 200. Identity rows (`channel_about`, `channel_description`, `channel_image`) stay on an archived channel.
6. `convertArchivedShowFollows` in `packages/orm/src/services/archivedFollowConversion.ts`. For an archived channel whose `follow_conversion_status` is null, a reachable feed URL moves eligible followers to Add by RSS. Caps and retry: `FOLLOW_CONVERSION_MAX_CHANNELS_PER_RUN` 100, `FOLLOW_CONVERSION_MAX_ATTEMPTS` 3, `FOLLOW_CONVERSION_RETRY_HOURS` 24.
7. `endSettledDirectoryFollows` in the same file. After conversion has settled (`converted`, `unreachable`, or `no_followers`), remaining `account_following_channel` rows are deleted and each ended follow gets a `left_directory` content log.
8. `removeAllItemsForTakedownFeeds` — feeds in `takedown`. Per feed, one transaction: `captureRemovedReferences` writes a snapshot onto clip and playlist rows and leaves those rows, `recordTakenDownContentLog` writes the taken-down content log, `item_merge_map` rows for those items are deleted, items are deleted, then `CHANNEL_DETAIL_DELETE_QUERIES` and `CHANNEL_IDENTITY_DELETE_QUERIES` run. The feed row and the channel row remain. About, description, and image rows do not. Align the takedown paragraph's table list with those two query arrays. Do not keep a table name that is not in them.
9. `deleteEmptyRemovedShows` in `packages/orm/src/services/archivedChannelCleanup.ts`. Deletes up to `EMPTY_SHOW_DELETE_MAX_PER_RUN` (200) channels whose feed is `takedown`, or `archived` after follow conversion has a status, and that have no items and no `channel_merge` row. The feed row stays.
10. `pruneNonActiveItemBackedQueueResourceRows` in `packages/orm/src/services/queue/queueResourceActiveItemFilter.ts`.

Keep the existing sentence that queue list reads filter to `Active` items and add-by-RSS rows, if it still matches that filter file. Do not make the queue a keep reason.

## Diagrams

Delete these three mermaid diagrams. They skip spam, the merge-map keep, slimming, follow conversion, and the queue prune, so they contradict the list above:

- `## Diagram: Feed/Item State Transitions`
- `## Diagram: Sequence From Parse To Archive`
- `## Diagram: Dependency-Based Item Outcome`

Do not draw replacements. The numbered list is the reference.

## Known special cases

Delete the sentence that says the archiver has a TODO for post-archive dependency rechecks. `packages/orm/src/services/archiver.ts` has no TODO. The recheck is `deleteArchivedItemsWithoutClipOrPlaylist`.

Keep the `PendingDelete` sentence. No app writer sets it. The enum and the DTO in `packages/helpers/src/dtos/item/itemFlagStatus.ts` still name it.

Keep the `rss-slow` sentence. `mqRSSRunParser` in `packages/mq/src/functions/mq/rss/runParser.ts` still enqueues `remoteItemsToParse` to `rss-slow`.

## Two sentences in the cron and dedup sections

Leave the recent-feeds cursor and gap-sweep prose, the worker deployment list, and the duplicate-merge essay (journal, revert, `needs_review`).

Fix only this false exit condition, in both the cron bullet for `worker-dead-feeds-merge` and the dedup section: the command returns before the CSV download only when `PODCAST_INDEX_DUPLICATE_MERGE_MODE` and `PODCAST_INDEX_DEAD_FEED_RETIRE_MODE` are both `off`. Merge mode `off` alone still downloads when retire mode is not `off`.

Add one short paragraph to the dedup section for retire mode, using the facts in the status section above. Do not retell the merge essay. Schedules stay as they are: recent feeds `*/5 * * * *`, archive-all `0 6,18 * * *`, dead-feed job `15 * * * *`. Those match the cron manifests.

## Links

After the flaws section is gone, this page has no markdown link to retarget. Source paths in the prose are code paths. Do not add links into `.cursor/` or `docs/proposals/`.

## Moves

- `docs/RSS-ARCHIVE-DELETE-FLAWS-AND-RECOMMENDATIONS.md` → deleted, no successor
- `docs/RSS-ARCHIVE-DELETE-LIFECYCLE.md` stays at that path
