import { isPlainObject } from '@podverse/helpers';
import type { ParseRSSFeedAndSaveToDatabaseOptions } from '@podverse/parser';

import type { MQAddByRSSMessage, MQOpmlImportFeed, MQOpmlImportMessage } from './mq.js';

export type ParsedMQFeedMessage = {
  url?: string;
  podcast_index_id?: number;
  options: ParseRSSFeedAndSaveToDatabaseOptions;
};

const isOptionalString = (value: unknown): value is string | undefined =>
  value === undefined || typeof value === 'string';

const isMQOpmlImportFeed = (value: unknown): value is MQOpmlImportFeed =>
  isPlainObject(value) &&
  typeof value.feedUrl === 'string' &&
  (value.title === undefined || typeof value.title === 'string');

export const isMQOpmlImportMessage = (value: unknown): value is MQOpmlImportMessage =>
  isPlainObject(value) &&
  typeof value.accountId === 'number' &&
  typeof value.requestId === 'string' &&
  Array.isArray(value.feeds) &&
  value.feeds.every(isMQOpmlImportFeed);

export const isMQAddByRSSMessage = (value: unknown): value is MQAddByRSSMessage =>
  isPlainObject(value) &&
  typeof value.accountId === 'number' &&
  typeof value.feedUrl === 'string' &&
  typeof value.requestId === 'string' &&
  isOptionalString(value.feedHash) &&
  isOptionalString(value.etag) &&
  isOptionalString(value.lastModified) &&
  isOptionalString(value.credentialsEnvelope) &&
  isOptionalString(value.publisherRequestId) &&
  (value.credentialsWithheld === undefined ||
    value.credentialsWithheld === 'withheld_other_domain' ||
    value.credentialsWithheld === 'withheld_insecure');

const isOnDemandParserEvent = (value: unknown): boolean =>
  isPlainObject(value) &&
  (value.accountId === null || typeof value.accountId === 'number') &&
  (value.remoteParentPodcastIndexId === null ||
    typeof value.remoteParentPodcastIndexId === 'number') &&
  (value.type === null || typeof value.type === 'string');

export const isMQFeedMessage = (value: unknown): value is ParsedMQFeedMessage =>
  isPlainObject(value) &&
  (typeof value.url === 'string' || typeof value.podcast_index_id === 'number') &&
  isPlainObject(value.options) &&
  typeof value.options.forceParse === 'boolean' &&
  isOnDemandParserEvent(value.options.onDemandParserEvent);

export const parseJsonUnknown = (raw: string): unknown => {
  const parsed: unknown = JSON.parse(raw);
  return parsed;
};
