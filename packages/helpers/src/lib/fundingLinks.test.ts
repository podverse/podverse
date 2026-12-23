import { describe, expect, it } from 'vitest';

import { resolveFundingLinks } from './fundingLinks.js';

const channelFundings = [
  {
    id: 1,
    title: 'Channel Funding',
    url: 'https://example.com/channel',
  },
];

const itemFundings = [
  {
    id: 2,
    title: 'Item Funding',
    url: 'https://example.com/item',
  },
];

describe('resolveFundingLinks', () => {
  it('prefers item-level funding links over channel-level links', () => {
    expect(resolveFundingLinks({ channelFundings, itemFundings })).toEqual(itemFundings);
  });

  it('falls back to channel-level links when the item has no funding links', () => {
    expect(resolveFundingLinks({ channelFundings, itemFundings: [] })).toEqual(channelFundings);
    expect(resolveFundingLinks({ channelFundings })).toEqual(channelFundings);
  });

  it('returns no links when neither the item nor the channel has funding links', () => {
    expect(resolveFundingLinks({})).toEqual([]);
    expect(resolveFundingLinks({ channelFundings: [], itemFundings: [] })).toEqual([]);
  });
});
