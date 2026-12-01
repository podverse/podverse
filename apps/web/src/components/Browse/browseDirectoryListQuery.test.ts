import { describe, expect, it } from 'vitest';

import { browseDirectoryListQuery } from './browseDirectoryListQuery';

describe('browseDirectoryListQuery', () => {
  it('returns the term as q for a browse list that is not subscribed and has no category', () => {
    expect(
      browseDirectoryListQuery({
        browse: true,
        categoryChosen: false,
        subscribed: false,
        term: 'Daily',
      })
    ).toEqual({ q: 'Daily' });
  });

  it('returns an empty object when the list is not browse', () => {
    expect(
      browseDirectoryListQuery({
        browse: false,
        categoryChosen: false,
        subscribed: false,
        term: 'Daily',
      })
    ).toEqual({});
  });

  it('returns an empty object for a subscribed list even when a term is set', () => {
    expect(
      browseDirectoryListQuery({
        browse: true,
        categoryChosen: false,
        subscribed: true,
        term: 'Daily',
      })
    ).toEqual({});
  });

  it('returns an empty object when the term is null', () => {
    expect(
      browseDirectoryListQuery({
        browse: true,
        categoryChosen: false,
        subscribed: false,
        term: null,
      })
    ).toEqual({});
  });

  it('returns an empty object when a category is chosen even when a term is set', () => {
    expect(
      browseDirectoryListQuery({
        browse: true,
        categoryChosen: true,
        subscribed: false,
        term: 'Daily',
      })
    ).toEqual({});
  });
});
