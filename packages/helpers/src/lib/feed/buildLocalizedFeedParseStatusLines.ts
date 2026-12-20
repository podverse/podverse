import { formatDateTimeAbbrev } from '../date.js';
import type {
  FeedParseStatusInput,
  FeedParseStatusLabels,
  FeedParseStatusLines,
} from './buildFeedParseStatusLines.js';
import { buildFeedParseStatusLines } from './buildFeedParseStatusLines.js';

export type FeedParseStatusTranslateSettings = (
  key: 'feed.last_failed_parse' | 'feed.never_fully_parsed',
  values?: { date?: string }
) => string;

export type FeedParseStatusTranslateFeatures = (
  key: 'add_by_rss.last_parsed',
  values?: { date?: string }
) => string;

export function createFeedParseStatusLabels(
  tSettings: FeedParseStatusTranslateSettings,
  tFeatures: FeedParseStatusTranslateFeatures
): FeedParseStatusLabels {
  return {
    lastParsed: (date) => tFeatures('add_by_rss.last_parsed', { date }),
    lastFailedParse: (date) => tSettings('feed.last_failed_parse', { date }),
    neverFullyParsed: tSettings('feed.never_fully_parsed'),
  };
}

export function buildLocalizedFeedParseStatusLines(
  input: FeedParseStatusInput,
  locale: string,
  tSettings: FeedParseStatusTranslateSettings,
  tFeatures: FeedParseStatusTranslateFeatures
): FeedParseStatusLines {
  return buildFeedParseStatusLines(
    input,
    (iso) => formatDateTimeAbbrev(iso, locale),
    createFeedParseStatusLabels(tSettings, tFeatures)
  );
}
