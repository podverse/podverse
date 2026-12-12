import type { RecommendationShowChip } from './recommendationWeight.js';
import { isRecommendationChip, isRecommendationShowChip } from './recommendationWeight.js';

/** Highest first. A show is stored under the first source that produced it. */
export const RECOMMENDATION_SHOW_SOURCES = [
  'listeners',
  'creators',
  'people',
  'categories',
] as const;

export type RecommendationShowSource = (typeof RECOMMENDATION_SHOW_SOURCES)[number];

/** People chip. A person is listed in the first section that has them. */
export const RECOMMENDATION_PERSON_SOURCES = ['followed_shows', 'recommended_shows'] as const;

export type RecommendationPersonSource = (typeof RECOMMENDATION_PERSON_SOURCES)[number];

export type RecommendationNotice = 'create_account' | 'taste_profile_off';

/** Stored `stats_recommendation.source`. Lower numbers win. */
export const RECOMMENDATION_SHOW_SOURCE_CODE: Record<RecommendationShowSource, number> = {
  listeners: 1,
  creators: 2,
  people: 3,
  categories: 4,
};

/** Shows kept per source per chip. */
export const RECOMMENDATION_SOURCE_LIMIT = 25;

export function isRecommendationShowSource(value: string): value is RecommendationShowSource {
  return RECOMMENDATION_SHOW_SOURCES.some((source) => source === value);
}

export function isRecommendationPersonSource(value: string): value is RecommendationPersonSource {
  return RECOMMENDATION_PERSON_SOURCES.some((source) => source === value);
}

export function recommendationShowSourceFromCode(code: number): RecommendationShowSource | null {
  for (const source of RECOMMENDATION_SHOW_SOURCES) {
    if (RECOMMENDATION_SHOW_SOURCE_CODE[source] === code) {
      return source;
    }
  }
  return null;
}

/**
 * Sections for one show chip. Categories are podcast metadata, so Albums and Artists omit them.
 */
export function recommendationShowSourcesForChip(
  chip: RecommendationShowChip
): RecommendationShowSource[] {
  if (chip === 'podcasts') {
    return [...RECOMMENDATION_SHOW_SOURCES];
  }
  return ['listeners', 'creators', 'people'];
}

const COLLAPSE_KEY_SEPARATOR = ':';

/**
 * Closed recommendation sections on this device. The key is `chip:source`.
 * A key that is absent is open. Podcasts and albums keep separate keys.
 */
export function recommendationSectionCollapseKey(chip: string, source: string): string | null {
  if (!isRecommendationChip(chip)) {
    return null;
  }
  if (isRecommendationShowChip(chip)) {
    if (!recommendationShowSourcesForChip(chip).some((item) => item === source)) {
      return null;
    }
  } else if (!RECOMMENDATION_PERSON_SOURCES.some((item) => item === source)) {
    return null;
  }
  return `${chip}${COLLAPSE_KEY_SEPARATOR}${source}`;
}

function collapseKeyFromStored(value: string): string | null {
  const separator = value.indexOf(COLLAPSE_KEY_SEPARATOR);
  if (separator <= 0) {
    return null;
  }
  return recommendationSectionCollapseKey(
    value.slice(0, separator),
    value.slice(separator + COLLAPSE_KEY_SEPARATOR.length)
  );
}

/** Drops anything that is not a closed section for a chip that has that section. */
export function parseCollapsedRecommendationSections(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const keys: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') {
      continue;
    }
    const key = collapseKeyFromStored(item);
    if (key !== null && !keys.includes(key)) {
      keys.push(key);
    }
  }
  return keys;
}

export function isRecommendationSectionCollapsed(
  collapsed: readonly string[],
  key: string | null
): boolean {
  if (key === null) {
    return false;
  }
  return parseCollapsedRecommendationSections(collapsed).includes(key);
}

/** Returns the closed-key list after one section opens or closes. */
export function withRecommendationSectionOpen(
  collapsed: readonly string[],
  key: string,
  open: boolean
): string[] {
  const current = parseCollapsedRecommendationSections(collapsed);
  if (collapseKeyFromStored(key) !== key) {
    return current;
  }
  if (open) {
    return current.filter((item) => item !== key);
  }
  if (current.includes(key)) {
    return current;
  }
  return [...current, key];
}
