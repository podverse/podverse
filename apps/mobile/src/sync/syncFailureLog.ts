import type { SyncEventLogAppend } from '../data/repositories/syncEventLogRepository';
import type { SyncJobFailure } from './syncQueue';

/**
 * The row the error log stores for one sync failure.
 *
 * Offline is a state, not a fault. Recording it as a failure tells a user on a train that they
 * did something wrong, when what happened is that the queue parked and will pick this back up.
 * A message that only repeats the code is dropped: the row already has the code, and repeating it
 * reads as extra detail.
 */
export const toSyncEventLogAppend = (failure: SyncJobFailure): SyncEventLogAppend => {
  return {
    details: failure.details,
    errorCode: failure.errorCode,
    jobKind: failure.kind,
    message: failure.message === failure.errorCode ? null : failure.message,
    occurredAt: failure.occurredAtMs,
    outcome: failure.isOffline ? 'skipped' : 'failure',
  };
};
