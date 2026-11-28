# RSS Archive/Delete Lifecycle

This document explains how Podverse handles archiving and deletion of RSS-derived data for `Feed`,
`Channel`, `Item`, and related records. It focuses on implemented behavior in code and manifests.

## Quick Summary

- RSS ingestion updates feeds, channels, and items through parser workers, not API controllers.
- Removed RSS items are first marked `PendingArchive`, not immediately deleted.
- `archiveAll` archives or deletes items, slims archived rows, converts follows, removes takedown
  items, deletes empty removed shows, and prunes queues. The numbered list below is the order.
- `itemRetainedByReferenceSql` keeps an item that has a `clip`, a `playlist_resource` on the item
  or on one of its soundbites, or an `item_merge_map` row. A queue row is not a keep reason.
- `deleteArchivedItemsWithoutClipOrPlaylist` hard-deletes `Archived` items that fail that check.
- User queues list only `item` rows in `item_flag_status` `Active`, or add-by-RSS rows.
  `QueueResourceService` list, history, and now-playing reads filter to that.
  `pruneNonActiveItemBackedQueueResourceRows` deletes item-backed `queue_resource` rows whose
  resolved `item` is not `Active`, including retained `Archived` items.
- Spam is the condition `spam_detected`, not a lifecycle state. `processSpamFeeds` keeps the feed
  `active` and uses the same item retention as other archive passes.
- Takedown snapshots clip and playlist rows, then deletes the items. The feed row and the channel
  row remain.

## Scope And Terms

- Feed lifecycle is `FeedLifecycleStateKeyEnum` on `feed_lifecycle_state`.
- `Channel` is 1:1 with `Feed` and does not have its own archive status table.
- `Item` has its own status (`item_flag_status`) and can be archived or deleted.
- Add-by-RSS feeds without `podcast_index_id` are not persisted like indexed feeds.

Source files:

- `packages/orm/src/entities/feed/feed.ts`
- `packages/orm/src/entities/feed/feedLifecycleStateType.ts`
- `packages/orm/src/entities/feed/feedConditionType.ts`
- `packages/orm/src/entities/channel/channel.ts`
- `packages/orm/src/entities/item/item.ts`
- `packages/parser/src/lib/rss/parser.ts`

## Status Models

### Feed lifecycle

Keys are `FeedLifecycleStateKeyEnum` in `packages/orm/src/entities/feed/feedLifecycleStateType.ts`:

- `active`
- `pending_archive`
- `archived`
- `merged`
- `takedown`

There is no `AlwaysParse` lifecycle value and no lifecycle value named Spam.

Source: `packages/orm/src/entities/feed/feedLifecycleStateType.ts`.

### Spam conditions

Spam is a feed condition, `FeedConditionTypeKeyEnum` in
`packages/orm/src/entities/feed/feedConditionType.ts`: `spam_detected` and `spam_permitted`.

### Item statuses

Defined in `ItemFlagStatusStatusEnum`:

- `Active = 1`
- `PendingArchive = 2`
- `Archived = 3`
- `PendingDelete = 4`

Sources:

- `packages/orm/src/entities/item/itemFlagStatus.ts`
- `packages/helpers/src/dtos/item/itemFlagStatus.ts`

## Who Changes Statuses

| Status change                        | Writer                                                                                             | Trigger                                                                                                                                                          |
| ------------------------------------ | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Feed -> `pending_archive`            | `apps/management-api/src/routes/feeds.ts`                                                          | An admin sets lifecycle through the management API, including `pending_archive`.                                                                                 |
| Feed -> `pending_archive`            | `retireDeadFeeds` in `apps/workers/src/commands/podcastIndex/deadFeeds/flagAndMerge.ts`            | Retire mode `apply` calls `setFeedLifecycleState` with `PendingArchive`, reason key `podcast_index_dead`, and source `System`. `dry_run` retires nothing.        |
| Feed -> `merged`                     | `packages/orm/src/services/channel/applyChannelMerge.ts`                                           | Duplicate merge apply sets `merged`, not `pending_archive`.                                                                                                      |
| Feed -> `archived`                   | `processPendingArchiveFeeds` in `packages/orm/src/services/archiver.ts`                            | Sets the feed to `archived` and clears `last_parsed_file_hash`.                                                                                                  |
| Feed stays `active`                  | `processSpamFeeds` in `packages/orm/src/services/archiver.ts`                                      | Lifecycle `active`, `spam_detected` active, `spam_permitted` inactive, and at least one `Active` or `PendingArchive` item. Same item retention. Lifecycle stays. |
| Condition `spam_detected`            | `parseRSSFeedAndSaveToDatabase` in `packages/parser/src/lib/rss/parser.ts`                         | Over the limit, sets `spam_detected` and aborts that parse. Under the limit, clears `spam_detected`. Does not set a lifecycle state.                             |
| `parse_allowed`                      | `computeEffectivePolicyFromConditionKeys` in `packages/orm/src/lib/feedEffectivePolicyComputed.ts` | `spam_detected` without `spam_permitted` sets `parse_allowed` false. Both together leave parse allowed.                                                          |
| Item -> `Active`                     | `packages/parser/src/lib/rss/item/item.ts`                                                         | `handleParsedItem()` upserts current parsed items.                                                                                                               |
| Item -> `PendingArchive`             | `packages/parser/src/lib/rss/item/item.ts`                                                         | Previously existing item is absent from the latest parse batch.                                                                                                  |
| Live item -> `PendingArchive`        | `packages/parser/src/lib/rss/liveItem/liveItem.ts`                                                 | Existing live item disappears from the latest parsed live set.                                                                                                   |
| Item -> `Archived`                   | `packages/orm/src/services/archiver.ts`                                                            | `itemRetainedByReferenceSql` or `processItems` finds a clip, playlist (including soundbite), or merge-map reference.                                             |
| Item -> hard delete                  | `packages/orm/src/services/archiver.ts`                                                            | No clip, playlist (including soundbite), or merge-map reference.                                                                                                 |
| Takedown items -> hard delete        | `removeAllItemsForTakedownFeeds` in `packages/orm/src/services/archiver.ts`                        | Feed lifecycle is `takedown`. Clip and playlist rows are snapshotted and kept. `item_merge_map` rows are deleted, then the items.                                |
| Takedown channel rows -> hard delete | `removeAllItemsForTakedownFeeds` in `packages/orm/src/services/archiver.ts`                        | `CHANNEL_DETAIL_DELETE_QUERIES` then `CHANNEL_IDENTITY_DELETE_QUERIES`. The feed row and the channel row remain.                                                 |

`checkIfSpamFeed` in `packages/orm/src/lib/feedSpamThresholds.ts` compares item, live-item, and
remote-item counts with the default limit 10,000 or the spam-permitted limit 100,000.
`feed.spam_item_limit_override` replaces both limits when it is set
(`resolveSpamFeedItemThresholds`).

`processSpamFeeds` selects feeds whose lifecycle is `active`, with `spam_detected` active,
`spam_permitted` inactive, and at least one `Active` or `PendingArchive` item. It runs the same item
retention as other archive passes and does not change the feed lifecycle.

## Parse Gate

The gate is `shouldAttemptFeedParseFromLifecycleAndPolicy` in
`packages/orm/src/lib/feedLifecycleState.ts`. The parser calls it through
`assertLifecycleAndPolicyAllowParse` in `packages/parser/src/lib/rss/parser.ts`.

`pending_archive`, `archived`, `merged`, and `takedown` are not parsed. Any other lifecycle state is
parsed only when `feed_policy.parse_allowed` is true (a missing policy counts as allowed).

## End-To-End Lifecycle

### 1) Ingestion/update phase

`mqRSSRunParser` consumers call `parseRSSFeedAndSaveToDatabase(...)`, which:

- loads and upserts feed and channel data,
- upserts current items as `Active`,
- marks items no longer present as `PendingArchive`,
- marks removed live items `PendingArchive`.

Sources:

- `packages/mq/src/functions/mq/rss/runParser.ts`
- `packages/parser/src/lib/rss/parser.ts`
- `packages/parser/src/lib/rss/item/item.ts`
- `packages/parser/src/lib/rss/liveItem/liveItem.ts`

### 2) Archive cleanup phase (`archiveAll`)

`itemRetainedByReferenceSql` in `packages/orm/src/services/archiver.ts` keeps an item when any of
these exist:

- a `clip` row
- a `playlist_resource` row on the item
- a `playlist_resource` row on a soundbite of the item
- an `item_merge_map` row whose `from_item_id` or `to_item_id` is the item

A queue row is not a keep reason. `processItems` uses the same three checks (clip, playlist
including soundbite, and merge map).

`archiveAll` runs in this order:

1. `processPendingArchiveFeeds` — at most `PENDING_ARCHIVE_MAX_FEEDS_PER_RUN` (1000) feeds in
   `pending_archive` that have a channel. Items with a retention reference become `Archived`.
   Other `Active` or `PendingArchive` items are deleted. The feed then becomes `archived` and
   `last_parsed_file_hash` is cleared. A feed with no items still becomes `archived`.
2. `processSpamFeeds` — as in Who Changes Statuses. Lifecycle stays `active`.
3. `processPendingArchiveItems` — `PendingArchive` items, and items on a feed still in
   `pending_archive`. Same retention, via `processItems`.
4. `deleteArchivedItemsWithoutClipOrPlaylist` — hard-deletes `Archived` items that fail
   `itemRetainedByReferenceSql`, in batches.
5. `slimArchivedItems` then `slimArchivedChannels` in
   `packages/orm/src/services/archivedSlimming.ts`.
   Archived items lose the detail tables in `ARCHIVED_ITEM_DETAIL_DELETE_TABLES`, unreferenced
   soundbites, and long descriptions (replaced with a preview). Archived channels lose
   `CHANNEL_DETAIL_DELETE_QUERIES` and get the same description preview. Caps:
   `ARCHIVED_SLIM_MAX_ITEMS_PER_RUN` 20,000 and `ARCHIVED_SLIM_MAX_CHANNELS_PER_RUN` 200. Identity
   rows (`channel_about`, `channel_description`, `channel_image`) stay on an archived channel.
6. `convertArchivedShowFollows` in `packages/orm/src/services/archivedFollowConversion.ts`. For an
   archived channel whose `follow_conversion_status` is null, a reachable feed URL moves eligible
   followers to Add by RSS. Caps and retry: `FOLLOW_CONVERSION_MAX_CHANNELS_PER_RUN` 100,
   `FOLLOW_CONVERSION_MAX_ATTEMPTS` 3, `FOLLOW_CONVERSION_RETRY_HOURS` 24.
7. `endSettledDirectoryFollows` in the same file. After conversion has settled (`converted`,
   `unreachable`, or `no_followers`), remaining `account_following_channel` rows are deleted and
   each ended follow gets a `left_directory` content log.
8. `removeAllItemsForTakedownFeeds` — feeds in `takedown`. Per feed, one transaction:
   `captureRemovedReferences` writes a snapshot onto clip and playlist rows and leaves those rows,
   `recordTakenDownContentLog` writes the taken-down content log, `item_merge_map` rows for those
   items are deleted, items are deleted, then `CHANNEL_DETAIL_DELETE_QUERIES` and
   `CHANNEL_IDENTITY_DELETE_QUERIES` run. The feed row and the channel row remain. About,
   description, and image rows do not. The tables are listed under Takedown rows removed.
9. `deleteEmptyRemovedShows` in `packages/orm/src/services/archivedChannelCleanup.ts`. Deletes up to
   `EMPTY_SHOW_DELETE_MAX_PER_RUN` (200) channels whose feed is `takedown`, or `archived` after
   follow conversion has a status, and that have no items and no `channel_merge` row. The feed row
   stays.
10. `pruneNonActiveItemBackedQueueResourceRows` in
    `packages/orm/src/services/queue/queueResourceActiveItemFilter.ts`.

User queues: only `item` rows in `item_flag_status` `Active` (or add-by-RSS-only rows) are listed.
`QueueResourceService` list, history, and now-playing reads filter to that. The prune above deletes
item-backed `queue_resource` rows whose resolved `item` is not `Active`. A queue row is not a keep
reason.

Sources:

- `packages/orm/src/services/archiver.ts`
- `packages/orm/src/services/archivedSlimming.ts`
- `packages/orm/src/services/archivedFollowConversion.ts`
- `packages/orm/src/services/archivedChannelCleanup.ts`
- `packages/orm/src/services/queue/queueResourceActiveItemFilter.ts`
- `packages/orm/src/services/queue/queueResource.ts`

### Takedown rows removed

`CHANNEL_DETAIL_DELETE_QUERIES` deletes these tables, in this order:

- `channel_value_recipient`
- `channel_podroll_remote_item`
- `channel_publisher_remote_item`
- `channel_verified_publisher`
- `channel_trailer`
- `channel_season`
- `channel_category`
- `channel_chat`
- `channel_funding`
- `channel_internal_settings`
- `channel_license`
- `channel_location`
- `channel_meta_boost`
- `channel_person`
- `channel_podroll`
- `channel_publisher`
- `channel_remote_item`
- `channel_social_interact`
- `channel_txt`
- `channel_value`

`CHANNEL_IDENTITY_DELETE_QUERIES` then deletes:

- `channel_about`
- `channel_description`
- `channel_image`

The feed row and the channel row remain. About, description, and image rows do not.

Source: `packages/orm/src/services/archiver.ts`.

## Cron Jobs And Worker Phases

### Scheduled CronJobs

- `worker-recent-feeds` every 5 minutes enqueues recently updated feeds to `rss-normal`. It reads
  the Podcast Index `/recent/data` stream from a cursor saved in `podcast_index_stream_cursor`
  (`stream_key = 'recent_data'`), starting 60 seconds before the saved `next_since`. It processes
  one page at a time and saves the page's `nextSince` only after every feed on the page was
  queued, so a skipped tick, a run stopped by the 240-second cap, or a crash resumes where it left
  off. A failed send leaves the cursor in place and exits non-zero, so the Job is marked Failed.
  A Postgres advisory lock keeps a second run (for example a manual Job) from reading the stream
  at the same time; that run exits 0.
- Gap catch-up: when the `recent_data` cursor is missing or more than 23 hours old (Podcast Index
  keeps `/recent/data` for 24 hours), the run checks every feed we store against Podcast Index
  instead. The gap starts at the stale cursor's `next_since`; with no cursor, `-sr` seconds ago.
  Feeds whose lifecycle state blocks parsing are skipped. The rest go 200 at a time to
  `/episodes/byfeedid?newest`. A feed is queued when Podcast Index's newest episode is not our
  newest item, matched on guid and then on enclosure URL, or when we have no item. A feed Podcast
  Index lists no episode for is queued only when it has not finished a parse since the gap
  started. The run logs one error line with the gap length and the sweep's counts. Starting a sweep
  saves the `recent_data` cursor at the sweep's start time. Progress goes in a `gap_sweep` row (gap
  start in `next_since`, last swept `feed.id` in `position`) after each chunk is fully queued. A
  sweep has an 8-minute cap; while the `gap_sweep` row exists, each run continues the sweep instead
  of reading `/recent/data`. When the last chunk is done the row is deleted. A sweep that finished
  in the run that started it is followed by a `/recent/data` pass from the saved start time. A
  sweep finished in a later run leaves that pass to the next run.
- Manual catch-up: `mqRSSCatchUpFromPodcastIndex -q rss-normal -since <epoch seconds>` runs only the
  sweep, for a gap starting at `-since`, under the same lock. Rerunning with the same `-since`
  continues an unfinished sweep, and a different value starts over from the first feed. A sweep
  stopped by the cap is continued by the poller's next run. A failed send exits non-zero.
- `worker-archive-all` at `0 6,18 * * *` runs `archiveAll`.
- `worker-dead-feeds-merge` runs hourly at minute 15. The command returns before the CSV download
  only when `PODCAST_INDEX_DUPLICATE_MERGE_MODE` and `PODCAST_INDEX_DEAD_FEED_RETIRE_MODE` are both
  `off`. Merge mode `off` alone still downloads when retire mode is not `off`.

Sources:

- `infra/k8s/base/cron/kustomization.yaml`
- `infra/k8s/base/cron/worker-recent-feeds.cronjob.yaml`
- `infra/k8s/base/cron/worker-archive-all.cronjob.yaml`
- `infra/k8s/base/cron/worker-dead-feeds-merge.cronjob.yaml`

### Long-running worker deployments

- `worker-parser-normal` consumes `rss-normal`.
- `worker-parser-live` consumes `rss-live`.
- `worker-parser-ondemand` consumes `rss-on-demand`.
- `worker-parser-add-by-rss-ondemand` consumes `add-by-rss-on-demand`.
- `worker-parser-add-by-rss-ondemand-background` consumes `add-by-rss-background`.
- `worker-listener-live` listens for live signals and enqueues to `rss-live`.

Sources:

- `infra/k8s/base/workers/kustomization.yaml`
- `infra/k8s/base/workers/parser-normal.deployment.yaml`
- `infra/k8s/base/workers/parser-live.deployment.yaml`
- `infra/k8s/base/workers/parser-ondemand.deployment.yaml`
- `infra/k8s/base/workers/parser-add-by-rss-ondemand.deployment.yaml`
- `infra/k8s/base/workers/parser-add-by-rss-ondemand-background.deployment.yaml`
- `infra/k8s/base/workers/listener-live.deployment.yaml`

## Retention Decision Matrix

`itemRetainedByReferenceSql` and `processItems` share these checks. `processPendingArchiveFeeds`
uses `itemRetainedByReferenceSql`. `processSpamFeeds` and `processPendingArchiveItems` call
`processItems`.

| Dependency at archive time                        | Function                                                                                                                 | Item row outcome                                            |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| `clip` row                                        | `itemRetainedByReferenceSql`, `processItems`                                                                             | `Archived`                                                  |
| `playlist_resource` on the item                   | `itemRetainedByReferenceSql`, `processItems`                                                                             | `Archived`                                                  |
| `playlist_resource` on a soundbite of the item    | `itemRetainedByReferenceSql`, `processItems`                                                                             | `Archived`                                                  |
| `item_merge_map` (`from_item_id` or `to_item_id`) | `itemRetainedByReferenceSql`, `processItems`                                                                             | `Archived`                                                  |
| None of those                                     | `processItems`, `processPendingArchiveFeeds`                                                                             | Hard delete                                                 |
| `Archived`, and later none of those               | `deleteArchivedItemsWithoutClipOrPlaylist`                                                                               | Hard delete                                                 |
| Only a `queue_resource` row                       | Not a keep. Item: `processItems` or `processPendingArchiveFeeds`. Queue row: `pruneNonActiveItemBackedQueueResourceRows` | Hard delete of the item when no retention reference remains |

A queue row is not a keep reason. List reads use `applyResolvesToActiveItemOrAddByRss`.

Dependency references:

- `packages/orm/src/services/archiver.ts`
- `packages/orm/src/entities/clip.ts`
- `packages/orm/src/entities/playlist/playlistResource.ts`
- `packages/orm/src/entities/channel/itemMergeMap.ts`
- `packages/orm/src/entities/queue/queueResource.ts`
- `packages/orm/src/services/queue/queueResourceActiveItemFilter.ts`

## Dedup Merge Behavior

`podcastIndexDeadFeedsFlagAndMerge` downloads the Podcast Index dead-feed CSV and records a
`channel_merge` row when a dead feed id has a `duplicateOf` target and that dead id is a feed
we already store. Chains are followed to the feed that is not itself on the dead list. A cycle,
a target that is dead with no further duplicate, and a row with an empty duplicate column are
skipped.

The command returns before the CSV download only when `PODCAST_INDEX_DUPLICATE_MERGE_MODE` and
`PODCAST_INDEX_DEAD_FEED_RETIRE_MODE` are both `off`. Merge mode `off` alone still downloads when
retire mode is not `off`. Merge mode `off` does not assess or apply.
`dry_run` records `detected` rows, then writes `verified` or `needs_review` and one
`item_merge_map` row per stored episode. It does not move follows, queue rows, or clips, and it
does not change lifecycle. `apply` does that assessment, then applies each `verified` row in its
own transaction. A row that is already `applied`, `needs_review`, `rejected`, or `reverted` is
left alone.

When the surviving Podcast Index id has no Podverse feed, apply re-points the feed we already
have. The feed URL and Podcast Index id move to the survivor, matched episode GUIDs and
enclosure URLs are updated, and one parse of the new URL is enqueued. Channel and episode ids
stay. When both feeds already have channels, apply absorbs the old channel into the survivor.
Follows, notification rows, auto-download rows, queue progress, clips, and playlist rows move
onto the survivor. An account that already follows the survivor keeps that one follow. The old
feed's lifecycle becomes `merged`, which blocks further parses. The channel row stays.

Every inserted, updated, or deleted row is written to `channel_merge_journal`.
`revertChannelMerge` walks that journal backward. For an absorb it also sets the old feed's
lifecycle back to `active`. A re-point revert restores the feed URL, Podcast Index id, and
episode GUIDs. It does not remove episodes a later parse added.

Pairs below the episode-match line stay `needs_review` and are not applied.

When `PODCAST_INDEX_DEAD_FEED_RETIRE_MODE` is `apply`, `retireDeadFeeds` calls
`setFeedLifecycleState` with `FeedLifecycleStateKeyEnum.PendingArchive`, reason key
`podcast_index_dead`, and source `System`. `dry_run` retires nothing. Duplicate merge apply sets
`merged`, not `pending_archive`.

Source files:

- `apps/workers/src/commands/podcastIndex/deadFeeds/flagAndMerge.ts`
- `packages/external-services-podcast-index/src/deadFeedDuplicateChains.ts`
- `packages/orm/src/services/channel/channelMerge.ts`
- `packages/orm/src/services/channel/applyChannelMerge.ts`

## Known Special Cases

- `ItemFlagStatusStatusEnum.PendingDelete` exists, and the DTO in
  `packages/helpers/src/dtos/item/itemFlagStatus.ts` still names it. No app writer sets it.
- `mqRSSRunParser` in `packages/mq/src/functions/mq/rss/runParser.ts` enqueues `remoteItemsToParse`
  to `rss-slow`. This document only describes visible base manifests and core archive/delete
  behavior.

Sources:

- `packages/orm/src/entities/item/itemFlagStatus.ts`
- `packages/helpers/src/dtos/item/itemFlagStatus.ts`
- `packages/mq/src/functions/mq/rss/runParser.ts`
