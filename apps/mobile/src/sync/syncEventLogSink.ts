import { syncEventLogRepository } from '../data/repositories/syncEventLogRepository';
import { toSyncEventLogAppend } from './syncFailureLog';
import { syncQueue } from './syncQueue';

/**
 * Persists what the sync indicator deliberately stays silent about.
 *
 * The queue exposes failures as a listener seam precisely so this can exist without the queue
 * knowing about storage: a failure still skips its job and lets the run continue, and appending an
 * entry changes nothing about that.
 */

/** Subscribe the store to the queue. Returns the detach function for the caller's cleanup. */
export const attachSyncEventLogSink = (): (() => void) => {
  return syncQueue.subscribeToFailures((failure) => {
    void syncEventLogRepository.append(toSyncEventLogAppend(failure));
  });
};
