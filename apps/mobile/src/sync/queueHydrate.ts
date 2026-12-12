import { queueRepository } from '../data/repositories/queueRepository';
import type { MobileAuthRequestContext } from '../data/repositories/types';
import { publishQueueDataChanged } from './queueDataRevision';

/**
 * Reads the account queue index into the local store. It does not write a listen time and does
 * not drop History pages.
 */
export const runQueueHydrate = async (
  getAuthContext: () => MobileAuthRequestContext,
  loadActiveQueue: () => Promise<void>
): Promise<void> => {
  await queueRepository.getAbridgedIndex(getAuthContext());
  await loadActiveQueue();
  publishQueueDataChanged();
};
