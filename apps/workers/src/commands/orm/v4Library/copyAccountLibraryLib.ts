import type { QueueResourceMigrationTier } from '@podverse/helpers';
import {
  ADD_BY_RSS_FEED_TIERS,
  DATABASE_CONSTANTS,
  DEFAULT_MAX_ADD_BY_RSS_FEEDS,
  DEFAULT_MAX_FOLLOWS,
  FOLLOW_LIMIT_TIERS,
  isUnlimitedAddByRssFeedLimit,
  isUnlimitedFollowLimit,
  QUEUE_RESOURCE_DEFAULT_LIMIT,
  QUEUE_RESOURCE_LIMIT_TIERS,
  queueResourceLimitFor,
  splitFeedUrlUserinfo,
  toNonEmptyTrimmedString,
} from '@podverse/helpers';
import { canonicalAddByRSSFeedUrl } from '@podverse/helpers-validation';

const INT4_MAX = 2147483647;

export type LibraryCount = {
  total: number;
  resolved: number;
  unresolved: number;
  archivedItem: number;
  snapshot: number;
  notSeeded: number;
  dropped: number;
  /** Rows the copy records in `legacy_pending_row`. Overlaps the other counts; not in `total`. */
  pending: number;
};

export type LibraryCopyReport = {
  subscriptions: LibraryCount;
  addByRss: LibraryCount;
  followsPlaylist: LibraryCount;
  followsUser: LibraryCount;
  playlists: LibraryCount;
  playlistMembers: LibraryCount;
  playlistOrderDropped: number;
  clips: LibraryCount;
  clipsOfficialSkipped: number;
  queue: LibraryCount;
  history: LibraryCount;
  nowPlaying: LibraryCount;
};

export type V4PodcastKey = {
  id: string;
  podcastIndexId: string | null;
  podcastGuid: string | null;
  authorityUrl: string | null;
  isPublic: boolean;
  flagStatus: string | null;
  title?: string | null;
};

export type V4EpisodeKey = {
  id: string;
  podcastId: string | null;
  guid: string | null;
  mediaUrl: string | null;
  title: string | null;
  pubDate: string | null;
  isPublic: boolean;
};

export type V4MediaRefKey = {
  id: string;
  episodeId: string | null;
  official: boolean;
  owned: boolean;
  title?: string | null;
  description?: string | null;
  startTime?: number | null;
  endTime?: number | null;
  isPublic?: boolean;
};

export type V4PlaylistKey = {
  id: string;
  episodeIds: string[];
  mediaRefIds: string[];
  orderIds: string[];
  title?: string | null;
  description?: string | null;
  isPublic?: boolean;
  isDefault?: boolean;
  medium?: string | null;
};

export type V4PlaybackKey = {
  episodeId: string | null;
  mediaRefId: string | null;
  playbackPosition?: number | null;
  mediaFileDuration?: number | null;
  completed?: boolean;
  orderChangedDate?: string | null;
  queuePosition?: number | null;
};

export type V4LibrarySnapshot = {
  podcastIds: string[];
  podcasts: V4PodcastKey[];
  addByRssUrls: string[];
  playlistFollowIds: string[];
  userFollowIds: string[];
  playlists: V4PlaylistKey[];
  clips: V4MediaRefKey[];
  mediaRefs: V4MediaRefKey[];
  episodes: V4EpisodeKey[];
  queue: V4PlaybackKey[];
  history: V4PlaybackKey[];
  nowPlaying: V4PlaybackKey[];
};

export type LocalCatalog = {
  channelIdTexts: ReadonlySet<string>;
  channelByPodcastIndexId: ReadonlyMap<number, string>;
  channelByFeedUrl: ReadonlyMap<string, string>;
  channelByPodcastGuid: ReadonlyMap<string, string>;
  absorbSurvivorByPodcastIndexId: ReadonlyMap<number, string>;
  itemIdTexts: ReadonlySet<string>;
  itemGuidsByChannel: ReadonlyMap<string, ReadonlySet<string>>;
  itemEnclosuresByChannel: ReadonlyMap<string, ReadonlySet<string>>;
  itemTitlePubByChannel: ReadonlyMap<string, ReadonlySet<string>>;
  clipIdTexts: ReadonlySet<string>;
  playlistIdTexts: ReadonlySet<string>;
  accountIdTexts: ReadonlySet<string>;
  feedUrls: ReadonlySet<string>;
  /**
   * Channels whose feed parse has finished or failed and is not running. A clip or playlist
   * member with no item on one of these archives or snapshots; a later parse revives it.
   */
  attemptedChannelIdTexts: ReadonlySet<string>;
  /**
   * Channels whose feed is settled (`isV4MigrationFeedSettled`): a parse finished, or the
   * migration retries are used up or cancelled. Queue, history, and now playing drop for a
   * missing item only on one of these.
   */
  settledChannelIdTexts: ReadonlySet<string>;
};

/** Which parse state ends the wait for a missing item. */
type ParseReadiness = 'attempted' | 'settled';

export type PendingRowKind =
  | 'follow_account'
  | 'follow_playlist'
  | 'playlist_clip'
  | 'history'
  | 'queue'
  | 'now_playing'
  | 'snapshot_clip'
  | 'snapshot_playlist_member'
  | 'subscription';

export type PendingRowStatus = 'unresolved' | 'resolved' | 'dropped';

type CountKind = Exclude<keyof LibraryCount, 'total' | 'pending'>;

/**
 * What the copy can do with one v4 episode reference.
 * - resolved: a local item matches.
 * - waiting: the show will be seeded, or its feed has not reached the readiness the caller
 *   asked for. For clips and playlist members that is a first parse that finished or failed,
 *   and only while v4 still lists the episode. For playback it is a settled feed.
 * - archive: the show is local or will be seeded but v4 hid the episode because it left the
 *   feed. The copy creates an Archived item with the v4 id, guid, and enclosure, so a later
 *   parse reactivates it if the episode returns.
 * - gone: no v5 show will exist (missing, hidden, spam, or takedown podcast, or one with no
 *   authority URL to parse), the v4 episode row is missing, or it has neither a guid nor a
 *   media url.
 */
export type EpisodeDecision = 'resolved' | 'waiting' | 'archive' | 'gone';

type EpisodeOutcome = EpisodeDecision;

const UNSEEDED_FLAG_STATUSES: ReadonlySet<string> = new Set(['spam', 'takedown']);

function emptyCount(): LibraryCount {
  return {
    total: 0,
    resolved: 0,
    unresolved: 0,
    archivedItem: 0,
    snapshot: 0,
    notSeeded: 0,
    dropped: 0,
    pending: 0,
  };
}

function tally(count: LibraryCount, kind: CountKind, recordsPending = false): void {
  count.total += 1;
  count[kind] += 1;
  if (recordsPending) {
    count.pending += 1;
  }
}

/** A clip or playlist member is recorded while it waits, and as a snapshot to re-attach. */
function keptRowRecordsPending(kind: CountKind): boolean {
  return kind === 'unresolved' || kind === 'snapshot';
}

/**
 * A Podcast Index id that fits the v5 integer column. Other text stays off that match.
 */
export function parsePodcastIndexId(value: string | null): number | null {
  const text = toNonEmptyTrimmedString(value);
  if (text === null || !/^(0|[1-9]\d*)$/.test(text)) {
    return null;
  }
  const parsed = Number(text);
  if (!Number.isSafeInteger(parsed) || parsed > INT4_MAX) {
    return null;
  }
  return parsed;
}

/** UTC second, used for the title and pub date item match. */
export function pubDateSecond(value: string | null): string | null {
  const text = toNonEmptyTrimmedString(value);
  if (text === null) {
    return null;
  }
  const time = Date.parse(text);
  if (Number.isNaN(time)) {
    return null;
  }
  return String(Math.floor(time / 1000));
}

/**
 * The local channel a v4 podcast attaches to. An applied absorb merge wins.
 */
export function podcastChannelIdText(podcast: V4PodcastKey, catalog: LocalCatalog): string | null {
  const podcastIndexId = parsePodcastIndexId(podcast.podcastIndexId);
  if (podcastIndexId !== null) {
    const survivor = catalog.absorbSurvivorByPodcastIndexId.get(podcastIndexId);
    if (survivor !== undefined) {
      return survivor;
    }
  }
  if (catalog.channelIdTexts.has(podcast.id)) {
    return podcast.id;
  }
  if (podcastIndexId !== null) {
    const byPodcastIndex = catalog.channelByPodcastIndexId.get(podcastIndexId);
    if (byPodcastIndex !== undefined) {
      return byPodcastIndex;
    }
  }
  const authorityUrl = toNonEmptyTrimmedString(podcast.authorityUrl);
  if (authorityUrl !== null) {
    const byUrl = catalog.channelByFeedUrl.get(authorityUrl);
    if (byUrl !== undefined) {
      return byUrl;
    }
  }
  const podcastGuid = toNonEmptyTrimmedString(podcast.podcastGuid);
  if (podcastGuid !== null) {
    const byGuid = catalog.channelByPodcastGuid.get(podcastGuid);
    if (byGuid !== undefined) {
      return byGuid;
    }
  }
  return null;
}

/**
 * True when the catalog seed creates a v5 show for this podcast: public, not spam or
 * takedown, with a Podcast Index id that fits the v5 feed column.
 */
export function isSeedablePodcast(podcast: V4PodcastKey): boolean {
  if (!podcast.isPublic) {
    return false;
  }
  const flagStatus = toNonEmptyTrimmedString(podcast.flagStatus);
  if (flagStatus !== null && UNSEEDED_FLAG_STATUSES.has(flagStatus)) {
    return false;
  }
  return parsePodcastIndexId(podcast.podcastIndexId) !== null;
}

/** True when the catalog seed creates and parses this show, which also needs an authority URL. */
export function seedCreatesShow(podcast: V4PodcastKey): boolean {
  return isSeedablePodcast(podcast) && toNonEmptyTrimmedString(podcast.authorityUrl) !== null;
}

/**
 * Channel ids the snapshot can already see. Item lookup uses this list.
 */
export function matchedChannelIdTexts(
  snapshot: V4LibrarySnapshot,
  catalog: LocalCatalog
): string[] {
  const channelIds = new Set<string>();
  for (const podcast of snapshot.podcasts) {
    const channelIdText = podcastChannelIdText(podcast, catalog);
    if (channelIdText !== null) {
      channelIds.add(channelIdText);
    }
  }
  return [...channelIds];
}

type ClassifyContext = {
  podcasts: ReadonlyMap<string, V4PodcastKey>;
  episodes: ReadonlyMap<string, V4EpisodeKey>;
  mediaRefs: ReadonlyMap<string, V4MediaRefKey>;
  podcastChannels: ReadonlyMap<string, string>;
  catalog: LocalCatalog;
};

function hasLocalItem(
  episode: V4EpisodeKey,
  channelIdText: string | null,
  catalog: LocalCatalog
): boolean {
  if (catalog.itemIdTexts.has(episode.id)) {
    return true;
  }
  if (channelIdText === null) {
    return false;
  }
  const guid = toNonEmptyTrimmedString(episode.guid);
  if (guid !== null && catalog.itemGuidsByChannel.get(channelIdText)?.has(guid) === true) {
    return true;
  }
  const mediaUrl = toNonEmptyTrimmedString(episode.mediaUrl);
  if (
    mediaUrl !== null &&
    catalog.itemEnclosuresByChannel.get(channelIdText)?.has(mediaUrl) === true
  ) {
    return true;
  }
  const title = toNonEmptyTrimmedString(episode.title);
  const pubSecond = pubDateSecond(episode.pubDate);
  return (
    title !== null &&
    pubSecond !== null &&
    catalog.itemTitlePubByChannel.get(channelIdText)?.has(`${title}\n${pubSecond}`) === true
  );
}

function episodeOutcome(
  episodeId: string | null,
  context: ClassifyContext,
  readiness: ParseReadiness
): EpisodeOutcome {
  const id = toNonEmptyTrimmedString(episodeId);
  const episode = id === null ? undefined : context.episodes.get(id);
  if (episode === undefined) {
    return 'gone';
  }
  const podcastId = toNonEmptyTrimmedString(episode.podcastId);
  const channelIdText =
    podcastId === null ? null : (context.podcastChannels.get(podcastId) ?? null);
  if (hasLocalItem(episode, channelIdText, context.catalog)) {
    return 'resolved';
  }
  const podcast = podcastId === null ? undefined : context.podcasts.get(podcastId);
  const showWillExist =
    channelIdText !== null || (podcast !== undefined && seedCreatesShow(podcast));
  if (!showWillExist) {
    return 'gone';
  }
  if (readiness === 'settled') {
    const settled =
      channelIdText !== null && context.catalog.settledChannelIdTexts.has(channelIdText);
    if (!settled) {
      return 'waiting';
    }
  } else if (episode.isPublic) {
    const attempted =
      channelIdText !== null && context.catalog.attemptedChannelIdTexts.has(channelIdText);
    if (!attempted) {
      return 'waiting';
    }
  }
  if (
    toNonEmptyTrimmedString(episode.guid) === null &&
    toNonEmptyTrimmedString(episode.mediaUrl) === null
  ) {
    return 'gone';
  }
  return 'archive';
}

/** A user clip or a playlist member is never dropped for a missing episode. */
function keptRowKind(outcome: EpisodeOutcome): CountKind {
  switch (outcome) {
    case 'resolved':
      return 'resolved';
    case 'waiting':
      return 'unresolved';
    case 'archive':
      return 'archivedItem';
    case 'gone':
      return 'snapshot';
  }
}

/**
 * v5 keeps queue, history, and now playing only for Active items
 * (`pruneNonActiveItemBackedQueueResourceRows`). The playback decision waits for a settled
 * feed, so a drop here means no further migration parse will create the item.
 */
function playbackRowKind(outcome: EpisodeOutcome): CountKind {
  switch (outcome) {
    case 'resolved':
      return 'resolved';
    case 'waiting':
      return 'unresolved';
    case 'archive':
    case 'gone':
      return 'dropped';
  }
}

function classifyPlayback(row: V4PlaybackKey, context: ClassifyContext): CountKind {
  const episodeId = toNonEmptyTrimmedString(row.episodeId);
  const mediaRefId = toNonEmptyTrimmedString(row.mediaRefId);
  if (mediaRefId !== null) {
    const mediaRef = context.mediaRefs.get(mediaRefId);
    if (mediaRef === undefined || mediaRef.official) {
      return episodeId === null
        ? 'dropped'
        : playbackRowKind(episodeOutcome(episodeId, context, 'settled'));
    }
    return playbackRowKind(episodeOutcome(mediaRef.episodeId ?? episodeId, context, 'settled'));
  }
  if (episodeId === null) {
    return 'dropped';
  }
  return playbackRowKind(episodeOutcome(episodeId, context, 'settled'));
}

/** The v4 id a playback row is recorded under: its clip when it has one, else its episode. */
export function playbackLegacyId(row: V4PlaybackKey): string | null {
  return toNonEmptyTrimmedString(row.mediaRefId) ?? toNonEmptyTrimmedString(row.episodeId);
}

/**
 * How a playback row that names a mediaRef is stored. A blank id is not a clip. When the
 * clip was written, the row is that clip. An official chapter or soundbite is its episode.
 * Any other mediaRef waits until that clip exists, including one missing from the snapshot.
 */
export type ClipPointerOutcome =
  | { kind: 'clip' }
  | { kind: 'not_a_clip' }
  | { kind: 'stand_in'; status: 'unresolved'; reason: 'clip_not_copied' }
  | { kind: 'stand_in'; status: 'resolved'; reason: 'official_as_item' };

export function clipPointerOutcome(
  mediaRefId: string | null,
  mediaRef: { official: boolean } | undefined,
  clipWritten: boolean
): ClipPointerOutcome {
  if (mediaRefId === null || mediaRefId.trim() === '') {
    return { kind: 'not_a_clip' };
  }
  if (clipWritten) {
    return { kind: 'clip' };
  }
  if (mediaRef?.official === true) {
    return { kind: 'stand_in', status: 'resolved', reason: 'official_as_item' };
  }
  return { kind: 'stand_in', status: 'unresolved', reason: 'clip_not_copied' };
}

/**
 * True when playback will store this mediaRef as a clip: it is already in v5, or this
 * account's copy writes it before the queue. A clip still waiting on its feed is not written.
 */
function playbackClipWritten(
  mediaRefId: string,
  mediaRef: V4MediaRefKey | undefined,
  context: ClassifyContext
): boolean {
  if (context.catalog.clipIdTexts.has(mediaRefId)) {
    return true;
  }
  if (mediaRef === undefined || !mediaRef.owned || mediaRef.official) {
    return false;
  }
  return episodeOutcome(mediaRef.episodeId, context, 'attempted') !== 'waiting';
}

function tallyPlayback(count: LibraryCount, row: V4PlaybackKey, context: ClassifyContext): void {
  const kind = classifyPlayback(row, context);
  const mediaRefId = toNonEmptyTrimmedString(row.mediaRefId);
  const mediaRef = mediaRefId === null ? undefined : context.mediaRefs.get(mediaRefId);
  const pointer = clipPointerOutcome(
    mediaRefId,
    mediaRef,
    mediaRefId !== null && playbackClipWritten(mediaRefId, mediaRef, context)
  );
  const standIn = kind === 'resolved' && pointer.kind === 'stand_in';
  tally(count, kind, (kind !== 'resolved' && playbackLegacyId(row) !== null) || standIn);
}

/**
 * The `legacy_pending_row` status for a playback row that has no Active item. Null when the
 * row is written.
 */
export function playbackPendingStatus(
  decision: EpisodeDecision
): { status: PendingRowStatus; reason: string } | null {
  switch (decision) {
    case 'resolved':
      return null;
    case 'waiting':
      return { status: 'unresolved', reason: 'waiting_parse' };
    case 'archive':
      return { status: 'dropped', reason: 'episode_left_feed' };
    case 'gone':
      return { status: 'dropped', reason: 'no_item' };
  }
}

/** The `legacy_pending_row` status for a subscription with no local channel. */
export function subscriptionPendingStatus(podcast: V4PodcastKey | undefined): {
  status: PendingRowStatus;
  reason: string;
} {
  if (podcast !== undefined && seedCreatesShow(podcast)) {
    return { status: 'unresolved', reason: 'waiting_seed' };
  }
  return { status: 'dropped', reason: 'not_seeded' };
}

/**
 * A clip in a playlist. The owner's own clip follows the clip rules. Another user's clip
 * exists in v5 only after that account is copied, so it waits for that copy.
 */
function classifyPlaylistClip(mediaRef: V4MediaRefKey, context: ClassifyContext): CountKind {
  if (mediaRef.official) {
    return 'dropped';
  }
  if (context.catalog.clipIdTexts.has(mediaRef.id)) {
    return 'resolved';
  }
  if (!mediaRef.owned) {
    return 'unresolved';
  }
  return keptRowKind(episodeOutcome(mediaRef.episodeId, context, 'attempted'));
}

function classifyIdList(
  ids: string[],
  present: ReadonlySet<string>,
  count: LibraryCount,
  recordsPending: boolean
): void {
  for (const id of ids) {
    const text = toNonEmptyTrimmedString(id);
    if (text === null) {
      tally(count, 'dropped');
      continue;
    }
    const resolved = present.has(text);
    tally(count, resolved ? 'resolved' : 'unresolved', recordsPending && !resolved);
  }
}

/**
 * Counts one v4 library against rows already in v5.
 * - resolved: a local row matches, or the account that owns a created playlist is local.
 * - unresolved: waits on a show the seed creates and parses, on a feed whose parse
 *   has not finished or failed yet (playback: a feed that is not settled), or on another
 *   account's copy.
 * - archivedItem: the episode left its feed; the copy creates an Archived item for it.
 * - snapshot: no v5 show or episode will exist; the clip or playlist row keeps
 *   `removed_source` with the v4 titles and dates.
 * - notSeeded: a subscription to a podcast the seed skips.
 * - dropped: not copied.
 * - pending: rows the copy records in `legacy_pending_row` for a later replay.
 */
export function classifyLibraryCopy(
  snapshot: V4LibrarySnapshot,
  catalog: LocalCatalog
): LibraryCopyReport {
  const podcasts = new Map(snapshot.podcasts.map((podcast) => [podcast.id, podcast]));
  const episodes = new Map(snapshot.episodes.map((episode) => [episode.id, episode]));
  const mediaRefs = new Map(snapshot.mediaRefs.map((mediaRef) => [mediaRef.id, mediaRef]));
  const podcastChannels = new Map<string, string>();
  const context: ClassifyContext = { podcasts, episodes, mediaRefs, podcastChannels, catalog };
  for (const podcast of snapshot.podcasts) {
    const channelIdText = podcastChannelIdText(podcast, catalog);
    if (channelIdText !== null) {
      podcastChannels.set(podcast.id, channelIdText);
    }
  }

  const report: LibraryCopyReport = {
    subscriptions: emptyCount(),
    addByRss: emptyCount(),
    followsPlaylist: emptyCount(),
    followsUser: emptyCount(),
    playlists: emptyCount(),
    playlistMembers: emptyCount(),
    playlistOrderDropped: 0,
    clips: emptyCount(),
    clipsOfficialSkipped: 0,
    queue: emptyCount(),
    history: emptyCount(),
    nowPlaying: emptyCount(),
  };

  for (const podcastId of snapshot.podcastIds) {
    const text = toNonEmptyTrimmedString(podcastId);
    if (text === null) {
      tally(report.subscriptions, 'dropped');
      continue;
    }
    const podcast = podcasts.get(text);
    if (podcast === undefined) {
      tally(report.subscriptions, 'notSeeded', true);
      continue;
    }
    if (podcastChannels.has(podcast.id)) {
      tally(report.subscriptions, 'resolved');
      continue;
    }
    tally(report.subscriptions, seedCreatesShow(podcast) ? 'unresolved' : 'notSeeded', true);
  }

  for (const url of snapshot.addByRssUrls) {
    const text = toNonEmptyTrimmedString(url);
    if (text === null || addByRssFeedUrlForCopy(url) === null) {
      tally(report.addByRss, 'dropped');
      continue;
    }
    tally(report.addByRss, catalog.feedUrls.has(text) ? 'resolved' : 'unresolved');
  }

  classifyIdList(snapshot.playlistFollowIds, catalog.playlistIdTexts, report.followsPlaylist, true);
  classifyIdList(snapshot.userFollowIds, catalog.accountIdTexts, report.followsUser, true);

  for (const playlist of snapshot.playlists) {
    tally(report.playlists, 'resolved');
    const memberIds = new Set<string>();
    for (const episodeId of playlist.episodeIds) {
      const text = toNonEmptyTrimmedString(episodeId);
      if (text === null) {
        tally(report.playlistMembers, 'dropped');
        continue;
      }
      memberIds.add(text);
      const kind = keptRowKind(episodeOutcome(text, context, 'attempted'));
      tally(report.playlistMembers, kind, keptRowRecordsPending(kind));
    }
    for (const mediaRefId of playlist.mediaRefIds) {
      const text = toNonEmptyTrimmedString(mediaRefId);
      if (text === null) {
        tally(report.playlistMembers, 'dropped');
        continue;
      }
      memberIds.add(text);
      const mediaRef = mediaRefs.get(text);
      const kind = mediaRef === undefined ? 'dropped' : classifyPlaylistClip(mediaRef, context);
      // A clip member that was written points at its clip, whose own row carries any snapshot.
      tally(report.playlistMembers, kind, kind === 'unresolved');
    }
    for (const orderId of playlist.orderIds) {
      const text = toNonEmptyTrimmedString(orderId);
      if (text === null || !memberIds.has(text)) {
        report.playlistOrderDropped += 1;
      }
    }
  }

  for (const clip of snapshot.clips) {
    if (clip.official) {
      report.clipsOfficialSkipped += 1;
      continue;
    }
    if (catalog.clipIdTexts.has(clip.id)) {
      tally(report.clips, 'resolved');
      continue;
    }
    const kind = keptRowKind(episodeOutcome(clip.episodeId, context, 'attempted'));
    tally(report.clips, kind, keptRowRecordsPending(kind));
  }

  for (const row of snapshot.queue) {
    tallyPlayback(report.queue, row, context);
  }
  for (const row of snapshot.history) {
    tallyPlayback(report.history, row, context);
  }
  for (const row of snapshot.nowPlaying) {
    tallyPlayback(report.nowPlaying, row, context);
  }

  return report;
}

const LIST_POSITION_SCALE = 100000000;

/** `start` plus `index` steps of 0.00000001, as a numeric string. */
export function listPositionAt(start: number, index: number): string {
  const units = Math.round(start * LIST_POSITION_SCALE) + index;
  const sign = units < 0 ? '-' : '';
  const absolute = Math.abs(units);
  const whole = Math.floor(absolute / LIST_POSITION_SCALE);
  const fraction = String(absolute % LIST_POSITION_SCALE).padStart(8, '0');
  return `${sign}${whole}.${fraction}`;
}

/**
 * The same episode decision the counts use. The write attaches, waits, archives, or
 * snapshots from this and does not decide again. Clips and playlist members pass `attempted`;
 * queue, history, and now playing pass `settled`.
 */
export function episodeDecision(
  episodeId: string | null,
  snapshot: V4LibrarySnapshot,
  catalog: LocalCatalog,
  readiness: ParseReadiness
): EpisodeDecision {
  const podcasts = new Map(snapshot.podcasts.map((podcast) => [podcast.id, podcast]));
  const episodes = new Map(snapshot.episodes.map((episode) => [episode.id, episode]));
  const podcastChannels = new Map<string, string>();
  for (const podcast of snapshot.podcasts) {
    const channelIdText = podcastChannelIdText(podcast, catalog);
    if (channelIdText !== null) {
      podcastChannels.set(podcast.id, channelIdText);
    }
  }
  return episodeOutcome(
    episodeId,
    {
      podcasts,
      episodes,
      mediaRefs: new Map(),
      podcastChannels,
      catalog,
    },
    readiness
  );
}

/**
 * The copy writes only a listed tier up to this number. A larger count is reported for an
 * operator.
 */
export const MIGRATION_CAP_MAX = 10000;

export const ADD_BY_RSS_CAP = {
  defaultLimit: DEFAULT_MAX_ADD_BY_RSS_FEEDS,
  tiers: ADD_BY_RSS_FEED_TIERS,
} as const;

export const DIRECTORY_FOLLOW_CAP = {
  defaultLimit: DEFAULT_MAX_FOLLOWS,
  tiers: FOLLOW_LIMIT_TIERS,
} as const;

export type MigrationCapDecision =
  { outcome: 'default' } | { outcome: 'tier'; tier: number } | { outcome: 'needs_operator' };

export type AddByRssCopyPlan =
  | { action: 'copy'; writeTier: null; clearStored: boolean }
  | { action: 'copy'; writeTier: number; clearStored: false }
  | { action: 'needs_operator' }
  | { action: 'membership_status_missing' };

export type DirectoryFollowCopyPlan = {
  action: 'copy' | 'needs_operator';
  decision: MigrationCapDecision;
  writeTier: number | null;
};

type MigrationCapSpec = {
  readonly defaultLimit: number;
  readonly tiers: readonly number[];
};

export function decideMigrationCap(count: number, spec: MigrationCapSpec): MigrationCapDecision {
  if (count <= spec.defaultLimit) {
    return { outcome: 'default' };
  }
  const tier = spec.tiers.find((listed) => listed >= count);
  if (tier === undefined || tier > MIGRATION_CAP_MAX) {
    return { outcome: 'needs_operator' };
  }
  return { outcome: 'tier', tier };
}

/** Feed URL stored on an Add by RSS follow, or null when the value is not an http(s) URL. */
export function addByRssFeedUrlForCopy(url: string): string | null {
  const canonical = canonicalAddByRSSFeedUrl(url);
  if (canonical === null) {
    return null;
  }
  const max = DATABASE_CONSTANTS.varchar_url;
  return canonical.length <= max ? canonical : canonical.slice(0, max);
}

/**
 * Distinct add-by-RSS feeds after canonicalization. A value that is not an http(s) URL does
 * not count.
 */
export function countAddByRssFeeds(urls: readonly string[]): number {
  const feeds = new Set<string>();
  for (const url of urls) {
    const feedUrl = addByRssFeedUrlForCopy(url);
    if (feedUrl !== null) {
      feeds.add(feedUrl);
    }
  }
  return feeds.size;
}

/** Non-blank values that are not an http(s) feed URL. */
export function countAddByRssNotFeedUrl(urls: readonly string[]): number {
  let count = 0;
  for (const url of urls) {
    if (url.trim() === '') {
      continue;
    }
    if (addByRssFeedUrlForCopy(url) === null) {
      count += 1;
    }
  }
  return count;
}

function addByRssUrlHasUserinfo(url: string): boolean {
  const split = splitFeedUrlUserinfo(url);
  return split.username !== null || split.password !== null;
}

/**
 * Directory channel ids for matched add-by-RSS urls, and the urls that stay add-by-RSS.
 * Blank values and values that are not an http(s) URL are dropped. The rest are canonicalized
 * and the first of each is kept, in input order. A url with userinfo stays add-by-RSS, and so
 * does every other copy of that canonical url. The map is keyed by the canonical url.
 */
export function splitAddByRssUrlsByDirectoryMatch(
  urls: readonly string[],
  matchedChannelIdByUrl: ReadonlyMap<string, number>
): { directoryChannelIds: number[]; addByRssUrls: string[] } {
  const credentialed = new Set<string>();
  for (const url of urls) {
    if (!addByRssUrlHasUserinfo(url)) {
      continue;
    }
    const canonical = addByRssFeedUrlForCopy(url);
    if (canonical !== null) {
      credentialed.add(canonical);
    }
  }

  const directoryChannelIds: number[] = [];
  const addByRssUrls: string[] = [];
  const seenUrls = new Set<string>();
  const seenChannels = new Set<number>();
  for (const url of urls) {
    const canonical = addByRssFeedUrlForCopy(url);
    if (canonical === null || seenUrls.has(canonical)) {
      continue;
    }
    seenUrls.add(canonical);
    const channelId = credentialed.has(canonical)
      ? undefined
      : matchedChannelIdByUrl.get(canonical);
    if (channelId === undefined) {
      addByRssUrls.push(canonical);
      continue;
    }
    if (!seenChannels.has(channelId)) {
      seenChannels.add(channelId);
      directoryChannelIds.push(channelId);
    }
  }
  return { directoryChannelIds, addByRssUrls };
}

/** Distinct trimmed strings. Blank values do not count. */
export function countDistinctText(values: readonly string[]): number {
  const texts = new Set<string>();
  for (const value of values) {
    const trimmed = value.trim();
    if (trimmed !== '') {
      texts.add(trimmed);
    }
  }
  return texts.size;
}

/**
 * Podcast, playlist, and account follows added together. The same id in two lists counts in
 * both. An id that will not resolve still counts.
 */
export function countDirectoryFollows(ids: {
  podcastIds: readonly string[];
  playlistFollowIds: readonly string[];
  userFollowIds: readonly string[];
}): number {
  return (
    countDistinctText(ids.podcastIds) +
    countDistinctText(ids.playlistFollowIds) +
    countDistinctText(ids.userFollowIds)
  );
}

export function addByRssCopyPlan(
  count: number,
  stored: number | null,
  statusRowExists: boolean
): AddByRssCopyPlan {
  if (isUnlimitedAddByRssFeedLimit(stored)) {
    return { action: 'copy', writeTier: null, clearStored: false };
  }
  if (stored !== null && stored >= count) {
    return { action: 'copy', writeTier: null, clearStored: false };
  }
  const decision = decideMigrationCap(count, ADD_BY_RSS_CAP);
  if (decision.outcome === 'needs_operator') {
    return { action: 'needs_operator' };
  }
  if (decision.outcome === 'default') {
    if (stored !== null) {
      return { action: 'copy', writeTier: null, clearStored: true };
    }
    return { action: 'copy', writeTier: null, clearStored: false };
  }
  if (!statusRowExists) {
    return { action: 'membership_status_missing' };
  }
  return { action: 'copy', writeTier: decision.tier, clearStored: false };
}

/**
 * `legacy_id_map.resolve_key` on a `user` row whose v4 user lost its address to the other
 * letter case of it. `v5_id_text` is the account that kept the address; that row's library
 * is merged into it.
 */
export const EMAIL_CASE_TWIN_RESOLVE_KEY = 'email_case_twin';

/**
 * Distinct entries once a merged library joins the rows the account already has. Each key
 * names one follow, feed, or queue row, so an entry on both sides counts once. The result
 * goes to the same tier plan as a single account; a stored tier above it is kept.
 */
export function combinedDistinctCount(
  existing: Iterable<string>,
  incoming: Iterable<string>
): number {
  const keys = new Set<string>();
  for (const key of existing) {
    keys.add(key);
  }
  for (const key of incoming) {
    keys.add(key);
  }
  return keys.size;
}

/**
 * One key per follow a merged library brings, in the shape the account's own follow rows and
 * pending follow rows are read in: `channel:<channel id>` for a resolved show,
 * `subscription:<v4 id>` for one that is not, `playlist:<id>`, and `account:<account id>` or
 * `follow_account:<v4 id>`. A follow of the account itself is left out.
 */
export function mergedFollowKeys(input: {
  podcasts: ReadonlyArray<{ legacyId: string; channelId: number | null }>;
  extraChannelIds: readonly number[];
  playlistFollowIds: readonly string[];
  users: ReadonlyArray<{ legacyId: string; accountId: number | null }>;
  selfAccountId: number;
}): string[] {
  const keys: string[] = [];
  for (const podcast of input.podcasts) {
    keys.push(
      podcast.channelId === null
        ? `subscription:${podcast.legacyId}`
        : `channel:${podcast.channelId}`
    );
  }
  for (const channelId of input.extraChannelIds) {
    keys.push(`channel:${channelId}`);
  }
  for (const playlistId of input.playlistFollowIds) {
    const id = toNonEmptyTrimmedString(playlistId);
    if (id !== null) {
      keys.push(`playlist:${id}`);
    }
  }
  for (const user of input.users) {
    if (user.accountId === input.selfAccountId) {
      continue;
    }
    keys.push(
      user.accountId === null ? `follow_account:${user.legacyId}` : `account:${user.accountId}`
    );
  }
  return keys;
}

export function directoryFollowCopyPlan(count: number): DirectoryFollowCopyPlan {
  return directoryFollowWritePlan(count, null);
}

/**
 * Matched Add by RSS channels that are not already in the podcast-subscription channel set.
 * An unresolved podcast id stays in the base count, so the same show can be counted twice.
 * That only raises the tier.
 */
export function extraMatchedDirectoryChannelIds(
  matchedChannelIds: readonly number[],
  podcastChannelIds: ReadonlySet<number>
): number[] {
  const extra: number[] = [];
  const seen = new Set<number>();
  for (const channelId of matchedChannelIds) {
    if (seen.has(channelId) || podcastChannelIds.has(channelId)) {
      continue;
    }
    seen.add(channelId);
    extra.push(channelId);
  }
  return extra;
}

export function directoryFollowTotal(input: {
  podcastIds: readonly string[];
  playlistFollowIds: readonly string[];
  userFollowIds: readonly string[];
  extraMatchedChannelIds: readonly number[];
}): number {
  return (
    countDirectoryFollows({
      podcastIds: input.podcastIds,
      playlistFollowIds: input.playlistFollowIds,
      userFollowIds: input.userFollowIds,
    }) + input.extraMatchedChannelIds.length
  );
}

/**
 * The tier to store before the follow rows are copied.
 * Unlimited, or a stored number that already covers the count, is left unchanged.
 * A count past 10000 writes nothing and is needs_operator. Unlimited is never written.
 */
export function directoryFollowWritePlan(
  count: number,
  stored: number | null
): DirectoryFollowCopyPlan {
  const decision = decideMigrationCap(count, DIRECTORY_FOLLOW_CAP);
  if (isUnlimitedFollowLimit(stored) || (stored !== null && stored >= count)) {
    return { action: 'copy', decision, writeTier: null };
  }
  if (decision.outcome === 'needs_operator') {
    return { action: 'needs_operator', decision, writeTier: null };
  }
  if (decision.outcome !== 'tier') {
    return { action: 'copy', decision, writeTier: null };
  }
  if (stored !== null && stored >= decision.tier) {
    return { action: 'copy', decision, writeTier: null };
  }
  return { action: 'copy', decision, writeTier: decision.tier };
}

export type LibraryCopyGroup =
  | 'directory_follow'
  | 'add_by_rss'
  | 'archived_items'
  | 'clips'
  | 'playlists'
  | 'playback'
  | 'closeout';

export type LibraryGroupError = {
  group: LibraryCopyGroup;
  class: string;
};

function isErrorFields(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value !== '';
}

/**
 * Classifies a group refusal from `code` and `constraint` only. The message is left out
 * because it can contain a feed URL.
 */
export function libraryCopyErrorClass(error: unknown): string {
  if (isErrorFields(error)) {
    if (nonEmptyString(error.constraint)) {
      return `db_constraint:${error.constraint}`;
    }
    if (error.code === 'P0001') {
      return 'cap_refused';
    }
    if (nonEmptyString(error.code)) {
      return `db_constraint:${error.code}`;
    }
  }
  if (error instanceof Error) {
    return `unexpected:${error.name}`;
  }
  return 'unexpected:unknown';
}

/** True when every group committed and none was left for an operator. */
export function shouldSetLibraryCopiedAt(input: {
  groupErrors: readonly { class: string }[];
  needsOperatorGroups: readonly string[];
}): boolean {
  return input.groupErrors.length === 0 && input.needsOperatorGroups.length === 0;
}

/**
 * Playlist members in v4 order, then any episode or clip the order list omitted.
 * A blank id, an order entry that is not an episode or clip on this playlist, and a
 * repeated id are left out.
 */
export function orderedMembers(
  playlist: V4PlaylistKey
): Array<{ kind: 'episode' | 'clip'; id: string }> {
  const episodes = new Set(playlist.episodeIds);
  const clips = new Set(playlist.mediaRefIds);
  const ordered: Array<{ kind: 'episode' | 'clip'; id: string }> = [];
  const seen = new Set<string>();
  const push = (kind: 'episode' | 'clip', id: string): void => {
    if (toNonEmptyTrimmedString(id) === null || seen.has(id)) {
      return;
    }
    seen.add(id);
    ordered.push({ kind, id });
  };
  for (const id of playlist.orderIds) {
    if (episodes.has(id)) {
      push('episode', id);
    } else if (clips.has(id)) {
      push('clip', id);
    }
  }
  for (const id of playlist.episodeIds) {
    push('episode', id);
  }
  for (const id of playlist.mediaRefIds) {
    push('clip', id);
  }
  return ordered;
}

/** Matches the playlist resource trigger, which rejects the insert that would make row 10001. */
export const PLAYLIST_RESOURCE_LIMIT = 10000;

/**
 * Members `writePlaylistMember` would insert or record as pending. An official clip, or a
 * clip with no media ref, is omitted. A clip that is not local yet, and an episode that is
 * waiting or gone, still count: a later replay inserts the waiting rows.
 */
export function playlistRowsSubjectToResourceLimit<MediaRef extends { official: boolean }>(
  playlist: V4PlaylistKey,
  mediaRefs: ReadonlyMap<string, MediaRef>
): number {
  let count = 0;
  for (const member of orderedMembers(playlist)) {
    if (member.kind === 'clip') {
      const mediaRef = mediaRefs.get(member.id);
      if (mediaRef === undefined || mediaRef.official) {
        continue;
      }
    }
    count += 1;
  }
  return count;
}

/** v4 playlist ids that would exceed the playlist resource limit. */
export function playlistsOverLimitFromSnapshot(snapshot: V4LibrarySnapshot): string[] {
  const mediaRefs = new Map(snapshot.mediaRefs.map((mediaRef) => [mediaRef.id, mediaRef]));
  const overLimit: string[] = [];
  for (const playlist of snapshot.playlists) {
    if (playlistRowsSubjectToResourceLimit(playlist, mediaRefs) > PLAYLIST_RESOURCE_LIMIT) {
      overLimit.push(playlist.id);
    }
  }
  return overLimit;
}

/** v4 `isPublic = false` is "Only with link", which is v5 unlisted. */
export function v5SharableStatusForV4(isPublic: boolean | null | undefined): 'public' | 'unlisted' {
  return isPublic === true ? 'public' : 'unlisted';
}

export type QueueTrimZone = 'now' | 'upcoming' | 'history';

export type QueueTrimRow = {
  zone: QueueTrimZone;
  /** Lower values are earlier upcoming rows, or older history. */
  sort: number;
};

/**
 * Rows that stay under the queue cap. Upcoming and now playing stay while history is over
 * the limit. Oldest history is dropped first. When history is gone and the list is still
 * over the limit, now playing goes, then upcoming from the start.
 */
export function trimQueueToResourceLimit<T extends QueueTrimRow>(
  rows: readonly T[],
  limit: number
): { kept: T[]; historyTrimmed: number } {
  const indexed = rows.map((row, index) => ({ row, index }));
  const bySort = (zone: QueueTrimZone): T[] =>
    indexed
      .filter((entry) => entry.row.zone === zone)
      .sort((left, right) => left.row.sort - right.row.sort || left.index - right.index)
      .map((entry) => entry.row);
  const now = bySort('now');
  const upcoming = bySort('upcoming');
  const history = bySort('history');
  const protectedRows = [...now, ...upcoming];
  if (!Number.isFinite(limit) || limit < 0) {
    return { kept: [], historyTrimmed: history.length };
  }
  const overflow = protectedRows.length + history.length - limit;
  if (overflow <= 0) {
    return { kept: [...protectedRows, ...history], historyTrimmed: 0 };
  }
  const historyDrop = Math.min(overflow, history.length);
  const historyKept = history.slice(historyDrop);
  const stillOver = protectedRows.length + historyKept.length - limit;
  const protectedKept = stillOver > 0 ? protectedRows.slice(stillOver) : protectedRows;
  return { kept: [...protectedKept, ...historyKept], historyTrimmed: historyDrop };
}

/**
 * How many rows one queue may hold for this copy. A count past the last tier keeps that
 * many rows and writes no tier. A higher stored tier is left in place.
 */
export function queueCopyTrimLimit(
  stored: number | null,
  decision: QueueResourceMigrationTier
): number {
  const maxTier = QUEUE_RESOURCE_LIMIT_TIERS[QUEUE_RESOURCE_LIMIT_TIERS.length - 1];
  const maxRows = maxTier ?? QUEUE_RESOURCE_DEFAULT_LIMIT;
  if (decision.outcome === 'needs_operator') {
    return maxRows;
  }
  if (decision.outcome === 'tier') {
    if (stored !== null && stored > decision.tier) {
      return queueResourceLimitFor(stored);
    }
    return queueResourceLimitFor(decision.tier);
  }
  return queueResourceLimitFor(stored);
}
