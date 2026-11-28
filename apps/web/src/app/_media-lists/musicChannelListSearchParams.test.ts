import { beforeEach, describe, expect, it } from 'vitest';

import { bindWebListScreenDefaults } from '../../lib/listScreenDefaults';
import { getArtistsPageFilterParams } from './artists/ArtistsPageDropdownConfig';
import { parseMusicChannelListSearchParams } from './musicChannelListSearchParams';

describe('parseMusicChannelListSearchParams', () => {
  beforeEach(() => {
    bindWebListScreenDefaults({
      browse: { chip: null, sort: null, view: null },
      home: { chip: null, sort: null, view: null },
    });
  });

  it('keeps the subscribed page, a_z sort, and month range, with no category', () => {
    const result = parseMusicChannelListSearchParams(
      'subscribed',
      { page: '2', type: 'global', sort: 'a_z', range: 'month' },
      true,
      undefined,
      getArtistsPageFilterParams
    );

    expect(result).toEqual({
      currentType: 'subscribed',
      currentSort: 'a_z',
      currentRange: 'month',
      currentPage: 2,
    });
  });

  it('uses the cookie when the query sort is not in the schema', () => {
    const result = parseMusicChannelListSearchParams(
      'subscribed',
      { sort: 'nope' },
      true,
      { type: 'subscribed', sort: 'oldest', range: null },
      getArtistsPageFilterParams
    );

    expect(result).toEqual({
      currentType: 'subscribed',
      currentSort: 'oldest',
      currentRange: null,
      currentPage: 1,
    });
  });

  it('opens a signed-in browse list on global and recent when the query is empty', () => {
    const result = parseMusicChannelListSearchParams(
      'browse',
      {},
      true,
      undefined,
      getArtistsPageFilterParams
    );

    expect(result).toEqual({
      currentType: 'global',
      currentSort: 'recent',
      currentRange: null,
      currentPage: 1,
    });
  });

  it('replaces a signed-out subscribed browse query with the global fallback', () => {
    const result = parseMusicChannelListSearchParams(
      'browse',
      { type: 'subscribed', page: '6', sort: 'top' },
      false,
      undefined,
      getArtistsPageFilterParams
    );

    expect(result).toEqual({
      currentType: 'global',
      currentSort: 'recent',
      currentRange: null,
      currentPage: 1,
    });
  });

  it('leaves a non-numeric subscribed page as NaN', () => {
    const result = parseMusicChannelListSearchParams(
      'subscribed',
      { page: 'foo' },
      true,
      undefined,
      getArtistsPageFilterParams
    );

    expect(result.currentPage).toBeNaN();
  });
});
