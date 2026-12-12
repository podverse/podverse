import type { QueueResourcesAbridgedIndex } from '@podverse/helpers';
import { savedPlaybackProgressRatio } from '@podverse/helpers/math';

const playbackSeconds = (value: string | undefined): number | null => {
  if (value === undefined) {
    return null;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
};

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
 * Saved listen position in seconds for an Add by RSS episode.
 *
 * Several hashes can point at one item. The greatest saved position is the one to resume.
 * Zero is not a resume point.
 */
export const savedAddByRssPlaybackSeconds = (
  index: QueueResourcesAbridgedIndex,
  hashIds: readonly string[] | null | undefined
): number | null => {
  if (hashIds === null || hashIds === undefined) {
    return null;
  }
  let fullest: number | null = null;
  for (const hashId of hashIds) {
    const seconds = playbackSeconds(index.add_by_rss_resource_datas[hashId]?.p);
    if (seconds === null) {
      continue;
    }
    if (fullest === null || seconds > fullest) {
      fullest = seconds;
    }
  }
  return fullest;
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
