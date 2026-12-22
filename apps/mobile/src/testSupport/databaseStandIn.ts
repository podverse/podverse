import type { getDb } from '../data/db/client';

/** Assign a partial Drizzle stand-in. `Object.create` is untyped, so this is not an assertion. */
export const databaseStandIn = (value: object): ReturnType<typeof getDb> => {
  const database: ReturnType<typeof getDb> = Object.assign(Object.create(null), value);
  return database;
};
