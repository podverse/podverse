import { and, eq } from 'drizzle-orm';

import { getDb, initializeDatabase, schema } from '../../data/db';
import type { PlaybackOutboxResourceKind } from '../../data/repositories/playbackOutbox';

const ITEM_RESOURCE: PlaybackOutboxResourceKind = 'item';

/**
 * Seconds saved on this phone for a directory episode.
 *
 * The newest row wins. `0` is a real place (the start). Null means this account has no row.
 */
export const readAccountItemPlaybackSeconds = async (
  accountIdText: string,
  itemIdText: string
): Promise<number | null> => {
  if (accountIdText.length === 0 || itemIdText.length === 0) {
    return null;
  }

  await initializeDatabase();
  const rows = await getDb()
    .select({
      lastMeaningfulAt: schema.playbackLocalState.lastMeaningfulAt,
      playbackPosition: schema.playbackLocalState.playbackPosition,
    })
    .from(schema.playbackLocalState)
    .where(
      and(
        eq(schema.playbackLocalState.accountIdText, accountIdText),
        eq(schema.playbackLocalState.resourceKind, ITEM_RESOURCE),
        eq(schema.playbackLocalState.resourceIdText, itemIdText)
      )
    );

  let newest: { at: number; position: number } | null = null;
  for (const row of rows) {
    if (!Number.isFinite(row.playbackPosition) || row.playbackPosition < 0) {
      continue;
    }
    if (
      newest === null ||
      row.lastMeaningfulAt > newest.at ||
      (row.lastMeaningfulAt === newest.at && row.playbackPosition > newest.position)
    ) {
      newest = { at: row.lastMeaningfulAt, position: row.playbackPosition };
    }
  }
  return newest === null ? null : newest.position;
};
