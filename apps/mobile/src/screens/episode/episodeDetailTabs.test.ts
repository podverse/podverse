import { describe, expect, it } from 'vitest';

import { resolveEpisodeDetailTabs } from './episodeDetailTabs';

describe('resolveEpisodeDetailTabs', () => {
  it('places Boosts immediately before Funding and keeps always-on chips first', () => {
    expect(
      resolveEpisodeDetailTabs({
        episode: {
          item_fundings: [{ id: 1 }],
        },
        hasBoosts: true,
        previewFlags: null,
      })
    ).toEqual(['summary', 'clips', 'boosts', 'funding']);
  });

  it('offers Funding from channel funding links when the item has none', () => {
    expect(
      resolveEpisodeDetailTabs({
        channelFundings: [{ id: 1, url: 'https://example.com/support' }],
        episode: {
          item_fundings: [],
        },
        hasBoosts: false,
        previewFlags: null,
      })
    ).toEqual(['summary', 'clips', 'funding']);
  });
});
