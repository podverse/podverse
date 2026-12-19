import { describe, expect, it } from 'vitest';

import { rememberClipEpisodeId, resetClipEpisodeMemoryForTests } from '../lib/clipEpisodeMemory';
import {
  rememberItemCanShowBoostAction,
  resetItemBoostActionChromeForTests,
} from '../lib/itemBoostActionChrome';
import { buildClipDetailParams } from './clipDetailParams';

describe('buildClipDetailParams', () => {
  it('keys the Boost preview on the parent episode id', () => {
    resetClipEpisodeMemoryForTests();
    resetItemBoostActionChromeForTests();
    rememberItemCanShowBoostAction('ep-1', true);

    expect(buildClipDetailParams({ clipId: 'clip-1', episodeId: 'ep-1' })).toEqual({
      clipId: 'clip-1',
      episodeId: 'ep-1',
      previewCanShowBoostAction: true,
    });
  });

  it('fills the parent episode from a previous visit', () => {
    resetClipEpisodeMemoryForTests();
    resetItemBoostActionChromeForTests();
    rememberClipEpisodeId('clip-1', 'ep-1');
    rememberItemCanShowBoostAction('ep-1', false);

    expect(buildClipDetailParams({ clipId: 'clip-1' })).toEqual({
      clipId: 'clip-1',
      episodeId: 'ep-1',
      previewCanShowBoostAction: false,
    });
  });

  it('leaves a deep link with only the clip id until the episode is known', () => {
    resetClipEpisodeMemoryForTests();
    resetItemBoostActionChromeForTests();

    expect(buildClipDetailParams({ clipId: 'clip-1' })).toEqual({
      clipId: 'clip-1',
    });
  });
});
