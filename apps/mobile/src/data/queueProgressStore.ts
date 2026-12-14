import type { DTOQueueResourceAbridgedResponseData } from '@podverse/helpers/dto';
import { clampRatio, savedPlaybackProgressRatio } from '@podverse/helpers/math';

import type { QueueCompletionKey } from './queueCompletionStore';

type EpisodeProgressKind = 'add_by_rss' | 'item';

type Listener = () => void;

let abridgedRatios = new Map<string, number>();
/** Null means the bar is hidden even when the abridged snapshot still has a position. */
let progressOverrides = new Map<string, number | null>();
const listeners = new Set<Listener>();

const abridgedStorageKey = (kind: EpisodeProgressKind, id: number | string): string => {
  return `${kind}:${String(id)}`;
};

const overrideStorageKey = (kind: EpisodeProgressKind, idText: string): string => {
  return `${kind}:${idText}`;
};

const emitQueueProgress = (): void => {
  for (const listener of listeners) {
    listener();
  }
};

/** Percent steps, so a playhead tick that stays in the same hundredth does not repaint the row. */
const displayedRatio = (ratio: number): number | null => {
  const percent = Math.round(clampRatio(ratio) * 100) / 100;
  return percent > 0 ? percent : null;
};

const sameRatioMap = (left: Map<string, number>, right: Map<string, number>): boolean => {
  if (left.size !== right.size) {
    return false;
  }
  for (const [key, value] of left) {
    if (right.get(key) !== value) {
      return false;
    }
  }
  return true;
};

/** Replace saved episode ratios from the account abridged index. Clips and soundbites are skipped. */
export const publishQueueProgressFromAbridged = (
  rows: readonly DTOQueueResourceAbridgedResponseData[]
): void => {
  const next = new Map<string, number>();
  for (const row of rows) {
    if (typeof row.c === 'number' || typeof row.s === 'number') {
      continue;
    }
    const ratio = savedPlaybackProgressRatio(row.p, row.d);
    if (ratio === null) {
      continue;
    }
    const displayed = displayedRatio(ratio);
    if (displayed === null) {
      continue;
    }
    if (typeof row.a === 'string' && row.a.length > 0) {
      next.set(abridgedStorageKey('add_by_rss', row.a), displayed);
    } else if (typeof row.t === 'number') {
      next.set(abridgedStorageKey('item', row.t), displayed);
    }
  }
  if (sameRatioMap(abridgedRatios, next)) {
    return;
  }
  abridgedRatios = next;
  emitQueueProgress();
};

/**
 * Session ratio for one episode. Null hides the bar (position 0, or Mark as Played).
 * A later abridged refresh does not clear it.
 */
/**
 * One playback sample for the episode bar.
 *
 * A positive saved position draws the bar, including after the episode is completed. A sample
 * with no drawable ratio leaves the saved fraction in place, except a finish at position 0,
 * which hides the bar.
 */
export const publishPlaybackProgressSample = (
  kind: EpisodeProgressKind,
  idText: string,
  position: number | null,
  duration: number | null,
  completed: boolean
): void => {
  const ratio = savedPlaybackProgressRatio(position, duration);
  if (ratio === null) {
    if (completed) {
      setQueueProgressOverride(kind, idText, null);
    }
    return;
  }
  setQueueProgressOverride(kind, idText, ratio);
};

export const setQueueProgressOverride = (
  kind: EpisodeProgressKind,
  idText: string,
  ratio: number | null
): void => {
  if (idText.length === 0) {
    return;
  }
  const displayed = ratio === null ? null : displayedRatio(ratio);
  const key = overrideStorageKey(kind, idText);
  if (progressOverrides.has(key) && progressOverrides.get(key) === displayed) {
    return;
  }
  const next = new Map(progressOverrides);
  next.set(key, displayed);
  progressOverrides = next;
  emitQueueProgress();
};

/** Drop abridged rows and overrides when the signed-in session ends. */
export const resetQueueProgressStore = (): void => {
  if (abridgedRatios.size === 0 && progressOverrides.size === 0) {
    return;
  }
  abridgedRatios = new Map();
  progressOverrides = new Map();
  emitQueueProgress();
};

export const subscribeQueueProgress = (listener: Listener): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/**
 * Saved episode fraction. An explicit override wins, including a null that hides a stale
 * abridged position. Clip and soundbite keys have no saved bar.
 */
export const readQueueProgress = (key: QueueCompletionKey | null): number | null => {
  if (key === null || key.idText.length === 0) {
    return null;
  }
  if (key.kind !== 'item' && key.kind !== 'add_by_rss') {
    return null;
  }
  const overrideKey = overrideStorageKey(key.kind, key.idText);
  if (progressOverrides.has(overrideKey)) {
    return progressOverrides.get(overrideKey) ?? null;
  }
  if (key.kind === 'add_by_rss') {
    return abridgedRatios.get(abridgedStorageKey('add_by_rss', key.idText)) ?? null;
  }
  if (key.numericId === null) {
    return null;
  }
  return abridgedRatios.get(abridgedStorageKey('item', key.numericId)) ?? null;
};
