import type { ChannelUnseenBadge } from '@podverse/helpers';
import { describeUnseenBadge } from '@podverse/helpers';

/**
 * What a Home subscription row says about itself in the shared context / title / date stack,
 * assembled from the four local stores that each hold one piece of it.
 *
 * Pure and free of `expo-sqlite`, so the joining rules are unit-testable in node. The repositories
 * read; this decides what the reads add up to.
 *
 * Every source is a whole-list read indexed once here rather than a lookup per row, because a
 * subscription list can be hundreds long and four per-row queries each would make scrolling it a
 * database exercise.
 */

export type HomeRowMetadata = {
  /**
   * Finished downloads for this subscription, including zero. Once metadata is set, the show row
   * draws that number. Add by RSS feeds are the shows with no count line: their episodes have no
   * download path, so a count there would always be zero and means nothing.
   */
  downloadedCount: number;
  isLive: boolean;
  /** When this subscription last published, or null when nothing is stored for it yet. */
  latestItemPubDateMs: number | null;
  /** Null when there is nothing new, so a row with no badge needs no further check. */
  unseenBadge: ChannelUnseenBadge | null;
  /**
   * Failure code from the last completed Add by RSS parse, or null. Directory rows are null.
   * The feed row draws the failure icon when this is set.
   */
  lastParseFailure: string | null;
};

/** The shape `channelSeenRepository.listUnseen` returns, restated so this module imports no store. */
export type HomeRowUnseenInput = {
  hasMoreUnseen: boolean;
  subscriptionKey: string;
  unseenCount: number;
};

export type HomeRowSubscriptionInput = {
  idText: string;
  latestItemPubDateMs: number | null;
  /** Add by RSS only. Omitted on a directory follow. */
  lastParseFailure?: string | null;
};

export type HomeRowMetadataSources = {
  /** Subscription keys currently broadcasting, already filtered for staleness by the store. */
  broadcastingKeys: ReadonlySet<string>;
  /**
   * Finished downloads per channel `id_text`. Add by RSS feeds are absent because their episodes
   * have no download path. Those feeds are the shows with no count line.
   */
  downloadedCountByChannel: ReadonlyMap<string, number>;
  unseen: readonly HomeRowUnseenInput[];
};

/**
 * Index the four stores against the subscription list, keyed by the same `idText` the rows use.
 *
 * A subscription missing from a source is not an error — it is a channel the item sync has not
 * reached, a feed with nothing downloaded, or a show that is not on the air. Each of those reads as
 * the quiet default rather than as a gap to report.
 */
export const buildHomeRowMetadata = (
  subscriptions: readonly HomeRowSubscriptionInput[],
  sources: HomeRowMetadataSources
): Map<string, HomeRowMetadata> => {
  const unseenByKey = new Map(sources.unseen.map((entry) => [entry.subscriptionKey, entry]));
  const metadata = new Map<string, HomeRowMetadata>();

  for (const subscription of subscriptions) {
    const unseen = unseenByKey.get(subscription.idText);

    metadata.set(subscription.idText, {
      downloadedCount: sources.downloadedCountByChannel.get(subscription.idText) ?? 0,
      isLive: sources.broadcastingKeys.has(subscription.idText),
      latestItemPubDateMs: subscription.latestItemPubDateMs,
      lastParseFailure: subscription.lastParseFailure ?? null,
      unseenBadge:
        unseen === undefined
          ? null
          : describeUnseenBadge({
              has_more_unseen: unseen.hasMoreUnseen,
              unseen_count: unseen.unseenCount,
            }),
    });
  }

  return metadata;
};

type HomeRowWithDownloadMetadata = {
  id: string;
  metadata?: HomeRowMetadata;
};

/**
 * Patch finished-download counts onto rows already on screen.
 *
 * Home keeps `feedRows` in memory while the tab is mounted; download delete/complete only changes
 * counts, so re-reading the whole feed would flash and discard scroll for no reason. Returns the
 * same array reference when every count already matches, so React can skip the paint.
 */
export const mergeDownloadedCountsIntoHomeRows = <T extends HomeRowWithDownloadMetadata>(
  rows: T[],
  downloadedCountByChannel: ReadonlyMap<string, number>
): T[] => {
  let changed = false;
  const next = rows.map((row) => {
    const downloadedCount = downloadedCountByChannel.get(row.id) ?? 0;
    const current = row.metadata?.downloadedCount ?? 0;
    if (current === downloadedCount) {
      return row;
    }
    changed = true;
    return {
      ...row,
      metadata: {
        downloadedCount,
        isLive: row.metadata?.isLive ?? false,
        lastParseFailure: row.metadata?.lastParseFailure ?? null,
        latestItemPubDateMs: row.metadata?.latestItemPubDateMs ?? null,
        unseenBadge: row.metadata?.unseenBadge ?? null,
      },
    };
  });
  return changed ? next : rows;
};
