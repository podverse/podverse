import { useSyncExternalStore } from 'react';

import type { QueueCompletionKey } from './queueCompletionStore';
import { readQueueProgress, subscribeQueueProgress } from './queueProgressStore';

const readNull = (): number | null => null;

const snapshotReaders = new Map<string, () => number | null>();

const readerCacheKey = (key: QueueCompletionKey): string => {
  const numericId = key.numericId === null ? '' : String(key.numericId);
  return `${key.kind}\u0000${key.idText}\u0000${numericId}`;
};

const snapshotReader = (key: QueueCompletionKey): (() => number | null) => {
  const cacheKey = readerCacheKey(key);
  const existing = snapshotReaders.get(cacheKey);
  if (existing !== undefined) {
    return existing;
  }
  const stableKey: QueueCompletionKey = {
    idText: key.idText,
    kind: key.kind,
    numericId: key.numericId,
  };
  const reader = (): number | null => readQueueProgress(stableKey);
  snapshotReaders.set(cacheKey, reader);
  return reader;
};

/**
 * Saved listen fraction for one episode row. The snapshot is that ratio, so a playback tick
 * that leaves it unchanged does not re-render the row.
 */
export const useQueueResourceProgress = (key: QueueCompletionKey | null): number | null => {
  const getSnapshot = key === null ? readNull : snapshotReader(key);
  return useSyncExternalStore(subscribeQueueProgress, getSnapshot, getSnapshot);
};
