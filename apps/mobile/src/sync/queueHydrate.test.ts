import { beforeEach, describe, expect, it, vi } from 'vitest';

import { dropHistoryPagesAfterMeaningfulPlay } from '../data/repositories/historyPagesAfterPlay';
import { queueRepository } from '../data/repositories/queueRepository';
import type { MobileAuthRequestContext } from '../data/repositories/types';
import { subscribeQueueDataRevision } from './queueDataRevision';
import { runQueueHydrate } from './queueHydrate';

vi.mock('../data/repositories/historyPagesAfterPlay', () => ({
  dropHistoryPagesAfterMeaningfulPlay: vi.fn(),
}));

vi.mock('../data/repositories/queueRepository', () => ({
  queueRepository: {
    getAbridgedIndex: vi.fn(),
  },
}));

describe('runQueueHydrate', () => {
  beforeEach(() => {
    vi.mocked(queueRepository.getAbridgedIndex).mockReset();
    vi.mocked(queueRepository.getAbridgedIndex).mockResolvedValue([]);
    vi.mocked(dropHistoryPagesAfterMeaningfulPlay).mockReset();
  });

  it('reloads the queue index and does not drop history pages', async () => {
    let published = 0;
    const unsubscribe = subscribeQueueDataRevision(() => {
      published += 1;
    });
    const loadActiveQueue = vi.fn().mockResolvedValue(undefined);

    await runQueueHydrate(() => ({}) as MobileAuthRequestContext, loadActiveQueue);
    unsubscribe();

    expect(queueRepository.getAbridgedIndex).toHaveBeenCalledOnce();
    expect(loadActiveQueue).toHaveBeenCalledOnce();
    expect(dropHistoryPagesAfterMeaningfulPlay).not.toHaveBeenCalled();
    expect(published).toBe(1);
  });
});
