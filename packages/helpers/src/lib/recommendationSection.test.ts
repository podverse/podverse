import { describe, expect, it } from 'vitest';

import {
  isRecommendationSectionCollapsed,
  parseCollapsedRecommendationSections,
  recommendationSectionCollapseKey,
  recommendationShowSourceFromCode,
  recommendationShowSourcesForChip,
  withRecommendationSectionOpen,
} from './recommendationSection.js';

describe('recommendation sections', () => {
  it('keeps categories on podcasts and omits them on albums and artists', () => {
    expect(recommendationShowSourcesForChip('podcasts')).toEqual([
      'listeners',
      'creators',
      'people',
      'categories',
    ]);
    expect(recommendationShowSourcesForChip('albums')).toEqual(['listeners', 'creators', 'people']);
    expect(recommendationShowSourcesForChip('artists')).toEqual([
      'listeners',
      'creators',
      'people',
    ]);
  });

  it('remembers each chip and section on its own and drops junk', () => {
    const podcastsListeners = recommendationSectionCollapseKey('podcasts', 'listeners');
    const albumsListeners = recommendationSectionCollapseKey('albums', 'listeners');
    expect(podcastsListeners).toBe('podcasts:listeners');
    expect(albumsListeners).toBe('albums:listeners');
    expect(recommendationSectionCollapseKey('albums', 'categories')).toBeNull();
    expect(recommendationSectionCollapseKey('people', 'listeners')).toBeNull();
    expect(recommendationSectionCollapseKey('people', 'followed_shows')).toBe(
      'people:followed_shows'
    );

    expect(parseCollapsedRecommendationSections(undefined)).toEqual([]);
    expect(
      parseCollapsedRecommendationSections([
        'podcasts:listeners',
        'podcasts:listeners',
        'albums:categories',
        'nope',
        4,
        'people:followed_shows',
      ])
    ).toEqual(['podcasts:listeners', 'people:followed_shows']);

    const closed = withRecommendationSectionOpen([], 'podcasts:listeners', false);
    expect(isRecommendationSectionCollapsed(closed, podcastsListeners)).toBe(true);
    expect(isRecommendationSectionCollapsed(closed, albumsListeners)).toBe(false);
    expect(withRecommendationSectionOpen(closed, 'podcasts:listeners', true)).toEqual([]);
    expect(withRecommendationSectionOpen(closed, 'albums:categories', false)).toEqual(closed);
  });

  it('maps stored source codes', () => {
    expect(recommendationShowSourceFromCode(1)).toBe('listeners');
    expect(recommendationShowSourceFromCode(4)).toBe('categories');
    expect(recommendationShowSourceFromCode(0)).toBeNull();
  });
});
