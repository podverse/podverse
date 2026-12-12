import { like } from 'drizzle-orm';

import { publishQueueDataChanged } from '../../sync/queueDataRevision';
import { getDb, initializeDatabase, schema } from '../db';

/**
 * Drops cached History pages after a play is saved, then tells an open History screen to
 * load server order. Only a play calls this. Queue hydrate does not call this.
 */
export const dropHistoryPagesAfterMeaningfulPlay = async (queueIdText: string): Promise<void> => {
  await initializeDatabase();
  await getDb()
    .delete(schema.queueCache)
    .where(like(schema.queueCache.cacheKey, `history:${queueIdText}:%`));
  publishQueueDataChanged();
};
