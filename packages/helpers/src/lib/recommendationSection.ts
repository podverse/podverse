import type { RecommendationShowChip } from './recommendationWeight.js';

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
