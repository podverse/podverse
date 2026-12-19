import type { DTOQueue } from '@podverse/helpers/dto';
import { getQueueForMedium } from '@podverse/helpers/queue';

/**
 * Queue that skip and finish write history to. A playback medium picks that medium's queue.
 * With no medium, the currently active queue is used.
 */
export const queueForHistoryMove = (
  queues: DTOQueue[],
  activeQueue: DTOQueue | null,
  mediumId: number | undefined
): DTOQueue | null => {
  if (mediumId === undefined) {
    return activeQueue;
  }
  return getQueueForMedium(queues, mediumId);
};
