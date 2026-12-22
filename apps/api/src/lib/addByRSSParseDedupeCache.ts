import { createHash } from 'node:crypto';

import { cacheGetJson, cacheSetJson } from '@api/lib/keyvaldb/keyvaldb.js';

import { isPlainObject } from '@podverse/helpers';

export type AddByRSSParseDedupeEntry = {
  createdAt: string;
  /** The parse a later request for this feed should poll, once that parse is stored. */
  requestId?: string;
};

const buildAddByRSSParseDedupeKey = (accountId: number, feedUrl: string): string => {
  const feedHash = createHash('sha256').update(feedUrl).digest('hex');
  return `addByRSS:parseDedupe:${accountId}:${feedHash}`;
};

const isAddByRSSParseDedupeEntry = (value: unknown): value is AddByRSSParseDedupeEntry =>
  isPlainObject(value) &&
  typeof value.createdAt === 'string' &&
  (value.requestId === undefined || typeof value.requestId === 'string');

export const getAddByRSSParseDedupeEntry = async (
  accountId: number,
  feedUrl: string
): Promise<AddByRSSParseDedupeEntry | null> => {
  const parsed = await cacheGetJson(buildAddByRSSParseDedupeKey(accountId, feedUrl));
  return isAddByRSSParseDedupeEntry(parsed) ? parsed : null;
};

export const setAddByRSSParseDedupeEntry = async (
  accountId: number,
  feedUrl: string,
  ttlSeconds: number,
  requestId: string
): Promise<void> =>
  cacheSetJson(
    buildAddByRSSParseDedupeKey(accountId, feedUrl),
    { createdAt: new Date().toISOString(), requestId },
    ttlSeconds
  );
