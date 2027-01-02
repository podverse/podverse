'use client';

import { useCallback, useRef } from 'react';

import { useQueueResourcesAbridgedIndex } from '../contexts/QueueResourcesAbridgedIndex';
import type { QueueResourceStoredLookup } from '../lib/queue/queuePlaybackWrite';
import { rememberQueueResourceStoredKey } from '../lib/queue/queuePlaybackWrite';
import type { QueuePlayedTarget } from '../lib/queue/queueResourcePlayed';
import { applyQueueResourcePlayed } from '../lib/queue/queueResourcePlayed';

const storedLookupForPlayedTarget = (target: QueuePlayedTarget): QueueResourceStoredLookup => {
  if (target.kind === 'item') {
    return { itemId: target.id };
  }
  if (target.kind === 'clip') {
    return { clipId: target.id };
  }
  if (target.kind === 'soundbite') {
    return { soundbiteId: target.id };
  }
  return { addByRssHash: target.hash };
};

/** Patch the in-memory abridged index so a list check appears without reloading it. */
export function useMarkQueueResourcePlayed(): (target: QueuePlayedTarget) => void {
  const {
    queueResourcesAbridgedIndex,
    setQueueResourcesAbridgedIndex,
    setServerKnownQueueResourceKeys,
  } = useQueueResourcesAbridgedIndex();
  const indexRef = useRef(queueResourcesAbridgedIndex);
  const setIndexRef = useRef(setQueueResourcesAbridgedIndex);
  const setServerKnownRef = useRef(setServerKnownQueueResourceKeys);
  indexRef.current = queueResourcesAbridgedIndex;
  setIndexRef.current = setQueueResourcesAbridgedIndex;
  setServerKnownRef.current = setServerKnownQueueResourceKeys;

  return useCallback((target: QueuePlayedTarget) => {
    const next = applyQueueResourcePlayed(indexRef.current, target);
    indexRef.current = next;
    setIndexRef.current(next);
    setServerKnownRef.current((current) =>
      rememberQueueResourceStoredKey(current, storedLookupForPlayedTarget(target))
    );
  }, []);
}
