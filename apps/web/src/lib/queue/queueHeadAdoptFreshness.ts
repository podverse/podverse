/** An empty player skips another queue read when this tab loaded the queue inside this window. */
export const QUEUE_HEAD_ADOPT_FRESH_MS = 5_000;

/** A visible or focused tab reloads the queue at most this often. */
export const QUEUE_VISIBLE_REFRESH_MIN_MS = 60_000;

let queueResourcesLoadedAtMs: number | null = null;

/** When the active queue was last read. Null until a read finishes. */
export function readQueueResourcesLoadedAtMs(): number | null {
  return queueResourcesLoadedAtMs;
}

export function noteQueueResourcesLoadedAt(nowMs: number): void {
  queueResourcesLoadedAtMs = nowMs;
}

export function isQueueReadFresh(
  loadedAtMs: number | null,
  nowMs: number,
  freshMs: number = QUEUE_HEAD_ADOPT_FRESH_MS
): boolean {
  if (loadedAtMs === null) {
    return false;
  }
  return nowMs - loadedAtMs < freshMs;
}

/**
 * After a fresh read, adopt the head already chosen when it is still the head.
 * A different head, or none, waits for the queue state to update and run again.
 */
export function queueHeadAfterRefresh(params: {
  loadedHeadId: number;
  freshHeadId: number | null;
}): 'adopt' | 'rerun' {
  if (params.freshHeadId === null || params.freshHeadId !== params.loadedHeadId) {
    return 'rerun';
  }
  return 'adopt';
}

/** Whether a tab that just became visible or focused should reload the queue. */
export function shouldRefreshQueueOnVisible(params: {
  tabHoldsAudio: boolean;
  explicitPlayPending: boolean;
  optimisticHeadPending: boolean;
  lastRefreshAtMs: number | null;
  nowMs: number;
  minIntervalMs?: number;
}): boolean {
  if (params.tabHoldsAudio || params.explicitPlayPending || params.optimisticHeadPending) {
    return false;
  }
  const minIntervalMs = params.minIntervalMs ?? QUEUE_VISIBLE_REFRESH_MIN_MS;
  if (params.lastRefreshAtMs !== null && params.nowMs - params.lastRefreshAtMs < minIntervalMs) {
    return false;
  }
  return true;
}
