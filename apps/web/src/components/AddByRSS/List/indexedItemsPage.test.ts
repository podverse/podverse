import { describe, expect, it } from 'vitest';

import { indexedItemsPageTotalPages } from './indexedItemsPage';

describe('indexedItemsPageTotalPages', () => {
  it('returns null when totalCount is 0', () => {
    expect(indexedItemsPageTotalPages(0, 20)).toBeNull();
  });

  it('returns null when totalCount is negative', () => {
    expect(indexedItemsPageTotalPages(-1, 20)).toBeNull();
  });

  it('returns 1 when one item fits on the first page', () => {
    expect(indexedItemsPageTotalPages(1, 20)).toBe(1);
  });

  it('returns 1 when totalCount fills exactly one page', () => {
    expect(indexedItemsPageTotalPages(20, 20)).toBe(1);
  });

  it('returns 2 when totalCount is one past a full page', () => {
    expect(indexedItemsPageTotalPages(21, 20)).toBe(2);
  });

  it('returns 2 when totalCount fills exactly two pages', () => {
    expect(indexedItemsPageTotalPages(40, 20)).toBe(2);
  });
});
