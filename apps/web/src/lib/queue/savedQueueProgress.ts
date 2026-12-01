import type { QueueResourcesAbridgedIndex } from '@podverse/helpers';
import { savedPlaybackProgressRatio } from '@podverse/helpers/math';

/** Saved listen fraction for one directory episode, or null when the bar should stay hidden. */
export const savedItemProgressRatio = (
  index: QueueResourcesAbridgedIndex,
  itemId: number
): number | null => {
  const row = index.items[itemId];
  if (row === undefined) {
    return null;
  }
  return savedPlaybackProgressRatio(row.p, row.d);
};

/**
 * Saved listen fraction for an Add by RSS episode.
 *
 * Several hashes can point at one item. The fullest saved position is the one to draw.
 */
export const savedAddByRssProgressRatio = (
  index: QueueResourcesAbridgedIndex,
  hashIds: readonly string[] | null | undefined
): number | null => {
  if (hashIds === null || hashIds === undefined) {
    return null;
  }
  let fullest: number | null = null;
  for (const hashId of hashIds) {
    const row = index.add_by_rss_resource_datas[hashId];
    if (row === undefined) {
      continue;
    }
    const ratio = savedPlaybackProgressRatio(row.p, row.d);
    if (ratio === null) {
      continue;
    }
    if (fullest === null || ratio > fullest) {
      fullest = ratio;
    }
  }
  return fullest;
};
