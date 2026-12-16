import { useCallback } from 'react';

import { showToast } from '../components/Toast/Toast';
import { emitQueueDataChangedEvent } from '../lib/queue/queueDataChanged';
import { useMembershipGate } from './useMembershipGate';

/**
 * Shared path for Queue Next, Queue Last, and Mark as Played.
 *
 * `runQueueAdd` checks `queue_history_sync` before the request. When that check returns true,
 * the membership dialog is already open and this returns without a toast or a request. Signed
 * out is not that dialog: the check returns false for `needs_account`, and callers keep their
 * login dialog.
 *
 * When the check returns false, the request runs. Success shows the success toast and emits a
 * queue data change. A membership 403 opens the same dialog. Any other failure shows the error
 * toast.
 *
 * `success` and `error` are pre-translated strings.
 */
export function useQueueAddWithGate(): {
  runQueueAdd: (
    action: () => Promise<unknown>,
    messages: { success: string; error: string }
  ) => Promise<void>;
} {
  const { blockUnlessFeature, tryHandleMembershipGateError } = useMembershipGate();

  const runQueueAdd = useCallback(
    async (
      action: () => Promise<unknown>,
      messages: { success: string; error: string }
    ): Promise<void> => {
      if (blockUnlessFeature('queue_history_sync')) {
        return;
      }
      try {
        const result = await action();
        emitQueueDataChangedEvent(result);
        showToast(messages.success, 'success');
      } catch (error) {
        if (!tryHandleMembershipGateError(error)) {
          showToast(messages.error, 'error');
        }
      }
    },
    [blockUnlessFeature, tryHandleMembershipGateError]
  );

  return { runQueueAdd };
}
