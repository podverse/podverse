import { describe, expect, it, vi } from 'vitest';

import {
  rememberItemCanShowBoostAction,
  resetItemBoostActionChromeForTests,
} from '../lib/itemBoostActionChrome';
import { buildEpisodeDetailParams } from './episodeDetailParams';
import { buildTrackDetailParams } from './trackDetailParams';

vi.mock('expo-image', () => ({
  Image: { prefetch: vi.fn() },
}));

describe('buildEpisodeDetailParams', () => {
  it('fills the Boost preview from the item cache', () => {
    resetItemBoostActionChromeForTests();
    rememberItemCanShowBoostAction('ep-1', true);

    expect(buildEpisodeDetailParams({ episodeId: 'ep-1' })).toEqual({
      episodeId: 'ep-1',
      previewCanShowBoostAction: true,
    });
  });
});

describe('buildTrackDetailParams', () => {
  it('fills the Boost preview from the item cache', () => {
    resetItemBoostActionChromeForTests();
    rememberItemCanShowBoostAction('tr-1', false);

    expect(buildTrackDetailParams({ trackId: 'tr-1' })).toEqual({
      previewCanShowBoostAction: false,
      trackId: 'tr-1',
    });
  });
});
