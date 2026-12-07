import type { CustomHelpers, ErrorReport } from 'joi';
import Joi from 'joi';

import {
  CATEGORY_MAPPING_KEYS,
  PLAYBACK_EVENT_KINDS,
  PLAYBACK_REPLAY_BATCH_LIMIT,
  PLAYLIST_TAG_NAME_MAX_LENGTH,
  QUERY_PARAMS_MEDIUMS,
  QUERY_PARAMS_PODCAST_INDEX_SEARCH_MEDIUMS,
} from '@podverse/helpers';
import { QUERY_PARAMS_STATS_RANGE_VALUES } from '@podverse/helpers-requests';

export const idOrIdTextParamSchema = {
  idOrIdText: Joi.string().required(),
};

export const playlistIdTextParamSchema = {
  playlist_id_text: Joi.string().required(),
};

export const personIdTextParamSchema = {
  person_id_text: Joi.string().min(7).max(15).required(),
};

export const queueIdTextParamSchema = {
  queue_id_text: Joi.string().required(),
};

export const queuePlaybackWriteFieldsSchema = {
  last_played_at: Joi.string().isoDate().optional(),
  playback_event_kind: Joi.string()
    .valid(...PLAYBACK_EVENT_KINDS)
    .optional(),
};

const CATALOG_REPLAY_REFERENCE_KEYS = [
  'item_id_text',
  'clip_id_text',
  'item_soundbite_id_text',
] as const;

const ADD_BY_RSS_REPLAY_REFERENCE_KEYS = [
  'add_by_rss_hash_id',
  'add_by_rss_resource_data',
] as const;

const replayValueHasKey = (value: Record<string, unknown>, key: string): boolean =>
  value[key] !== undefined;

/**
 * One queue resource per event. A catalog reference is a single item, clip, or soundbite id.
 * An Add by RSS reference is the hash, the resource payload, or both. The two groups cannot
 * appear on the same event.
 */
const queuePlaybackReplayEventReferencesOneResource = (
  value: Record<string, unknown>,
  helpers: CustomHelpers
): Record<string, unknown> | ErrorReport => {
  const catalogCount = CATALOG_REPLAY_REFERENCE_KEYS.filter((key) =>
    replayValueHasKey(value, key)
  ).length;
  const hasAddByRss = ADD_BY_RSS_REPLAY_REFERENCE_KEYS.some((key) => replayValueHasKey(value, key));
  const groupCount = (catalogCount > 0 ? 1 : 0) + (hasAddByRss ? 1 : 0);
  if (catalogCount > 1 || groupCount !== 1) {
    return helpers.error('any.custom');
  }
  return value;
};

const queuePlaybackReplayEventSchema = Joi.object({
  item_id_text: Joi.string().optional(),
  clip_id_text: Joi.string().optional(),
  item_soundbite_id_text: Joi.string().optional(),
  add_by_rss_hash_id: Joi.string().optional(),
  add_by_rss_resource_data: Joi.object().optional(),
  playback_event_kind: Joi.string()
    .valid(...PLAYBACK_EVENT_KINDS)
    .required(),
  last_played_at: Joi.string().isoDate().optional(),
  playback_position: Joi.number().min(0).optional(),
  media_file_duration: Joi.number().min(0).optional(),
  completed: Joi.boolean().optional(),
})
  .custom(queuePlaybackReplayEventReferencesOneResource)
  .messages({
    'any.custom':
      'must reference one item, clip, soundbite, or Add by RSS resource (hash, resource data, or both)',
  })
  .required();

export type QueuePlaybackReplayBodyEvent = {
  add_by_rss_hash_id?: string;
  add_by_rss_resource_data?: object;
  clip_id_text?: string;
  completed?: boolean;
  item_id_text?: string;
  item_soundbite_id_text?: string;
  last_played_at?: string;
  media_file_duration?: number;
  playback_event_kind: (typeof PLAYBACK_EVENT_KINDS)[number];
  playback_position?: number;
};

export const queuePlaybackReplayBodySchema = Joi.object({
  events: Joi.array()
    .items(queuePlaybackReplayEventSchema)
    .min(1)
    .max(PLAYBACK_REPLAY_BATCH_LIMIT)
    .required(),
}).required();

export const queueRemovalTombstoneBodySchema = Joi.object({
  last_played_at: Joi.string().isoDate().optional(),
}).default({});

export const channelIdTextParamSchema = {
  channel_id_text: Joi.string().required(),
};

export const itemIdTextParamSchema = {
  item_id_text: Joi.string().required(),
};

export const clipIdTextParamSchema = {
  clip_id_text: Joi.string().required(),
};

export const itemSoundbiteIdTextParamSchema = {
  item_soundbite_id_text: Joi.string().required(),
};

export const accountIdTextParamSchema = {
  account_id_text: Joi.string().required(),
};

export const pageQuerySchema = {
  page: Joi.number().integer().min(1).required(),
};

export const pageDefaultQuerySchema = {
  page: Joi.number().integer().min(1).default(1),
};

export const pageRangeQuerySchema = {
  page: Joi.number().integer().min(1).required(),
  range: Joi.string()
    .valid(...QUERY_PARAMS_STATS_RANGE_VALUES)
    .required(),
};

export const directoryFilterTermSchema = {
  q: Joi.string().allow('').max(2000).optional(),
};

export const mediumPageQuerySchema = {
  medium: Joi.string()
    .valid(...QUERY_PARAMS_MEDIUMS)
    .required(),
  page: Joi.number().integer().min(1).required(),
};

export const mediumPageRangeQuerySchema = {
  medium: Joi.string()
    .valid(...QUERY_PARAMS_MEDIUMS)
    .required(),
  page: Joi.number().integer().min(1).required(),
  range: Joi.string()
    .valid(...QUERY_PARAMS_STATS_RANGE_VALUES)
    .required(),
};

export const mediumCategoryPageQuerySchema = {
  medium: Joi.string()
    .valid(...QUERY_PARAMS_MEDIUMS)
    .required(),
  category: Joi.string()
    .valid(...CATEGORY_MAPPING_KEYS)
    .required(),
  page: Joi.number().integer().min(1).required(),
};

export const mediumCategoryPageRangeQuerySchema = {
  medium: Joi.string()
    .valid(...QUERY_PARAMS_MEDIUMS)
    .required(),
  category: Joi.string()
    .valid(...CATEGORY_MAPPING_KEYS)
    .required(),
  page: Joi.number().integer().min(1).required(),
  range: Joi.string()
    .valid(...QUERY_PARAMS_STATS_RANGE_VALUES)
    .required(),
};

export const podcastIndexSearchQuerySchema = {
  q: Joi.string().trim().min(1).required(),
  medium: Joi.string()
    .valid(...QUERY_PARAMS_PODCAST_INDEX_SEARCH_MEDIUMS)
    .default('all'),
};

export const channelTitleSearchQuerySchema = {
  q: Joi.string().trim().min(1).max(255).required(),
  medium: Joi.string()
    .valid(...QUERY_PARAMS_PODCAST_INDEX_SEARCH_MEDIUMS)
    .default('all'),
  page: Joi.number().integer().min(1).required(),
};

export const playlistTagSearchQuerySchema = {
  q: Joi.string().trim().min(1).max(PLAYLIST_TAG_NAME_MAX_LENGTH).required(),
};

export const playlistPublicRecentQuerySchema = {
  ...mediumPageQuerySchema,
  ...directoryFilterTermSchema,
  tag: Joi.string().allow('').max(PLAYLIST_TAG_NAME_MAX_LENGTH).optional(),
};

export const playlistPublicTopQuerySchema = {
  ...mediumPageRangeQuerySchema,
  ...directoryFilterTermSchema,
  tag: Joi.string().allow('').max(PLAYLIST_TAG_NAME_MAX_LENGTH).optional(),
};

export const positionBetweenBodySchema = {
  position1: Joi.number().min(0).required(),
  position2: Joi.number().min(Joi.ref('position1')).required(),
};

export const localeBodySchema = {
  locale: Joi.string().required(),
};

export const tokenBodySchema = {
  token: Joi.string().required(),
};

export const emailBodySchema = {
  email: Joi.string().email().required(),
};
