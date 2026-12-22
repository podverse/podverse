import { describe, expect, it } from 'vitest';

import { makeChapter, makeClip } from '../../test/dtoFixtures';
import { hasEpisodeChaptersForTrackNavigation } from './hasEpisodeChaptersForTrackNavigation.js';

describe('hasEpisodeChaptersForTrackNavigation', () => {
  it('returns true when chapters exist and no clip or soundbite is active', () => {
    expect(
      hasEpisodeChaptersForTrackNavigation({
        mpClip: null,
        mpItemSoundbite: null,
        mpItemChapters: [makeChapter({ id_text: 'ch-1' })],
      })
    ).toBe(true);
  });

  it('returns false when a clip is active', () => {
    expect(
      hasEpisodeChaptersForTrackNavigation({
        mpClip: makeClip({ id_text: 'clip-1' }),
        mpItemSoundbite: null,
        mpItemChapters: [makeChapter({ id_text: 'ch-1' })],
      })
    ).toBe(false);
  });

  it('returns false when chapters are missing', () => {
    expect(
      hasEpisodeChaptersForTrackNavigation({
        mpClip: null,
        mpItemSoundbite: null,
        mpItemChapters: null,
      })
    ).toBe(false);
  });
});
