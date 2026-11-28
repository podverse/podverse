import { beforeEach, describe, expect, it } from 'vitest';

import { bindWebListScreenDefaults } from '../../lib/listScreenDefaults';
import { parseAvCategoryListSearchParams } from './avCategoryListSearchParams';

const signedInBrowseEmpty = {
  currentType: 'global',
  currentSort: 'recent',
  currentRange: null,
  currentCategory: null,
  currentPage: 1,
} as const;

describe('parseAvCategoryListSearchParams', () => {
  beforeEach(() => {
    bindWebListScreenDefaults({
      browse: { chip: null, sort: null, view: null },
      home: { chip: null, sort: null, view: null },
    });
  });

  it('forces a subscribed list onto the subscribed type and drops the category', () => {
    expect(
      parseAvCategoryListSearchParams(
        'subscribed',
        { page: '3', type: 'global', sort: 'top', range: 'week', category: 'news' },
        true
      )
    ).toEqual({
      currentType: 'subscribed',
      currentSort: 'top',
      currentRange: 'week',
      currentCategory: null,
      currentPage: 3,
    });
  });

  it('uses the first page when the query repeats the key', () => {
    expect(
      parseAvCategoryListSearchParams('subscribed', { page: ['4', '9'] }, true).currentPage
    ).toBe(4);
  });

  it('leaves a non-numeric page as NaN', () => {
    expect(
      parseAvCategoryListSearchParams('subscribed', { page: 'foo' }, true).currentPage
    ).toBeNaN();
  });

  it('fills the directory week range when top has no range', () => {
    expect(
      parseAvCategoryListSearchParams('browse', { page: '2', type: 'global', sort: 'top' }, true)
    ).toEqual({
      currentType: 'global',
      currentSort: 'top',
      currentRange: 'week',
      currentCategory: null,
      currentPage: 2,
    });
  });

  it('opens a signed-in browse list with an empty query on global and recent', () => {
    expect(parseAvCategoryListSearchParams('browse', {}, true)).toEqual(signedInBrowseEmpty);
  });

  it('replaces a signed-out subscribed query with the browse fallback', () => {
    expect(
      parseAvCategoryListSearchParams(
        'browse',
        { type: 'subscribed', page: '6', sort: 'top' },
        false
      )
    ).toEqual(signedInBrowseEmpty);
  });

  it('drops the query when the category is not a real category', () => {
    expect(
      parseAvCategoryListSearchParams(
        'browse',
        { page: '5', category: 'not-a-real-category' },
        true
      )
    ).toEqual(signedInBrowseEmpty);
  });
});
