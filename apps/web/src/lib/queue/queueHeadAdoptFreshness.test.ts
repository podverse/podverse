import { describe, expect, it } from 'vitest';

import {
  isQueueReadFresh,
  noteQueueResourcesLoadedAt,
  QUEUE_HEAD_ADOPT_FRESH_MS,
  QUEUE_VISIBLE_REFRESH_MIN_MS,
  queueHeadAfterRefresh,
  readQueueResourcesLoadedAtMs,
  shouldRefreshQueueOnVisible,
} from './queueHeadAdoptFreshness';

describe('queue head adopt freshness', () => {
  it('treats a missing read as stale and a read inside the window as fresh', () => {
    expect(isQueueReadFresh(null, 10_000)).toBe(false);
    expect(isQueueReadFresh(10_000, 10_000 + QUEUE_HEAD_ADOPT_FRESH_MS - 1)).toBe(true);
    expect(isQueueReadFresh(10_000, 10_000 + QUEUE_HEAD_ADOPT_FRESH_MS)).toBe(false);
  });

  it('records the time of a finished queue read', () => {
    noteQueueResourcesLoadedAt(42);
    expect(readQueueResourcesLoadedAtMs()).toBe(42);
    noteQueueResourcesLoadedAt(0);
  });

  it('adopts the same head and waits when the fresh head differs', () => {
    expect(queueHeadAfterRefresh({ loadedHeadId: 15, freshHeadId: 15 })).toBe('adopt');
    expect(queueHeadAfterRefresh({ loadedHeadId: 15, freshHeadId: 16 })).toBe('rerun');
    expect(queueHeadAfterRefresh({ loadedHeadId: 15, freshHeadId: null })).toBe('rerun');
  });

  it('refreshes a visible tab unless it holds audio, a play is in flight, or the window has not elapsed', () => {
    const ready = {
      tabHoldsAudio: false,
      explicitPlayPending: false,
      optimisticHeadPending: false,
      lastRefreshAtMs: null as number | null,
      nowMs: 100_000,
    };
    expect(shouldRefreshQueueOnVisible(ready)).toBe(true);
    expect(shouldRefreshQueueOnVisible({ ...ready, tabHoldsAudio: true })).toBe(false);
    expect(shouldRefreshQueueOnVisible({ ...ready, explicitPlayPending: true })).toBe(false);
    expect(shouldRefreshQueueOnVisible({ ...ready, optimisticHeadPending: true })).toBe(false);
    expect(
      shouldRefreshQueueOnVisible({
        ...ready,
        lastRefreshAtMs: ready.nowMs - QUEUE_VISIBLE_REFRESH_MIN_MS + 1,
      })
    ).toBe(false);
    expect(
      shouldRefreshQueueOnVisible({
        ...ready,
        lastRefreshAtMs: ready.nowMs - QUEUE_VISIBLE_REFRESH_MIN_MS,
      })
    ).toBe(true);
  });
});
