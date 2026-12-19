import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * Generic key/value metadata for the sync layer (per-domain watermarks, last-synced-at, and small
 * flags). A domain that needs its own columns gets its own table.
 *
 * Never store auth tokens here — tokens live in SecureStore only (see src/data/README.md).
 */
export const kvMeta = sqliteTable('kv_meta', {
  key: text('key').primaryKey(),
  value: text('value'),
  updatedAt: integer('updated_at'),
});

export type KvMetaRow = typeof kvMeta.$inferSelect;
export type KvMetaInsert = typeof kvMeta.$inferInsert;

/**
 * Cold-start account snapshot. Stores the `/auth/me` DTOAccount payload as JSON (single row keyed
 * `current`) so a logged-in launch can render the account immediately while a background
 * soft-refresh runs. Tokens are never stored here — they stay in SecureStore.
 */
export const accountSnapshot = sqliteTable('account_snapshot', {
  id: text('id').primaryKey(),
  payloadJson: text('payload_json').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export type AccountSnapshotRow = typeof accountSnapshot.$inferSelect;
export type AccountSnapshotInsert = typeof accountSnapshot.$inferInsert;

/**
 * Last-synced queue data cached as JSON, keyed by a domain cache key (e.g. `queues`,
 * `now-playing:{queueIdText}`, `upcoming:{queueIdText}`, `history:{queueIdText}:{page}`). This
 * keeps the phone UI working offline with last-synced data. `updated_at` drives staleness (TTL) for
 * read-through, while native-cache projections are maintained by the repositories.
 */
export const queueCache = sqliteTable('queue_cache', {
  cacheKey: text('cache_key').primaryKey(),
  payloadJson: text('payload_json').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export type QueueCacheRow = typeof queueCache.$inferSelect;
export type QueueCacheInsert = typeof queueCache.$inferInsert;

/**
 * Pending playback mutations for signed-in users. Rows are replayed to the API in occurred-at
 * order when the network is usable again.
 */
export const playbackOutbox = sqliteTable('playback_outbox', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eventId: text('event_id').notNull(),
  accountIdText: text('account_id_text').notNull(),
  queueIdText: text('queue_id_text').notNull(),
  resourceKind: text('resource_kind').notNull(),
  resourceIdText: text('resource_id_text').notNull(),
  eventKind: text('event_kind').notNull(),
  occurredAt: integer('occurred_at').notNull(),
  playbackPosition: real('playback_position'),
  mediaFileDuration: real('media_file_duration'),
  completed: integer('completed'),
  payloadJson: text('payload_json'),
});

export type PlaybackOutboxRow = typeof playbackOutbox.$inferSelect;
export type PlaybackOutboxInsert = typeof playbackOutbox.$inferInsert;

/**
 * Last-known playback state per resource for signed-in users, independent from pending outbox rows.
 */
export const playbackLocalState = sqliteTable(
  'playback_local_state',
  {
    accountIdText: text('account_id_text').notNull(),
    queueIdText: text('queue_id_text').notNull(),
    resourceKind: text('resource_kind').notNull(),
    resourceIdText: text('resource_id_text').notNull(),
    playbackPosition: real('playback_position').notNull(),
    mediaFileDuration: real('media_file_duration'),
    completed: integer('completed').notNull().default(0),
    zone: text('zone').notNull(),
    lastMeaningfulAt: integer('last_meaningful_at').notNull(),
  },
  (table) => ({
    pk: primaryKey({
      columns: [table.accountIdText, table.queueIdText, table.resourceKind, table.resourceIdText],
    }),
  })
);

export type PlaybackLocalStateRow = typeof playbackLocalState.$inferSelect;
export type PlaybackLocalStateInsert = typeof playbackLocalState.$inferInsert;

/** Listen reports waiting for `POST /stats/listen`, one row per listen session. */
export const statsListenOutbox = sqliteTable('stats_listen_outbox', {
  clientListenId: text('client_listen_id').primaryKey(),
  accountIdText: text('account_id_text').notNull(),
  targetKind: text('target_kind').notNull(),
  targetIdText: text('target_id_text').notNull(),
  secondsHeard: integer('seconds_heard').notNull(),
  completed: integer('completed').notNull().default(0),
  firstReport: integer('first_report').notNull().default(1),
  countedAt: integer('counted_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  mediaDurationSeconds: real('media_duration_seconds'),
});

export type StatsListenOutboxRow = typeof statsListenOutbox.$inferSelect;

/**
 * Add-by-RSS feeds the account follows, keyed by `feed_url`. This is the source of truth for the
 * mobile RSS list and add-by-RSS playback. `mapped_feed_json`
 * holds the full `@podverse/parser-mapping` compat bundle from the last successful server parse, so
 * playback can build full `AddByRSSResourceData` and the list works offline. Scalar columns mirror
 * `MobileAddByRSSFeedRecord` for direct row→record mapping without re-parsing the bundle.
 *
 * `latest_item_pub_date_ms` is one of those scalars, extracted from the bundle when a parse lands.
 * It is what lets the subscription list order add-by-RSS feeds by recency beside directory channels
 * without deserializing a whole feed per row. `updated_at` cannot stand in: it says when this device
 * last refreshed the feed, not when the feed last published.
 */
export const addByRssFeed = sqliteTable('add_by_rss_feed', {
  feedUrl: text('feed_url').primaryKey(),
  id: integer('id').notNull(),
  idText: text('id_text').notNull(),
  resourceType: text('resource_type').notNull(),
  title: text('title'),
  imageUrl: text('image_url'),
  enclosureUrl: text('enclosure_url'),
  playbackPosition: text('playback_position'),
  latestItemPubDateMs: integer('latest_item_pub_date_ms'),
  mappedFeedJson: text('mapped_feed_json'),
  updatedAt: text('updated_at').notNull(),
  requiresCredentials: integer('requires_credentials').notNull().default(0),
  lastAuthFailure: text('last_auth_failure'),
  /**
   * Failure code from the last completed parse of this feed. Null when that parse stored
   * episodes or came back unchanged. A poll that ended still queued or processing leaves it.
   */
  lastParseFailure: text('last_parse_failure'),
  mayHaveLivestreams: integer('may_have_livestreams').notNull().default(0),
  /**
   * 0 when this row is held only because an Add by RSS artist on this device lists it. Such a
   * row is not a follow: Library, Home, and refresh-all skip it.
   */
  followed: integer('followed').notNull().default(1),
  podcastGuid: text('podcast_guid'),
  /** JSON array of the feed's `podcast:publisher` guids, lowercased, in feed order. */
  publisherGuidsJson: text('publisher_guids_json'),
  /**
   * JSON array of the directory channels those guids resolved to. Null means never looked up;
   * an empty array means looked up and nothing matched.
   */
  publisherDirectoryJson: text('publisher_directory_json'),
  /**
   * The conditional cache from this device's last fetch of the feed, sent back on the next device
   * fetch only while the row holds a stored bundle. The server path never reads or writes them.
   */
  deviceEtag: text('device_etag'),
  deviceLastModified: text('device_last_modified'),
  deviceFeedHash: text('device_feed_hash'),
  /**
   * Epoch ms of this device's last completed fetch of the feed (parsed, unchanged, or failed with
   * a host answer). Null when this device has never fetched it.
   */
  deviceCheckedAt: integer('device_checked_at'),
  /**
   * Epoch ms when this phone last stored a parsed bundle from its own fetch. Null when the stored
   * bundle came from the server, or this phone has not stored one. A failed check updates
   * `deviceCheckedAt` and leaves this column as it is.
   */
  deviceBundleWrittenAt: integer('device_bundle_written_at'),
  /**
   * 1 when the feed was followed by the signed-out user of this phone and no signed-in account has
   * claimed it. Such a row is hidden from every list while someone is signed in, and shows again
   * after sign-out.
   */
  signedOutOwned: integer('signed_out_owned').notNull().default(0),
  /**
   * The account that follows this feed on this phone only. The row is never sent to the server.
   * Null for a signed-out follow and for a server-pool row.
   */
  ownerAccountIdText: text('owner_account_id_text'),
  /**
   * Epoch ms when this phone last started following the feed. Null when no follow time is stored;
   * those rows sort before every stamped row.
   */
  followedAt: integer('followed_at'),
});

export type AddByRssFeedRow = typeof addByRssFeed.$inferSelect;
export type AddByRssFeedInsert = typeof addByRssFeed.$inferInsert;

/**
 * What each Add by RSS artist on this device lists, keyed by the artist's feed URL and the listed
 * feed's lowercased guid. Replaced whole on every parse of that artist. `kind` is `directory`
 * (a Podverse channel, nothing fetched), `add_by_rss` (parsed for this member; a stored row holds
 * it once the parse lands), or `unresolved`. A listed-only `add_by_rss_feed` row stays only while
 * some row here names it.
 */
export const addByRssListedFeed = sqliteTable(
  'add_by_rss_listed_feed',
  {
    publisherFeedUrl: text('publisher_feed_url').notNull(),
    feedGuid: text('feed_guid').notNull(),
    position: integer('position').notNull(),
    kind: text('kind').notNull(),
    feedUrl: text('feed_url'),
    title: text('title'),
    listedAtChannelLevel: integer('listed_at_channel_level').notNull(),
    itemGuidsJson: text('item_guids_json').notNull(),
    channelIdText: text('channel_id_text'),
    channelTitle: text('channel_title'),
    mediumId: integer('medium_id'),
    imageUrl: text('image_url'),
    artworkChecked: integer('artwork_checked').notNull().default(0),
    pendingRequestId: text('pending_request_id'),
    unresolvedReason: text('unresolved_reason'),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.publisherFeedUrl, table.feedGuid] }),
    feedGuidIdx: index('idx_add_by_rss_listed_feed_guid').on(table.feedGuid),
    channelIdx: index('idx_add_by_rss_listed_feed_channel').on(table.channelIdText),
  })
);

export type AddByRssListedFeedRow = typeof addByRssListedFeed.$inferSelect;
export type AddByRssListedFeedInsert = typeof addByRssListedFeed.$inferInsert;

/**
 * Which add-by-RSS feeds hold device-local Basic Auth credentials, per account. The secrets live in
 * SecureStore under a key derived from both columns; this table holds no secret and exists because
 * SecureStore cannot list its keys.
 */
export const addByRssCredentialIndex = sqliteTable(
  'add_by_rss_credential_index',
  {
    accountIdText: text('account_id_text').notNull(),
    feedUrl: text('feed_url').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.accountIdText, table.feedUrl] }),
  })
);

export type AddByRssCredentialIndexRow = typeof addByRssCredentialIndex.$inferSelect;

/**
 * Offline downloads index. Source of truth for the phone Downloads library and
 * for local-file playback. One row per downloadable item, keyed by `item_id_text`. Only progressive
 * (non-live, non-HLS) items get a row — eligibility is gated by `isItemDownloadable` before insert
 * (see src/downloads/README.md). `file_path` / `byte_size` fill in as the transfer completes.
 * Repositories that own this index project it to the native cache on every mutation (car/watch).
 */
export const download = sqliteTable('download', {
  itemIdText: text('item_id_text').primaryKey(),
  enclosureUri: text('enclosure_uri').notNull(),
  enclosureUrlHash: text('enclosure_url_hash').notNull(),
  enclosureMime: text('enclosure_mime'),
  mediaType: text('media_type').notNull(),
  /** Podcast vs music for the Downloads Completed chips. */
  kind: text('kind').notNull().default('podcast'),
  fileExtension: text('file_extension'),
  filePath: text('file_path'),
  byteSize: integer('byte_size'),
  bytesDownloaded: integer('bytes_downloaded').notNull(),
  status: text('status').notNull(),
  title: text('title'),
  artworkUrl: text('artwork_url'),
  channelIdText: text('channel_id_text'),
  channelTitle: text('channel_title'),
  /** 0/1 — complete rows hidden from the Downloads monitor without deleting the file. */
  dismissedFromList: integer('dismissed_from_list').notNull().default(0),
  errorReason: text('error_reason'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export type DownloadRow = typeof download.$inferSelect;
export type DownloadInsert = typeof download.$inferInsert;

/**
 * The device's **directory** channel follows, keyed by channel `id_text`.
 *
 * This is the source of truth for what the app displays as subscribed, so a signed-out user can
 * subscribe and keep it. It is **not** cleared on logout — the device keeps what it had.
 *
 * While signed in, an existing-account sign-in can add the directory subscriptions the person
 * selects. After that offer finishes, the account list replaces these rows. Sign-up uploads every
 * local directory channel once. Display fields are hydrated from the subscribed list endpoint,
 * because `account_following_channels` carries numeric ids only.
 *
 * Add-by-RSS feeds are NOT duplicated here — they stay in `add_by_rss_feed`.
 */
export const subscribedChannel = sqliteTable('subscribed_channel', {
  idText: text('id_text').primaryKey(),
  title: text('title').notNull(),
  imageUrl: text('image_url'),
  source: text('source').notNull(),
  medium: text('medium').notNull(),
  /** Home chip bucket: podcasts | artists | albums. */
  kind: text('kind').notNull().default('podcasts'),
  popularityRank: integer('popularity_rank'),
  updatedAt: integer('updated_at').notNull(),
});

export type SubscribedChannelRow = typeof subscribedChannel.$inferSelect;
export type SubscribedChannelInsert = typeof subscribedChannel.$inferInsert;

/**
 * Items (episodes) for the directory channels this device follows, so a subscribed user can browse,
 * filter, sort, and play with no connection — not only the episodes downloaded as media files.
 *
 * `payload_json` holds the item exactly as the list endpoint delivered it, which is what lets an
 * episode open and play offline without a second request. The scalar columns beside it are the
 * ordering and display keys, so a list query never has to parse every payload to sort by date.
 *
 * How much is kept is decided per channel in `channel_item_window`; the rules live in the pure
 * `channelItemWindow.ts`. Add-by-RSS items are **not** duplicated here — those feeds are stored
 * whole in `add_by_rss_feed.mapped_feed_json`, which has no window to enforce.
 *
 * `kept_for_download` is 1 when the last finished window walk did not return this episode and the
 * row exists so a finished download can stay on the show and play. That row is not an Add by RSS
 * item. `kept_for_download` is 0 for a server row.
 */
export const channelItem = sqliteTable('channel_item', {
  itemIdText: text('item_id_text').primaryKey(),
  channelIdText: text('channel_id_text').notNull(),
  title: text('title'),
  imageUrl: text('image_url'),
  pubDateMs: integer('pub_date_ms'),
  popularityRank: integer('popularity_rank'),
  payloadJson: text('payload_json').notNull(),
  updatedAt: integer('updated_at').notNull(),
  keptForDownload: integer('kept_for_download').notNull().default(0),
});

export type ChannelItemRow = typeof channelItem.$inferSelect;
export type ChannelItemInsert = typeof channelItem.$inferInsert;

/**
 * How deep into each channel this device stores, and when that depth was last reconciled.
 *
 * `depth` grows only when the user scrolls past what is stored while online, and the extension
 * persists so the next launch opens at the same reach. `synced_at` is what keeps an opportunistic
 * pass from re-fetching every subscription on every foreground transition.
 */
export const channelItemWindow = sqliteTable('channel_item_window', {
  channelIdText: text('channel_id_text').primaryKey(),
  depth: integer('depth').notNull(),
  syncedAt: integer('synced_at'),
});

export type ChannelItemWindowRow = typeof channelItemWindow.$inferSelect;
export type ChannelItemWindowInsert = typeof channelItemWindow.$inferInsert;

/**
 * The on-device error log: sync, Home cache, playback, and add-by-RSS failures, capped so it stays
 * invisible in device storage.
 *
 * The sync indicator deliberately says nothing when a job fails, and playback errors show in a
 * dialog that closes, so this is the only place a user reporting a problem can point at.
 * `error_code` is the load-bearing column: `message` is whatever the failure carried and may be in
 * any language, while the code is stable enough to read aloud to support. `details_json` holds the
 * structured context (media URL, host HTTP status, ids) the detail screen shows and copies.
 *
 * The autoincrement id is also the tiebreaker for ordering — two entries can share a millisecond,
 * and both newest-first display and oldest-first eviction need a total order.
 */
export const syncEventLog = sqliteTable('sync_event_log', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  occurredAt: integer('occurred_at').notNull(),
  jobKind: text('job_kind').notNull(),
  outcome: text('outcome').notNull(),
  errorCode: text('error_code'),
  message: text('message'),
  detailsJson: text('details_json'),
});

export type SyncEventLogRow = typeof syncEventLog.$inferSelect;
export type SyncEventLogInsert = typeof syncEventLog.$inferInsert;

/**
 * Temporary debug trace. A recording writes short lines here and the session drops them
 * on sign-out and when the API address changes.
 */
export const debugTraceLog = sqliteTable('debug_trace_log', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  occurredAt: text('occurred_at').notNull(),
  category: text('category').notNull(),
  message: text('message').notNull(),
});

export type DebugTraceLogRow = typeof debugTraceLog.$inferSelect;
export type DebugTraceLogInsert = typeof debugTraceLog.$inferInsert;

/**
 * When each subscription was last opened, which is what makes an unseen count derivable without
 * storing a flag per episode.
 *
 * Kept locally for every user, signed in or not, so a signed-out device still shows badges. For a
 * signed-in account the same value lives server-side and the two reconcile by keeping whichever is
 * later — the timestamp only ever moves forward.
 *
 * Directory channels and add-by-RSS feeds share one table because they answer the same question and
 * appear in the same list. `subscription_key` is the channel `id_text` or the feed URL, and `kind`
 * says which, since the two id spaces are unrelated and a feed URL is not an `id_text`.
 *
 * A missing row means never opened, which reads as nothing unseen.
 */
export const channelSeen = sqliteTable('channel_seen', {
  subscriptionKey: text('subscription_key').primaryKey(),
  kind: text('kind').notNull(),
  lastSeenAt: integer('last_seen_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export type ChannelSeenRow = typeof channelSeen.$inferSelect;
export type ChannelSeenInsert = typeof channelSeen.$inferInsert;

/**
 * Which subscriptions are broadcasting, so the live badge draws from the device like every other
 * part of the row.
 *
 * Nothing else on the device can answer this. Live items are excluded from every regular item query
 * on the server, so the items stored for a channel never contain one, and the channel record itself
 * carries no live field.
 *
 * Keyed like `channel_seen` — the channel `id_text` or the feed URL, with `kind` saying which —
 * because the two arrive from different places. Directory statuses are replaced wholesale by the
 * live-item sync, while an add-by-RSS feed declares its own inside the bundle and is written when
 * that feed is parsed.
 *
 * `updated_at` is load-bearing rather than bookkeeping: a broadcast ends whether or not this device
 * is online to hear about it, so a status is only trusted while it is recent.
 */
export const channelLiveStatus = sqliteTable('channel_live_status', {
  subscriptionKey: text('subscription_key').primaryKey(),
  kind: text('kind').notNull(),
  statusId: integer('status_id').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export type ChannelLiveStatusRow = typeof channelLiveStatus.$inferSelect;
export type ChannelLiveStatusInsert = typeof channelLiveStatus.$inferInsert;

/**
 * Last-known evidence chips for a channel or item (Official clips, Podroll, chapters, …).
 *
 * Always-on chips are not stored here. These flags exist so a later open can paint the
 * evidence chips on the first frame instead of waiting on the detail DTO. `cache_key` is
 * `channel:<id_text>` or `item:<id_text>`.
 */
export const sectionChromeFlags = sqliteTable('section_chrome_flags', {
  cacheKey: text('cache_key').primaryKey(),
  flagsJson: text('flags_json').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export type SectionChromeFlagsRow = typeof sectionChromeFlags.$inferSelect;
export type SectionChromeFlagsInsert = typeof sectionChromeFlags.$inferInsert;

/**
 * Cached playlists for the Library playlists surfaces. `payload_json` stores the full DTOPlaylist;
 * scalar columns support local filtering and ordering.
 */
export const playlist = sqliteTable('playlist', {
  idText: text('id_text').primaryKey(),
  id: integer('id').notNull(),
  title: text('title'),
  description: text('description'),
  mediumId: integer('medium_id').notNull(),
  sharableStatusId: integer('sharable_status_id').notNull(),
  isDefaultLikes: integer('is_default_likes').notNull(),
  itemCount: integer('item_count').notNull(),
  lastUpdated: text('last_updated').notNull(),
  ownerAccountIdText: text('owner_account_id_text'),
  /** 0/1 flags used for local My vs Followed list filtering. */
  isOwned: integer('is_owned').notNull().default(0),
  isFollowed: integer('is_followed').notNull().default(0),
  payloadJson: text('payload_json').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export type PlaylistRow = typeof playlist.$inferSelect;
export type PlaylistInsert = typeof playlist.$inferInsert;

/**
 * Cached playlist resources keyed by server resource id. The same DTOPlaylistResource row is used
 * for item, clip, soundbite, and add-by-RSS resources.
 */
export const playlistResource = sqliteTable('playlist_resource', {
  id: integer('id').primaryKey(),
  playlistId: integer('playlist_id').notNull(),
  playlistIdText: text('playlist_id_text').notNull(),
  listPosition: text('list_position').notNull(),
  clipId: integer('clip_id'),
  itemId: integer('item_id'),
  itemSoundbiteId: integer('item_soundbite_id'),
  addByRssHashId: text('add_by_rss_hash_id'),
  payloadJson: text('payload_json').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export type PlaylistResourceRow = typeof playlistResource.$inferSelect;
export type PlaylistResourceInsert = typeof playlistResource.$inferInsert;

/**
 * Per-channel auto-download settings. Device-local; the server only mirrors enabled channel ids
 * per installation for silent-push wakeups. `enabled_at` is the no-backfill watermark.
 */
export const channelAutoDownload = sqliteTable('channel_auto_download', {
  channelIdText: text('channel_id_text').primaryKey(),
  source: text('source').notNull(),
  /** Null means inherit the matching global. 0/1 is a channel override. */
  enabled: integer('enabled'),
  allowCellular: integer('allow_cellular'),
  preferredFormat: text('preferred_format'),
  allowAudio: integer('allow_audio'),
  allowVideo: integer('allow_video'),
  backfillCount: integer('backfill_count'),
  downloadAlbumOnSubscribe: integer('download_album_on_subscribe'),
  enabledAt: integer('enabled_at'),
  updatedAt: integer('updated_at').notNull(),
});

export type ChannelAutoDownloadRow = typeof channelAutoDownload.$inferSelect;
export type ChannelAutoDownloadInsert = typeof channelAutoDownload.$inferInsert;

/**
 * Device-local remembered download format for one channel. Kept on sign-out. Remapped when an
 * Add by RSS feed is promoted or a directory id moves. Cleared with the rest of the local library
 * on an API-host switch.
 */
export const channelDownloadFormat = sqliteTable('channel_download_format', {
  channelIdText: text('channel_id_text').primaryKey(),
  mediaType: text('media_type').notNull(),
  mime: text('mime'),
  fileExtension: text('file_extension'),
  bitrate: integer('bitrate'),
  height: integer('height'),
  title: text('title'),
  updatedAt: integer('updated_at').notNull(),
});

export type ChannelDownloadFormatRow = typeof channelDownloadFormat.$inferSelect;
export type ChannelDownloadFormatInsert = typeof channelDownloadFormat.$inferInsert;

/**
 * Idempotent auto-download ledger. An item is decided once so sync/push retries and user deletes
 * do not re-enqueue the same episode.
 */
export const autoDownloadCandidate = sqliteTable('auto_download_candidate', {
  itemIdText: text('item_id_text').primaryKey(),
  channelIdText: text('channel_id_text').notNull(),
  status: text('status').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export type AutoDownloadCandidateRow = typeof autoDownloadCandidate.$inferSelect;
export type AutoDownloadCandidateInsert = typeof autoDownloadCandidate.$inferInsert;

/**
 * Whole item payloads for items the car can start that no other table keeps whole.
 *
 * `live` rows are the account's broadcasting items, replaced wholesale by each live refresh and
 * cleared with the session. `download` rows live as long as the download row does. Both exist so
 * the phone can adopt an item the car started — chapters, people, funding, and value recipients
 * included — with no connection.
 */
export const playableItem = sqliteTable(
  'playable_item',
  {
    itemIdText: text('item_id_text').notNull(),
    source: text('source').notNull(),
    payloadJson: text('payload_json').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.itemIdText, table.source] }),
  })
);

export type PlayableItemRow = typeof playableItem.$inferSelect;
export type PlayableItemInsert = typeof playableItem.$inferInsert;

/**
 * Ids this device has already rewritten onto a survivor. A later pass that names the same pair
 * does not write those rows again.
 */
export const identityRemapApplied = sqliteTable('identity_remap_applied', {
  fromIdText: text('from_id_text').primaryKey(),
  toIdText: text('to_id_text').notNull(),
  appliedAt: integer('applied_at').notNull(),
});

export type IdentityRemapAppliedRow = typeof identityRemapApplied.$inferSelect;
export type IdentityRemapAppliedInsert = typeof identityRemapApplied.$inferInsert;

/** Full show notes per item; pinned while the item is downloaded. */
export const itemDescriptionCache = sqliteTable('item_description_cache', {
  itemIdText: text('item_id_text').primaryKey(),
  value: text('value'),
  preview: text('preview'),
  isTruncated: integer('is_truncated').notNull().default(0),
  linkUrl: text('link_url'),
  pinned: integer('pinned').notNull().default(0),
  fetchedAt: integer('fetched_at').notNull(),
});

export type ItemDescriptionCacheRow = typeof itemDescriptionCache.$inferSelect;
export type ItemDescriptionCacheInsert = typeof itemDescriptionCache.$inferInsert;

/**
 * Signed-out subscriptions read once from the previous app's storage.
 *
 * Device data: ending a session does not delete these rows. `cached_feed_url` has no userinfo.
 * A feed password and the sign-in token are not columns here.
 */
export const v4CarryoverEntry = sqliteTable(
  'v4_carryover_entry',
  {
    legacyKind: text('legacy_kind').notNull(),
    legacyId: text('legacy_id').notNull(),
    cachedFeedUrl: text('cached_feed_url'),
    cachedTitle: text('cached_title'),
    status: text('status').notNull(),
    attempts: integer('attempts').notNull().default(0),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.legacyKind, table.legacyId] }),
  })
);

export type V4CarryoverEntryRow = typeof v4CarryoverEntry.$inferSelect;
export type V4CarryoverEntryInsert = typeof v4CarryoverEntry.$inferInsert;

/**
 * Media files from a finished read of the previous app's download lists and folders.
 *
 * Device data: ending a session does not delete these rows. URLs have no userinfo.
 * `adopted_file_name` is a name under `downloads/`, never an absolute path. A feed password,
 * username, and auth header are not columns here.
 */
export const v4DownloadCarryoverEntry = sqliteTable(
  'v4_download_carryover_entry',
  {
    fileKey: text('file_key').primaryKey(),
    source: text('source').notNull(),
    orphanRoot: text('orphan_root'),
    legacyEpisodeId: text('legacy_episode_id'),
    legacyExtension: text('legacy_extension').notNull(),
    isAddByRss: integer('is_add_by_rss').notNull().default(0),
    legacyPodcastId: text('legacy_podcast_id'),
    addByRssFeedUrl: text('add_by_rss_feed_url'),
    podcastFeedUrl: text('podcast_feed_url'),
    podcastIndexId: text('podcast_index_id'),
    podcastGuid: text('podcast_guid'),
    podcastTitle: text('podcast_title'),
    podcastImageUrl: text('podcast_image_url'),
    episodeGuid: text('episode_guid'),
    mediaUrl: text('media_url'),
    episodeTitle: text('episode_title'),
    episodePubDateMs: integer('episode_pub_date_ms'),
    episodeDurationSeconds: integer('episode_duration_seconds'),
    episodeMediaType: text('episode_media_type'),
    episodeImageUrl: text('episode_image_url'),
    status: text('status').notNull(),
    attempts: integer('attempts').notNull().default(0),
    adoptedFileName: text('adopted_file_name'),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => ({
    statusIdx: index('idx_v4_download_carryover_status').on(table.status),
  })
);

export type V4DownloadCarryoverEntryRow = typeof v4DownloadCarryoverEntry.$inferSelect;
export type V4DownloadCarryoverEntryInsert = typeof v4DownloadCarryoverEntry.$inferInsert;

/**
 * An Add by RSS episode that exists only on this phone, backed by a download.
 *
 * Device data: kept through sign-in and sign-out, removed when its feed is removed, and cleared
 * with the rest of SQLite when the API address changes. `item_bundle_json` is one compat item
 * bundle. The enclosure URL is the media URL only; a feed password is not stored here.
 */
export const addByRssLocalEpisode = sqliteTable(
  'add_by_rss_local_episode',
  {
    downloadIdText: text('download_id_text').primaryKey(),
    feedUrl: text('feed_url').notNull(),
    itemBundleJson: text('item_bundle_json').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => ({
    feedUrlIdx: index('idx_add_by_rss_local_episode_feed_url').on(table.feedUrl),
  })
);

export type AddByRssLocalEpisodeRow = typeof addByRssLocalEpisode.$inferSelect;
export type AddByRssLocalEpisodeInsert = typeof addByRssLocalEpisode.$inferInsert;

/**
 * Followed accounts for Home. Account data: dropped when the session ends.
 * `list_index` is the order of the last successful refresh.
 */
export const followedAccount = sqliteTable('followed_account', {
  idText: text('id_text').primaryKey(),
  listIndex: integer('list_index').notNull(),
  payloadJson: text('payload_json').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export type FollowedAccountRow = typeof followedAccount.$inferSelect;

/**
 * Followed people for Home. Account data: dropped when the session ends.
 * `list_index` is the order of the last successful refresh.
 */
export const followedPerson = sqliteTable('followed_person', {
  idText: text('id_text').primaryKey(),
  listIndex: integer('list_index').notNull(),
  payloadJson: text('payload_json').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export type FollowedPersonRow = typeof followedPerson.$inferSelect;
