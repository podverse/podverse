import { describe, expect, it } from 'vitest';

import {
  recommendationShowSourceFromCode,
  recommendationShowSourcesForChip,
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

  it('maps stored source codes', () => {
    expect(recommendationShowSourceFromCode(1)).toBe('listeners');
    expect(recommendationShowSourceFromCode(4)).toBe('categories');
    expect(recommendationShowSourceFromCode(0)).toBeNull();
  });
});
