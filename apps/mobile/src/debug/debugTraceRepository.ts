import { asc, desc, inArray } from 'drizzle-orm';

import { getDb, initializeDatabase, schema } from '../data/db';
import type { DebugTraceDraft } from './debugTrace';
import type { DebugTraceStoredLine } from './debugTraceSession';

const toStored = (row: typeof schema.debugTraceLog.$inferSelect): DebugTraceStoredLine | null => {
  if (
    row.category !== 'api' &&
    row.category !== 'playback' &&
    row.category !== 'session' &&
    row.category !== 'sync'
  ) {
    return null;
  }
  return {
    category: row.category,
    id: row.id,
    message: row.message,
    occurredAt: row.occurredAt,
  };
};

export const debugTraceRepository = {
  clear: async (): Promise<void> => {
    await initializeDatabase();
    await getDb().delete(schema.debugTraceLog);
  },

  deleteIds: async (ids: readonly number[]): Promise<void> => {
    if (ids.length === 0) {
      return;
    }
    await initializeDatabase();
    await getDb()
      .delete(schema.debugTraceLog)
      .where(inArray(schema.debugTraceLog.id, [...ids]));
  },

  insert: async (lines: readonly DebugTraceDraft[]): Promise<DebugTraceStoredLine[]> => {
    if (lines.length === 0) {
      return [];
    }
    await initializeDatabase();
    const stored: DebugTraceStoredLine[] = [];
    for (const line of lines) {
      const inserted = await getDb().insert(schema.debugTraceLog).values({
        category: line.category,
        message: line.message,
        occurredAt: line.occurredAt,
      });
      if (inserted.lastInsertRowId > 0) {
        stored.push({
          ...line,
          id: inserted.lastInsertRowId,
        });
      }
    }
    return stored;
  },

  listNewestFirst: async (): Promise<DebugTraceStoredLine[]> => {
    await initializeDatabase();
    const rows = await getDb()
      .select()
      .from(schema.debugTraceLog)
      .orderBy(desc(schema.debugTraceLog.id));
    return rows.flatMap((row) => {
      const line = toStored(row);
      return line === null ? [] : [line];
    });
  },

  listOldestFirst: async (): Promise<DebugTraceStoredLine[]> => {
    await initializeDatabase();
    const rows = await getDb()
      .select()
      .from(schema.debugTraceLog)
      .orderBy(asc(schema.debugTraceLog.id));
    return rows.flatMap((row) => {
      const line = toStored(row);
      return line === null ? [] : [line];
    });
  },
};
