import { and, count, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import * as FileSystem from 'expo-file-system/legacy';

import type { DTOVerifiedPublisher } from '@podverse/helpers/dto';

import { resolveStoredDownloadFilePath } from '../../downloads/downloadStorage';
import type {
  DownloadKind,
  DownloadMediaType,
  DownloadPatch,
  DownloadRecord,
  DownloadStatus,
} from '../../downloads/downloadTypes';
import {
  isDownloadKind,
  isDownloadMediaType,
  isDownloadStatus,
} from '../../downloads/downloadTypes';
import {
  groupUnsubscribedDownloadChannels,
  type UnsubscribedDownloadChannel,
} from '../../downloads/unsubscribedDownloadChannels';
import { homeFeedRefresh } from '../../lib/home/homeFeedRefresh';
import { getDb, initializeDatabase, isDTOItem, safeJsonParse, schema } from '../db';
import type { DownloadRow } from '../db/schema';
import { projectDownloadsIndexToNativeCache } from '../nativeCache';
import { itemDescriptionCacheRepository } from './itemDescriptionCacheRepository';
import { playableItemRepository } from './playableItemRepository';

const rowToRecord = (row: DownloadRow): DownloadRecord => {
  const mediaType: DownloadMediaType = isDownloadMediaType(row.mediaType) ? row.mediaType : 'audio';
  const kind: DownloadKind = isDownloadKind(row.kind) ? row.kind : 'podcast';
  const status: DownloadStatus = isDownloadStatus(row.status) ? row.status : 'queued';
  return {
    itemIdText: row.itemIdText,
    enclosureUri: row.enclosureUri,
    enclosureUrlHash: row.enclosureUrlHash,
    enclosureMime: row.enclosureMime,
    mediaType,
    kind,
    fileExtension: row.fileExtension,
    filePath: row.filePath,
    byteSize: row.byteSize,
    bytesDownloaded: row.bytesDownloaded,
    status,
    title: row.title,
    artworkUrl: row.artworkUrl,
    channelIdText: row.channelIdText ?? null,
    channelTitle: row.channelTitle ?? null,
    dismissedFromList: row.dismissedFromList === 1,
    errorReason: row.errorReason,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

const recordToRow = (record: DownloadRecord): DownloadRow => ({
  itemIdText: record.itemIdText,
  enclosureUri: record.enclosureUri,
  enclosureUrlHash: record.enclosureUrlHash,
  enclosureMime: record.enclosureMime,
  mediaType: record.mediaType,
  kind: record.kind,
  fileExtension: record.fileExtension,
  filePath: record.filePath,
  byteSize: record.byteSize,
  bytesDownloaded: record.bytesDownloaded,
  status: record.status,
  title: record.title,
  artworkUrl: record.artworkUrl,
  channelIdText: record.channelIdText,
  channelTitle: record.channelTitle,
  dismissedFromList: record.dismissedFromList ? 1 : 0,
  errorReason: record.errorReason,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt,
});

const UPDATE_CHUNK_SIZE = 200;

const chunked = <T>(values: readonly T[], size: number): T[][] => {
  const chunks: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size));
  }
  return chunks;
};

/**
 * Channel-wide verified publishers stored on the followed music channel item behind each
 * completed download, keyed by item id_text. Reads the download to channel_item join; a download
 * whose channel this device does not follow, or whose stored item has no publishers, has no entry.
 */
const readFollowedMusicPublishers = async (
  itemIdTexts: readonly string[] | null
): Promise<Map<string, DTOVerifiedPublisher[]>> => {
  const byItem = new Map<string, DTOVerifiedPublisher[]>();
  if (itemIdTexts !== null && itemIdTexts.length === 0) {
    return byItem;
  }
  const rows = await getDb()
    .select({
      itemIdText: schema.download.itemIdText,
      payloadJson: schema.channelItem.payloadJson,
    })
    .from(schema.download)
    .innerJoin(schema.channelItem, eq(schema.channelItem.itemIdText, schema.download.itemIdText))
    .innerJoin(
      schema.subscribedChannel,
      eq(schema.subscribedChannel.idText, schema.channelItem.channelIdText)
    )
    .where(
      and(
        eq(schema.download.status, 'complete'),
        eq(schema.subscribedChannel.medium, 'music'),
        itemIdTexts === null ? undefined : inArray(schema.download.itemIdText, [...itemIdTexts])
      )
    );
  for (const row of rows) {
    const parsedItem = safeJsonParse(row.payloadJson);
    const item = isDTOItem(parsedItem) ? parsedItem : null;
    const publishers = item?.channel?.verified_publishers ?? item?.channel_wide_verified_publishers;
    if (Array.isArray(publishers) && publishers.length > 0) {
      byItem.set(row.itemIdText, publishers);
    }
  }
  return byItem;
};

/**
 * Project the current set of completed downloads (files that exist on disk) to the native cache so
 * CarPlay / Android Auto / watch can list offline episodes without SQLite. Called after every
 * mutation (see nativeCache/projection.ts and the mobile-data-layer skill).
 */
const refreshNativeCacheProjection = async (): Promise<void> => {
  const rows = await getDb()
    .select({
      itemIdText: schema.download.itemIdText,
      title: schema.download.title,
      filePath: schema.download.filePath,
      status: schema.download.status,
      artworkUrl: schema.download.artworkUrl,
      enclosureUri: schema.download.enclosureUri,
      byteSize: schema.download.byteSize,
      channelTitle: schema.download.channelTitle,
    })
    .from(schema.download)
    .where(eq(schema.download.status, 'complete'));

  const publishersByItem = await readFollowedMusicPublishers(null);
  const { verifiedArtistNames } = await import('../../lib/playback/verifiedArtists');

  await projectDownloadsIndexToNativeCache({
    entries: rows.flatMap((row) => {
      if (row.filePath === null) {
        return [];
      }
      return [
        {
          idText: row.itemIdText,
          title: row.title ?? row.itemIdText,
          filePath: row.filePath,
          artworkUrl: row.artworkUrl,
          mediaUrl: row.enclosureUri,
          bytes: row.byteSize,
          channelTitle: row.channelTitle,
          artist: verifiedArtistNames({
            channel: { verified_publishers: publishersByItem.get(row.itemIdText) },
          }),
        },
      ];
    }),
  });
};

export type { UnsubscribedDownloadChannel };

/**
 * Downloads index repository — the source of truth for the phone Downloads library and
 * local-file playback. Only progressive (non-live, non-HLS) items reach here; eligibility is gated
 * by `isItemDownloadable` at the call site before `upsert`. Every mutation projects the completed
 * set to the native cache (see mobile-data-layer skill).
 */
export const downloadsRepository = {
  /** All downloads, most-recently-updated first (offline-capable list). */
  list: async (): Promise<DownloadRecord[]> => {
    await initializeDatabase();
    const rows = await getDb()
      .select()
      .from(schema.download)
      .orderBy(desc(schema.download.updatedAt));
    return rows.map(rowToRecord);
  },

  /** Downloads in a given status (e.g. `complete` for the library, `queued` to drive the runner). */
  listByStatus: async (status: DownloadStatus): Promise<DownloadRecord[]> => {
    await initializeDatabase();
    const rows = await getDb()
      .select()
      .from(schema.download)
      .where(eq(schema.download.status, status))
      .orderBy(desc(schema.download.updatedAt));
    return rows.map(rowToRecord);
  },

  /**
   * Finished downloads for one channel, most-recently-updated first.
   *
   * Prefers the persisted `channel_id_text` on the download row. Also includes rows that predate
   * that column when `channel_item` still ties the item to this channel.
   */
  listCompleteByChannel: async (channelIdText: string): Promise<DownloadRecord[]> => {
    await initializeDatabase();
    const fromColumn = await getDb()
      .select()
      .from(schema.download)
      .where(
        and(
          eq(schema.download.status, 'complete'),
          eq(schema.download.channelIdText, channelIdText)
        )
      )
      .orderBy(desc(schema.download.updatedAt));

    const fromJoin = await getDb()
      .select({ download: schema.download })
      .from(schema.download)
      .innerJoin(schema.channelItem, eq(schema.channelItem.itemIdText, schema.download.itemIdText))
      .where(
        and(
          eq(schema.download.status, 'complete'),
          eq(schema.channelItem.channelIdText, channelIdText),
          sql`${schema.download.channelIdText} IS NULL`
        )
      )
      .orderBy(desc(schema.download.updatedAt));

    const byId = new Map<string, DownloadRecord>();
    for (const row of fromColumn) {
      byId.set(row.itemIdText, rowToRecord(row));
    }
    for (const row of fromJoin) {
      if (!byId.has(row.download.itemIdText)) {
        byId.set(row.download.itemIdText, rowToRecord(row.download));
      }
    }

    return [...byId.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  },

  /**
   * How many finished downloads each channel has, keyed by channel `id_text`.
   *
   * Prefers the persisted `channel_id_text` on the download row (survives unsubscribe). Falls back
   * to joining `channel_item` for rows that predate that column.
   */
  countCompletedByChannel: async (): Promise<Map<string, number>> => {
    await initializeDatabase();
    const fromColumn = await getDb()
      .select({
        channelIdText: schema.download.channelIdText,
        downloadedCount: count(schema.download.itemIdText),
      })
      .from(schema.download)
      .where(and(eq(schema.download.status, 'complete'), isNotNull(schema.download.channelIdText)))
      .groupBy(schema.download.channelIdText);

    const result = new Map<string, number>();
    for (const row of fromColumn) {
      if (row.channelIdText !== null) {
        result.set(row.channelIdText, row.downloadedCount);
      }
    }

    const fromJoin = await getDb()
      .select({
        channelIdText: schema.channelItem.channelIdText,
        downloadedCount: count(schema.download.itemIdText),
      })
      .from(schema.download)
      .innerJoin(schema.channelItem, eq(schema.channelItem.itemIdText, schema.download.itemIdText))
      .where(
        and(eq(schema.download.status, 'complete'), sql`${schema.download.channelIdText} IS NULL`)
      )
      .groupBy(schema.channelItem.channelIdText);

    for (const row of fromJoin) {
      result.set(row.channelIdText, (result.get(row.channelIdText) ?? 0) + row.downloadedCount);
    }

    return result;
  },

  /**
   * Channels that have at least one complete download and are not in the provided subscribed id
   * set. Used for Home's "Downloaded only" footer.
   *
   * Prefers the persisted `channel_id_text` on the download row. Rows that never stored one
   * (episode payloads often omit the nested channel) fall back to `channel_item`, the same join
   * `countCompletedByChannel` uses.
   */
  listUnsubscribedDownloadChannels: async (
    subscribedIdTexts: ReadonlySet<string>
  ): Promise<UnsubscribedDownloadChannel[]> => {
    await initializeDatabase();
    const completed = await getDb()
      .select()
      .from(schema.download)
      .where(eq(schema.download.status, 'complete'));

    const missingItemIds = completed
      .filter((row) => row.channelIdText === null || row.channelIdText === '')
      .map((row) => row.itemIdText);

    const itemChannelByItemId = new Map<
      string,
      { channelIdText: string; imageUrl: string | null }
    >();
    if (missingItemIds.length > 0) {
      const hints = await getDb()
        .select({
          channelIdText: schema.channelItem.channelIdText,
          imageUrl: schema.channelItem.imageUrl,
          itemIdText: schema.channelItem.itemIdText,
        })
        .from(schema.channelItem)
        .where(inArray(schema.channelItem.itemIdText, missingItemIds));
      for (const hint of hints) {
        itemChannelByItemId.set(hint.itemIdText, {
          channelIdText: hint.channelIdText,
          imageUrl: hint.imageUrl,
        });
      }
    }

    const grouped = groupUnsubscribedDownloadChannels(
      completed.map((row) => ({
        artworkUrl: row.artworkUrl,
        channelIdText: row.channelIdText,
        channelTitle: row.channelTitle,
        itemIdText: row.itemIdText,
      })),
      subscribedIdTexts,
      itemChannelByItemId
    );

    // Rows that only found their channel via `channel_item` have no stored show title. One
    // stored payload per channel is enough when the feed embedded `channel.title`.
    for (const channel of grouped) {
      if (channel.title !== channel.channelIdText) {
        continue;
      }
      const payloadRows = await getDb()
        .select({ payloadJson: schema.channelItem.payloadJson })
        .from(schema.channelItem)
        .where(eq(schema.channelItem.channelIdText, channel.channelIdText))
        .limit(1);
      const payload = payloadRows[0]?.payloadJson;
      if (payload === undefined) {
        continue;
      }
      const parsedItem = safeJsonParse(payload);
      const item = isDTOItem(parsedItem) ? parsedItem : null;
      const title = item?.channel?.title;
      if (title !== undefined && title !== null && title.length > 0) {
        channel.title = title;
      }
    }

    return grouped.sort((a, b) => a.title.localeCompare(b.title));
  },

  /**
   * Channels with at least one finished download, as recorded on the download rows themselves.
   * Item retention reads this so a show that only exists on this device keeps the stored episodes
   * that make it browsable and playable offline.
   */
  channelIdTextsWithCompleteDownloads: async (): Promise<string[]> => {
    await initializeDatabase();
    const rows = await getDb()
      .selectDistinct({ channelIdText: schema.download.channelIdText })
      .from(schema.download)
      .where(and(eq(schema.download.status, 'complete'), isNotNull(schema.download.channelIdText)));

    return rows.flatMap((row) =>
      row.channelIdText === null || row.channelIdText.length === 0 ? [] : [row.channelIdText]
    );
  },

  /**
   * Record on the download row itself which show it belongs to.
   *
   * A downloaded file outlives every cache, so it has to carry that answer independently. The item
   * store holds only channels this device follows, so a download taken from a channel the user
   * never followed loses its one other link to the show as soon as that store is pruned — leaving
   * an episode on disk with nothing left to say where it came from.
   *
   * The title is written when the caller knows it. A caller that only knows the id still stamps the
   * id, and a later call carrying the title fills in what it left blank.
   */
  attachChannelToDownloads: async ({
    channelIdText,
    channelTitle = null,
  }: {
    channelIdText: string;
    channelTitle?: string | null;
  }): Promise<void> => {
    await initializeDatabase();

    const unlinked = await getDb()
      .select({ itemIdText: schema.download.itemIdText })
      .from(schema.download)
      .innerJoin(schema.channelItem, eq(schema.channelItem.itemIdText, schema.download.itemIdText))
      .where(
        and(
          eq(schema.channelItem.channelIdText, channelIdText),
          sql`${schema.download.channelIdText} IS NULL`
        )
      );

    for (const chunk of chunked(
      unlinked.map((row) => row.itemIdText),
      UPDATE_CHUNK_SIZE
    )) {
      await getDb()
        .update(schema.download)
        .set({ channelIdText, channelTitle })
        .where(inArray(schema.download.itemIdText, chunk));
    }

    if (channelTitle === null || channelTitle.length === 0) {
      return;
    }

    await getDb()
      .update(schema.download)
      .set({ channelTitle })
      .where(
        and(
          eq(schema.download.channelIdText, channelIdText),
          sql`(${schema.download.channelTitle} IS NULL OR ${schema.download.channelTitle} = '')`
        )
      );
  },

  /**
   * A display title already stored for this show: a sibling download, a cached episode payload
   * that embedded `channel.title`, or the local subscription row.
   */
  findStoredChannelTitle: async (channelIdText: string): Promise<string | null> => {
    await initializeDatabase();

    const fromDownload = await getDb()
      .select({ channelTitle: schema.download.channelTitle })
      .from(schema.download)
      .where(
        and(
          eq(schema.download.channelIdText, channelIdText),
          sql`(${schema.download.channelTitle} IS NOT NULL AND ${schema.download.channelTitle} != '')`
        )
      )
      .limit(1);
    const downloadTitle = fromDownload[0]?.channelTitle;
    if (downloadTitle !== undefined && downloadTitle !== null && downloadTitle.length > 0) {
      return downloadTitle;
    }

    const payloadRows = await getDb()
      .select({ payloadJson: schema.channelItem.payloadJson })
      .from(schema.channelItem)
      .where(eq(schema.channelItem.channelIdText, channelIdText))
      .limit(1);
    const payload = payloadRows[0]?.payloadJson;
    if (payload !== undefined) {
      const parsedItem = safeJsonParse(payload);
      const item = isDTOItem(parsedItem) ? parsedItem : null;
      const title = item?.channel?.title;
      if (title !== undefined && title !== null && title.trim().length > 0) {
        return title.trim();
      }
    }

    const subscribed = await getDb()
      .select({ title: schema.subscribedChannel.title })
      .from(schema.subscribedChannel)
      .where(eq(schema.subscribedChannel.idText, channelIdText))
      .limit(1);
    const subscribedTitle = subscribed[0]?.title;
    if (subscribedTitle !== undefined && subscribedTitle.trim().length > 0) {
      return subscribedTitle.trim();
    }

    return null;
  },

  /**
   * Fill download rows that have a channel id (or can recover one from `channel_item`) but no
   * title. Returns how many channels received a title so the caller can re-read the list.
   */
  backfillMissingChannelTitles: async (): Promise<number> => {
    await initializeDatabase();
    const rows = await getDb()
      .select({
        channelIdText: schema.download.channelIdText,
        channelTitle: schema.download.channelTitle,
        itemIdText: schema.download.itemIdText,
      })
      .from(schema.download);

    const missing = rows.filter(
      (row) => row.channelTitle === null || row.channelTitle.length === 0
    );
    if (missing.length === 0) {
      return 0;
    }

    const unlinkedIds = missing
      .filter((row) => row.channelIdText === null || row.channelIdText.length === 0)
      .map((row) => row.itemIdText);

    const discoveredIds = new Set<string>();
    for (const row of missing) {
      if (row.channelIdText !== null && row.channelIdText.length > 0) {
        discoveredIds.add(row.channelIdText);
      }
    }

    if (unlinkedIds.length > 0) {
      const hints = await getDb()
        .select({
          channelIdText: schema.channelItem.channelIdText,
          itemIdText: schema.channelItem.itemIdText,
        })
        .from(schema.channelItem)
        .where(inArray(schema.channelItem.itemIdText, unlinkedIds));
      for (const hint of hints) {
        discoveredIds.add(hint.channelIdText);
      }
    }

    let filled = 0;
    for (const channelIdText of discoveredIds) {
      const channelTitle = await downloadsRepository.findStoredChannelTitle(channelIdText);
      if (channelTitle === null) {
        continue;
      }
      await downloadsRepository.attachChannelToDownloads({ channelIdText, channelTitle });
      filled += 1;
    }

    return filled;
  },

  getByItemIdText: async (itemIdText: string): Promise<DownloadRecord | null> => {
    await initializeDatabase();
    const rows = await getDb()
      .select()
      .from(schema.download)
      .where(eq(schema.download.itemIdText, itemIdText))
      .limit(1);
    const row = rows[0];
    return row === undefined ? null : rowToRecord(row);
  },

  /**
   * The album's channel-wide verified publishers for a completed download whose channel this device
   * follows. Empty when the channel is not followed or the stored item has none.
   */
  followedMusicPublishers: async (itemIdText: string): Promise<DTOVerifiedPublisher[]> => {
    await initializeDatabase();
    const byItem = await readFollowedMusicPublishers([itemIdText]);
    return byItem.get(itemIdText) ?? [];
  },

  /** Insert or replace a download row (e.g. enqueue). Projects the completed set on success. */
  upsert: async (record: DownloadRecord): Promise<void> => {
    await initializeDatabase();
    const values = recordToRow(record);
    await getDb()
      .insert(schema.download)
      .values(values)
      .onConflictDoUpdate({ target: schema.download.itemIdText, set: values });
    await refreshNativeCacheProjection();
  },

  /**
   * Patch a subset of columns for an existing download (status transition, resolved path, error).
   * Bumps `updated_at` and re-projects. No-op if the row is missing.
   *
   * Byte progress goes through `patchProgress` instead — see the note there.
   */
  patch: async (itemIdText: string, patch: DownloadPatch): Promise<void> => {
    await initializeDatabase();
    const { dismissedFromList, ...rest } = patch;
    const setValues: Record<string, string | number | null | undefined> = {
      ...rest,
      updatedAt: Date.now(),
    };
    if (dismissedFromList !== undefined) {
      setValues.dismissedFromList = dismissedFromList ? 1 : 0;
    }
    await getDb()
      .update(schema.download)
      .set(setValues)
      .where(eq(schema.download.itemIdText, itemIdText));
    await refreshNativeCacheProjection();
  },

  /**
   * Persist transfer byte counts so an interrupted download can resume near where it stopped.
   *
   * Deliberately narrower than `patch`: byte movement cannot change which downloads are complete,
   * so it must not rebuild the native-cache index, and it leaves `updated_at` alone so a list of
   * in-flight rows holds its order instead of reshuffling on every chunk. The caller throttles
   * these writes; the live value the UI renders lives in `downloadStore`.
   */
  patchProgress: async (
    itemIdText: string,
    progress: { bytesDownloaded: number; byteSize: number | null }
  ): Promise<void> => {
    await initializeDatabase();
    await getDb()
      .update(schema.download)
      .set({ byteSize: progress.byteSize, bytesDownloaded: progress.bytesDownloaded })
      .where(eq(schema.download.itemIdText, itemIdText));
  },

  /**
   * Whether play must use the finished file and must not fall back to the remote enclosure.
   * True for a directory episode kept because its download left the feed, and for an Add by RSS
   * local episode.
   */
  isLocalFileOnlyPlayback: async (itemIdText: string): Promise<boolean> => {
    await initializeDatabase();
    const keptRows = await getDb()
      .select({ itemIdText: schema.channelItem.itemIdText })
      .from(schema.channelItem)
      .where(
        and(
          eq(schema.channelItem.itemIdText, itemIdText),
          eq(schema.channelItem.keptForDownload, 1)
        )
      )
      .limit(1);
    if (keptRows.length > 0) {
      return true;
    }
    const localRows = await getDb()
      .select({ downloadIdText: schema.addByRssLocalEpisode.downloadIdText })
      .from(schema.addByRssLocalEpisode)
      .where(eq(schema.addByRssLocalEpisode.downloadIdText, itemIdText))
      .limit(1);
    return localRows.length > 0;
  },

  /**
   * Remove a download row. The file removal is handled by the runner. The item's cached show
   * notes lose their pin and become evictable. A local episode with this id is removed too, and
   * a directory episode kept only for this download is removed. A server row stays. Home
   * refreshes when a local episode or a kept directory row was present.
   */
  remove: async (itemIdText: string): Promise<void> => {
    await initializeDatabase();
    const localRows = await getDb()
      .select({ downloadIdText: schema.addByRssLocalEpisode.downloadIdText })
      .from(schema.addByRssLocalEpisode)
      .where(eq(schema.addByRssLocalEpisode.downloadIdText, itemIdText))
      .limit(1);
    const keptChannelRows = await getDb()
      .select({ itemIdText: schema.channelItem.itemIdText })
      .from(schema.channelItem)
      .where(
        and(
          eq(schema.channelItem.itemIdText, itemIdText),
          eq(schema.channelItem.keptForDownload, 1)
        )
      )
      .limit(1);
    await getDb().delete(schema.download).where(eq(schema.download.itemIdText, itemIdText));
    await getDb()
      .delete(schema.addByRssLocalEpisode)
      .where(eq(schema.addByRssLocalEpisode.downloadIdText, itemIdText));
    await getDb()
      .delete(schema.channelItem)
      .where(
        and(
          eq(schema.channelItem.itemIdText, itemIdText),
          eq(schema.channelItem.keptForDownload, 1)
        )
      );
    await playableItemRepository.remove('download', itemIdText);
    await itemDescriptionCacheRepository.unpin(itemIdText);
    await refreshNativeCacheProjection();
    if (localRows.length > 0 || keptChannelRows.length > 0) {
      homeFeedRefresh.notify();
    }
  },

  /**
   * Delete a stored download file and leave the row. Used when a promoted episode already has a
   * directory file and the Add by RSS copy is a different path.
   */
  deleteStoredFile: async (storedPath: string): Promise<void> => {
    const baseDirectory = FileSystem.documentDirectory;
    if (baseDirectory === null) {
      return;
    }
    const absolute = resolveStoredDownloadFilePath(storedPath, baseDirectory);
    if (absolute === '') {
      return;
    }
    try {
      await FileSystem.deleteAsync(absolute, { idempotent: true });
    } catch {
      // Best-effort file cleanup.
    }
  },

  /** Rebuild the car download index from the completed rows. */
  reprojectNativeCache: async (): Promise<void> => {
    await initializeDatabase();
    await refreshNativeCacheProjection();
  },

  /**
   * Clear every download, every local episode, and every directory episode kept only for a
   * download. Server directory rows stay. The file removal is handled by the caller.
   * Projects an empty download set and refreshes Home.
   */
  clear: async (): Promise<void> => {
    await initializeDatabase();
    await getDb().delete(schema.download);
    await getDb().delete(schema.addByRssLocalEpisode);
    await getDb().delete(schema.channelItem).where(eq(schema.channelItem.keptForDownload, 1));
    await playableItemRepository.clearSource('download');
    await itemDescriptionCacheRepository.unpinAll();
    await refreshNativeCacheProjection();
    homeFeedRefresh.notify();
  },
};
