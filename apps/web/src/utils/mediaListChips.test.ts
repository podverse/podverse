import { describe, expect, it } from 'vitest';

import {
  ADD_BY_RSS_CHIPS,
  BROWSE_CHIPS,
  buildMediaListChipPath,
  MEDIA_LIST_CHIP_LABEL_KEYS,
  mediaListChipChrome,
  mediaListChipsForCatalog,
  RECOMMENDATION_CHIPS,
  resolveMediaListChip,
  shouldShowBrowseByRecentAction,
  shouldShowBrowseEmptyMessage,
  SUBSCRIBED_CHIPS,
} from './mediaListChips';

describe('resolveMediaListChip', () => {
  it('lets a valid URL value win over a stored value', () => {
    expect(
      resolveMediaListChip({
        chips: SUBSCRIBED_CHIPS,
        defaultChip: 'podcasts',
        storedValue: 'episodes',
        urlValue: 'clips',
      })
    ).toEqual({ chip: 'clips', urlChip: 'clips' });
  });

  it('falls back to the stored value when the URL value is not a chip', () => {
    expect(
      resolveMediaListChip({
        chips: SUBSCRIBED_CHIPS,
        defaultChip: 'podcasts',
        storedValue: 'albums',
        urlValue: 'nope',
      })
    ).toEqual({ chip: 'albums', urlChip: null });
  });

  it('falls back to the default when the stored value is not in the chip list', () => {
    expect(
      resolveMediaListChip({
        chips: SUBSCRIBED_CHIPS,
        defaultChip: 'podcasts',
        storedValue: 'queue',
        urlValue: undefined,
      })
    ).toEqual({ chip: 'podcasts', urlChip: null });
  });

  it('uses the first entry of an array URL value', () => {
    expect(
      resolveMediaListChip({
        chips: BROWSE_CHIPS,
        defaultChip: 'podcasts',
        storedValue: 'episodes',
        urlValue: ['tracks', 'clips'],
      })
    ).toEqual({ chip: 'tracks', urlChip: 'tracks' });
  });

  it('uses the default when nothing is set', () => {
    expect(
      resolveMediaListChip({
        chips: SUBSCRIBED_CHIPS,
        defaultChip: 'podcasts',
        storedValue: undefined,
        urlValue: undefined,
      })
    ).toEqual({ chip: 'podcasts', urlChip: null });
  });
});

describe('buildMediaListChipPath', () => {
  it('omits the default chip and names every other chip in tab', () => {
    expect(buildMediaListChipPath('subscribed', 'podcasts')).toBe('/subscribed');
    expect(buildMediaListChipPath('subscribed', 'episodes', 'episodes')).toBe('/subscribed');
    expect(buildMediaListChipPath('subscribed', 'podcasts', 'episodes')).toBe(
      '/subscribed?tab=podcasts'
    );
    expect(buildMediaListChipPath('browse', 'episodes')).toBe('/browse?tab=episodes');
    expect(buildMediaListChipPath('add-by-rss', 'podcasts')).toBe('/add-by-rss');
  });
});

describe('chip lists', () => {
  it('matches mobile Home, Browse, and Add by RSS order', () => {
    expect(SUBSCRIBED_CHIPS).toEqual([
      'podcasts',
      'episodes',
      'clips',
      'artists',
      'albums',
      'tracks',
      'livestreams',
      'playlists',
      'users',
      'people',
    ]);
    expect(BROWSE_CHIPS).toEqual(SUBSCRIBED_CHIPS);
    expect(ADD_BY_RSS_CHIPS).toEqual([
      'podcasts',
      'episodes',
      'artists',
      'albums',
      'tracks',
      'livestreams',
    ]);
  });

  it('labels Livestreams with the shared catalog key', () => {
    expect(MEDIA_LIST_CHIP_LABEL_KEYS.livestreams).toBe('media.livestream.livestreams');
  });
});

describe('mediaListChipsForCatalog', () => {
  it('returns the same array for each chip list when Music is on', () => {
    expect(mediaListChipsForCatalog(SUBSCRIBED_CHIPS, true)).toBe(SUBSCRIBED_CHIPS);
    expect(mediaListChipsForCatalog(BROWSE_CHIPS, true)).toBe(BROWSE_CHIPS);
    expect(mediaListChipsForCatalog(ADD_BY_RSS_CHIPS, true)).toBe(ADD_BY_RSS_CHIPS);
    expect(mediaListChipsForCatalog(RECOMMENDATION_CHIPS, true)).toBe(RECOMMENDATION_CHIPS);
  });

  it('drops artists, albums, and tracks and keeps order when Music is off', () => {
    expect(mediaListChipsForCatalog(SUBSCRIBED_CHIPS, false)).toEqual([
      'podcasts',
      'episodes',
      'clips',
      'livestreams',
      'playlists',
      'users',
      'people',
    ]);
    expect(mediaListChipsForCatalog(BROWSE_CHIPS, false)).toEqual([
      'podcasts',
      'episodes',
      'clips',
      'livestreams',
      'playlists',
      'users',
      'people',
    ]);
    expect(mediaListChipsForCatalog(ADD_BY_RSS_CHIPS, false)).toEqual([
      'podcasts',
      'episodes',
      'livestreams',
    ]);
    expect(mediaListChipsForCatalog(RECOMMENDATION_CHIPS, false)).toEqual(['podcasts', 'people']);
  });
});

describe('shouldShowBrowseByRecentAction', () => {
  it('offers Recent only on an empty Browse Top list', () => {
    expect(shouldShowBrowseByRecentAction({ showEmpty: true, sort: 'top' })).toBe(true);
    expect(shouldShowBrowseByRecentAction({ showEmpty: true, sort: 'recent' })).toBe(false);
    expect(shouldShowBrowseByRecentAction({ showEmpty: false, sort: 'top' })).toBe(false);
  });
});

describe('shouldShowBrowseEmptyMessage', () => {
  it('shows the message on an empty first Browse page that has finished loading', () => {
    expect(
      shouldShowBrowseEmptyMessage({
        isBrowse: true,
        isLoading: false,
        page: 1,
        rowCount: 0,
      })
    ).toBe(true);
  });

  it('hides the message while loading, on a later page, when rows exist, or outside Browse', () => {
    expect(
      shouldShowBrowseEmptyMessage({
        isBrowse: true,
        isLoading: true,
        page: 1,
        rowCount: 0,
      })
    ).toBe(false);
    expect(
      shouldShowBrowseEmptyMessage({
        isBrowse: true,
        isLoading: false,
        page: 2,
        rowCount: 0,
      })
    ).toBe(false);
    expect(
      shouldShowBrowseEmptyMessage({
        isBrowse: true,
        isLoading: false,
        page: 1,
        rowCount: 1,
      })
    ).toBe(false);
    expect(
      shouldShowBrowseEmptyMessage({
        isBrowse: false,
        isLoading: false,
        page: 1,
        rowCount: 0,
      })
    ).toBe(false);
  });
});

describe('mediaListChipChrome', () => {
  it('gives Subscribed Clips Sort and no gear', () => {
    expect(mediaListChipChrome('subscribed', 'clips')).toEqual({
      showCategory: false,
      showSort: true,
      showViewSelector: false,
      showPlaylistsMedium: false,
      filterDefaultsPage: 'subscribed-clips',
      viewModeScope: null,
    });
  });

  it('gives Livestreams no trailing controls on every chips page', () => {
    expect(mediaListChipChrome('subscribed', 'livestreams')).toEqual({
      showCategory: false,
      showSort: false,
      showViewSelector: false,
      showPlaylistsMedium: false,
      filterDefaultsPage: null,
      viewModeScope: null,
    });
    expect(mediaListChipChrome('browse', 'livestreams').showSort).toBe(false);
    expect(mediaListChipChrome('add-by-rss', 'livestreams').showSort).toBe(false);
  });

  it('gives Browse Podcasts Categories, Sort, and the gear', () => {
    const chrome = mediaListChipChrome('browse', 'podcasts');
    expect(chrome.showCategory).toBe(true);
    expect(chrome.showSort).toBe(true);
    expect(chrome.showViewSelector).toBe(true);
    expect(chrome.filterDefaultsPage).toBe('podcasts');
    expect(chrome.viewModeScope).toEqual({ kind: 'list', name: 'browse-podcasts' });
  });

  it('gives Recommendations no trailing controls', () => {
    expect(mediaListChipChrome('recommendations', 'albums')).toEqual({
      showCategory: false,
      showSort: false,
      showViewSelector: false,
      showPlaylistsMedium: false,
      filterDefaultsPage: null,
      viewModeScope: null,
    });
    expect(mediaListChipChrome('recommendations', 'people').showViewSelector).toBe(false);
  });

  it('gives Browse Playlists the medium chip and Sort, and Browse Users Sort only', () => {
    expect(mediaListChipChrome('browse', 'playlists')).toMatchObject({
      showPlaylistsMedium: true,
      showSort: true,
      showViewSelector: false,
      filterDefaultsPage: 'browse-playlists',
    });
    expect(mediaListChipChrome('browse', 'users')).toMatchObject({
      showPlaylistsMedium: false,
      showSort: true,
      showViewSelector: false,
      filterDefaultsPage: 'browse-users',
    });
    expect(mediaListChipChrome('subscribed', 'playlists')).toMatchObject({
      showCategory: false,
      showPlaylistsMedium: true,
      showSort: true,
      filterDefaultsPage: 'subscribed-playlists',
    });
    expect(mediaListChipChrome('subscribed', 'users')).toMatchObject({
      showCategory: false,
      showPlaylistsMedium: false,
      showSort: true,
      filterDefaultsPage: 'subscribed-users',
    });
    expect(mediaListChipChrome('subscribed', 'people').showCategory).toBe(false);
    expect(mediaListChipChrome('subscribed', 'people').showSort).toBe(false);
  });

  it('gives Add by RSS Sort and the gear on every chip but Livestreams', () => {
    expect(mediaListChipChrome('add-by-rss', 'episodes')).toEqual({
      showCategory: false,
      showSort: true,
      showViewSelector: true,
      showPlaylistsMedium: false,
      filterDefaultsPage: null,
      viewModeScope: null,
    });
  });
});
