import { beforeEach, describe, expect, it, vi } from 'vitest';

import { subscribeQueueDataRevision } from '../../sync/queueDataRevision';
import { getDb, initializeDatabase } from '../db';
import { dropHistoryPagesAfterMeaningfulPlay } from './historyPagesAfterPlay';

vi.mock('../db', () => ({
  getDb: vi.fn(),
  initializeDatabase: vi.fn(),
  schema: { queueCache: { cacheKey: 'queueCache.cacheKey' } },
}));

vi.mock('drizzle-orm', () => ({
  like: (_column: unknown, pattern: unknown) => ({ pattern }),
}));

describe('dropHistoryPagesAfterMeaningfulPlay', () => {
  const where = vi.fn().mockResolvedValue(undefined);
  const deleteCache = vi.fn().mockReturnValue({ where });

  beforeEach(() => {
    where.mockClear();
    deleteCache.mockClear();
    vi.mocked(initializeDatabase).mockReset();
    vi.mocked(initializeDatabase).mockResolvedValue(undefined);
    vi.mocked(getDb).mockReturnValue({
      delete: deleteCache,
    } as unknown as ReturnType<typeof getDb>);
  });

  it('drops history pages for the queue and publishes a revision', async () => {
    let published = 0;
    const unsubscribe = subscribeQueueDataRevision(() => {
      published += 1;
    });

    await dropHistoryPagesAfterMeaningfulPlay('queue-1');
    unsubscribe();

    expect(where).toHaveBeenCalledWith({ pattern: 'history:queue-1:%' });
    expect(published).toBe(1);
  });
});
