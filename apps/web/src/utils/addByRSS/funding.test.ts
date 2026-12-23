import { describe, expect, it } from 'vitest';

import type { AddByRssFundingSource } from './funding';
import { buildAddByRssFundings } from './funding';

const mappedFeedWithFunding = (
  funding: Array<{ title?: string | null; url?: unknown }> | undefined
): AddByRssFundingSource => ({
  channel: {
    funding,
  },
});

describe('buildAddByRssFundings', () => {
  it('maps valid channel funding links with stable ids and cleaned titles', () => {
    expect(
      buildAddByRssFundings(
        mappedFeedWithFunding([
          { title: ' Support the Show ', url: 'https://example.com/support' },
          { title: '   ', url: ' https://example.com/no-title ' },
        ])
      )
    ).toEqual([
      { id: 1, title: 'Support the Show', url: 'https://example.com/support' },
      { id: 2, title: null, url: 'https://example.com/no-title' },
    ]);
  });

  it('omits entries without a non-empty URL string', () => {
    expect(
      buildAddByRssFundings(
        mappedFeedWithFunding([
          { title: 'Missing URL' },
          { title: 'Empty URL', url: '' },
          { title: 'Blank URL', url: '   ' },
          { title: 'Not a string', url: 42 },
          { title: 'Valid', url: 'https://example.com/fund' },
        ])
      )
    ).toEqual([{ id: 1, title: 'Valid', url: 'https://example.com/fund' }]);
  });

  it('returns no links when the mapped feed or its funding list is absent', () => {
    expect(buildAddByRssFundings(null)).toEqual([]);
    expect(buildAddByRssFundings(undefined)).toEqual([]);
    expect(buildAddByRssFundings(mappedFeedWithFunding(undefined))).toEqual([]);
  });
});
