import { and, eq, inArray } from 'drizzle-orm';

import { getDb, initializeDatabase, schema } from '../../data/db';

const ADD_BY_RSS_RESOURCE = 'add_by_rss';

/**
 * Seconds stored on this phone for an Add by RSS episode when the account index has no row.
 * The greatest positive position across the hashes a stored row may carry.
 */
export const readAccountAddByRssPlaybackSeconds = async (
  accountIdText: string,
  hashIds: readonly string[]
): Promise<number | null> => {
  const ids = hashIds.filter((hashId) => hashId.length > 0);
  if (accountIdText.length === 0 || ids.length === 0) {
    return null;
  }

  await initializeDatabase();
  const rows = await getDb()
    .select({ playbackPosition: schema.playbackLocalState.playbackPosition })
    .from(schema.playbackLocalState)
    .where(
      and(
        eq(schema.playbackLocalState.accountIdText, accountIdText),
        eq(schema.playbackLocalState.resourceKind, ADD_BY_RSS_RESOURCE),
        inArray(schema.playbackLocalState.resourceIdText, ids)
      )
    );

  let best: number | null = null;
  for (const row of rows) {
    if (!Number.isFinite(row.playbackPosition) || row.playbackPosition <= 0) {
      continue;
    }
    if (best === null || row.playbackPosition > best) {
      best = row.playbackPosition;
    }
  }
  return best;
};
