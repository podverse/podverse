import type { Request } from 'express';

import type {
  AccountFCMDevicePlatformValues,
  AccountNotificationTypeEnum,
  AccountSignupMode,
  CategoryMappingKeys,
  MediaTypePreference,
  QueryParamsMedium,
  QueryParamsPodcastIndexSearchMedium,
  QueryParamsQueueMedium,
} from '@podverse/helpers';
import {
  ACCOUNT_FCM_DEVICE_PLATFORM_VALUES,
  ACCOUNT_NOTIFICATION_TYPE_VALUES,
  ACCOUNT_SIGNUP_MODE_VALUES,
  CATEGORY_MAPPING_KEYS,
  isPlainObject,
  LIVE_ITEM_STATUSES,
  QUERY_PARAMS_MEDIUMS,
  QUERY_PARAMS_PODCAST_INDEX_SEARCH_MEDIUMS,
  QUERY_PARAMS_QUEUE_MEDIUMS,
} from '@podverse/helpers';
import type { AddByRssCredentialSecrets } from '@podverse/helpers-backend';
import type {
  QueryDirection,
  QueryParamsItemSoundbitesByChannelSort,
  QueryParamsItemSoundbitesByItemSort,
  QueryParamsStatsRange,
} from '@podverse/helpers-requests';
import {
  QUERY_PARAMS_DIRECTION_VALUES,
  QUERY_PARAMS_ITEM_SOUNDBITES_BY_CHANNEL_SORT_VALUES,
  QUERY_PARAMS_ITEM_SOUNDBITES_BY_ITEM_SORT_VALUES,
  QUERY_PARAMS_STATS_RANGE_VALUES,
} from '@podverse/helpers-requests';

export const readRequestRecord = (value: unknown): Record<string, unknown> =>
  isPlainObject(value) ? value : {};

export const readRequestBody = (req: Request): Record<string, unknown> =>
  readRequestRecord(req.body);

export const readRequestQuery = (req: Request): Record<string, unknown> =>
  readRequestRecord(req.query);

export const isOneOf = <T extends string>(value: unknown, allowed: readonly T[]): value is T =>
  typeof value === 'string' && allowed.some((item) => item === value);

export const readRequiredString = (record: Record<string, unknown>, key: string): string => {
  const value = record[key];
  if (typeof value !== 'string') {
    throw new Error(`Expected string field ${key}`);
  }
  return value;
};

export const readOptionalString = (
  record: Record<string, unknown>,
  key: string
): string | undefined => {
  const value = record[key];
  return typeof value === 'string' ? value : undefined;
};

export const readNullableString = (record: Record<string, unknown>, key: string): string | null => {
  const value = record[key];
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new Error(`Expected string field ${key}`);
  }
  return value;
};

export const readOptionalNullableString = (
  record: Record<string, unknown>,
  key: string
): string | null | undefined => {
  const value = record[key];
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new Error(`Expected string field ${key}`);
  }
  return value;
};

export const readRequiredBoolean = (record: Record<string, unknown>, key: string): boolean => {
  const value = record[key];
  if (typeof value !== 'boolean') {
    throw new Error(`Expected boolean field ${key}`);
  }
  return value;
};

export const readOptionalBoolean = (
  record: Record<string, unknown>,
  key: string
): boolean | undefined => {
  const value = record[key];
  return typeof value === 'boolean' ? value : undefined;
};

export const readRequiredNumber = (record: Record<string, unknown>, key: string): number => {
  const value = record[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Expected number field ${key}`);
  }
  return value;
};

export const readStringArray = (record: Record<string, unknown>, key: string): string[] => {
  const value = record[key];
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new Error(`Expected string array field ${key}`);
  }
  return value.filter((item): item is string => typeof item === 'string');
};

export const readOptionalStringArray = (
  record: Record<string, unknown>,
  key: string
): string[] | undefined => {
  if (record[key] === undefined) {
    return undefined;
  }
  return readStringArray(record, key);
};

export const readRequiredRecord = (
  record: Record<string, unknown>,
  key: string
): Record<string, unknown> => {
  const value = record[key];
  if (!isPlainObject(value)) {
    throw new Error(`Expected object field ${key}`);
  }
  return value;
};

export const readOptionalStringRecord = (
  record: Record<string, unknown>,
  key: string
): Record<string, string> | undefined => {
  const value = record[key];
  if (value === undefined) {
    return undefined;
  }
  if (!isPlainObject(value)) {
    throw new Error(`Expected object field ${key}`);
  }
  const result: Record<string, string> = {};
  for (const [entryKey, entryValue] of Object.entries(value)) {
    if (typeof entryValue !== 'string') {
      throw new Error(`Expected string field ${key}.${entryKey}`);
    }
    result[entryKey] = entryValue;
  }
  return result;
};

const isAddByRssCredentialSecrets = (value: unknown): value is AddByRssCredentialSecrets =>
  isPlainObject(value) && typeof value.username === 'string' && typeof value.password === 'string';

export const readOptionalCredentialsByUrl = (
  record: Record<string, unknown>,
  key: string
): Record<string, AddByRssCredentialSecrets> | undefined => {
  const value = record[key];
  if (value === undefined) {
    return undefined;
  }
  if (!isPlainObject(value)) {
    throw new Error(`Expected object field ${key}`);
  }
  const result: Record<string, AddByRssCredentialSecrets> = {};
  for (const [entryKey, entryValue] of Object.entries(value)) {
    if (!isAddByRssCredentialSecrets(entryValue)) {
      throw new Error(`Expected credential pair for ${key}.${entryKey}`);
    }
    result[entryKey] = {
      username: entryValue.username,
      password: entryValue.password,
    };
  }
  return result;
};

export const readRequiredOneOf = <T extends string>(
  record: Record<string, unknown>,
  key: string,
  allowed: readonly T[]
): T => {
  const value = record[key];
  if (!isOneOf(value, allowed)) {
    throw new Error(`Expected one of the allowed values for ${key}`);
  }
  return value;
};

export const readOptionalOneOf = <T extends string>(
  record: Record<string, unknown>,
  key: string,
  allowed: readonly T[]
): T | undefined => {
  const value = record[key];
  if (value === undefined) {
    return undefined;
  }
  if (!isOneOf(value, allowed)) {
    throw new Error(`Expected one of the allowed values for ${key}`);
  }
  return value;
};

export const readQueryParamsMedium = (record: Record<string, unknown>): QueryParamsMedium =>
  readRequiredOneOf(record, 'medium', QUERY_PARAMS_MEDIUMS);

export const readQueryParamsQueueMedium = (
  record: Record<string, unknown>
): QueryParamsQueueMedium => readRequiredOneOf(record, 'medium', QUERY_PARAMS_QUEUE_MEDIUMS);

export const readQueryParamsStatsRange = (record: Record<string, unknown>): QueryParamsStatsRange =>
  readRequiredOneOf(record, 'range', QUERY_PARAMS_STATS_RANGE_VALUES);

export const readQueryDirection = (record: Record<string, unknown>): QueryDirection =>
  readRequiredOneOf(record, 'direction', QUERY_PARAMS_DIRECTION_VALUES);

export const readCategoryMappingKey = (record: Record<string, unknown>): CategoryMappingKeys => {
  const value = record.category;
  if (typeof value !== 'string' || !CATEGORY_MAPPING_KEYS.some((key) => key === value)) {
    throw new Error('Expected one of the allowed values for category');
  }
  return value;
};

export const readAccountSignupMode = (value: unknown): AccountSignupMode => {
  if (!isOneOf(value, ACCOUNT_SIGNUP_MODE_VALUES)) {
    throw new Error('ACCOUNT_SIGNUP_MODE is missing or invalid');
  }
  return value;
};

export const readAccountNotificationType = (value: unknown): AccountNotificationTypeEnum => {
  if (!isOneOf(value, ACCOUNT_NOTIFICATION_TYPE_VALUES)) {
    throw new Error('Expected a valid account notification type');
  }
  return value;
};

export const readAccountFCMDevicePlatform = (
  record: Record<string, unknown>
): AccountFCMDevicePlatformValues =>
  readRequiredOneOf(record, 'platform', ACCOUNT_FCM_DEVICE_PLATFORM_VALUES);

export const readMediaTypePreference = (record: Record<string, unknown>): MediaTypePreference =>
  readRequiredOneOf(record, 'preferred_media_type', ['audio', 'video']);

export const readPodcastIndexSearchMedium = (
  record: Record<string, unknown>
): QueryParamsPodcastIndexSearchMedium =>
  readRequiredOneOf(record, 'medium', QUERY_PARAMS_PODCAST_INDEX_SEARCH_MEDIUMS);

export const readLiveItemStatus = (
  record: Record<string, unknown>
): (typeof LIVE_ITEM_STATUSES)[number] | undefined =>
  readOptionalOneOf(record, 'liveItemType', LIVE_ITEM_STATUSES);

export const readItemSoundbitesByChannelSort = (
  record: Record<string, unknown>
): QueryParamsItemSoundbitesByChannelSort | undefined =>
  readOptionalOneOf(record, 'sort', QUERY_PARAMS_ITEM_SOUNDBITES_BY_CHANNEL_SORT_VALUES);

export const readItemSoundbitesByItemSort = (
  record: Record<string, unknown>
): QueryParamsItemSoundbitesByItemSort | undefined =>
  readOptionalOneOf(record, 'sort', QUERY_PARAMS_ITEM_SOUNDBITES_BY_ITEM_SORT_VALUES);
