import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { BrowseMediaType } from './browseTypes';

const { directoryApi } = vi.hoisted(() => {
  const resolveList = () =>
    Promise.resolve({
      data: [],
      meta: { count: 0, limit: 20, page: 1 },
    });
  return {
    directoryApi: {
      reqAccountGetMany: vi.fn((_params?: object) => resolveList()),
      reqChannelGetMany: vi.fn((_params?: object) => resolveList()),
      reqClipGetManyPublic: vi.fn((_params?: object) => resolveList()),
      reqItemGetMany: vi.fn((_params?: object) => resolveList()),
      reqLiveItemGetManyUpcoming: vi.fn((_params?: object) => resolveList()),
      reqPersonList: vi.fn((_params?: object) => resolveList()),
      reqPlaylistGetMany: vi.fn((_params?: object) => resolveList()),
      reqPlaylistTagSearch: vi.fn((_query: string) => resolveList()),
    },
  };
});

vi.mock('../home/homeFeedData', () => ({
  mapItemsToHomeFeedRows: () => [],
  mapItemsToUpcomingLiveRows: () => [],
  normalizeChannelRows: () => [],
  normalizeClipRows: () => [],
}));

vi.mock('../../auth', () => ({
  createMobileApiRequestService: () => directoryApi,
  requestWithMobileAuthRefresh: (
    _deps: unknown,
    run: (api: typeof directoryApi) => Promise<unknown>
  ) => run(directoryApi),
}));

import { fetchBrowseFeedRows, searchBrowsePlaylistTags } from './browseFeedData';

const authDeps = {
  accessToken: null,
  refreshToken: null,
  clearSession: async (): Promise<void> => undefined,
  setTokens: async (): Promise<void> => undefined,
};

const dailyOptions = {
  category: null,
  page: 1,
  q: 'Daily',
  range: 'week',
  sort: 'recent',
  tag: null,
} as const;

const directoryCases = [
  {
    mediaType: 'podcasts',
    method: 'reqChannelGetMany',
    params: { medium: 'av', q: 'Daily', type: 'global' },
  },
  {
    mediaType: 'artists',
    method: 'reqChannelGetMany',
    params: { medium: 'publisher-music', q: 'Daily', type: 'global' },
  },
  {
    mediaType: 'albums',
    method: 'reqChannelGetMany',
    params: { medium: 'music', q: 'Daily', type: 'global' },
  },
  {
    mediaType: 'episodes',
    method: 'reqItemGetMany',
    params: { medium: 'av', q: 'Daily', type: 'global' },
  },
  {
    mediaType: 'tracks',
    method: 'reqItemGetMany',
    params: { medium: 'music', q: 'Daily', type: 'global' },
  },
  {
    mediaType: 'clips',
    method: 'reqClipGetManyPublic',
    params: { medium: 'av', q: 'Daily', type: 'global' },
  },
  {
    mediaType: 'livestreams',
    method: 'reqLiveItemGetManyUpcoming',
    params: { medium: 'all', q: 'Daily', type: 'global' },
  },
  {
    mediaType: 'playlists',
    method: 'reqPlaylistGetMany',
    params: { medium: 'all', q: 'Daily', type: 'public' },
  },
  {
    mediaType: 'users',
    method: 'reqAccountGetMany',
    params: { q: 'Daily', type: 'global' },
    without: ['medium'],
  },
  {
    mediaType: 'people',
    method: 'reqPersonList',
    params: { limit: 20, q: 'Daily' },
  },
] as const satisfies ReadonlyArray<{
  mediaType: BrowseMediaType;
  method: keyof typeof directoryApi;
  params: object;
  without?: readonly string[];
}>;

describe('fetchBrowseFeedRows directory term', () => {
  beforeEach(() => {
    for (const method of Object.values(directoryApi)) {
      method.mockClear();
    }
  });

  it.each(directoryCases)(
    '$mediaType sends the directory term on $method',
    async ({ mediaType, method, params, ...rest }) => {
      await fetchBrowseFeedRows(mediaType, authDeps, dailyOptions);
      expect(directoryApi[method]).toHaveBeenCalledTimes(1);
      const argument = directoryApi[method].mock.calls[0]?.[0];
      expect(argument).toEqual(expect.objectContaining(params));
      const without = 'without' in rest ? rest.without : [];
      for (const key of without) {
        expect(argument).not.toHaveProperty(key);
      }
    }
  );

  it('omits q when the podcasts term is absent', async () => {
    await fetchBrowseFeedRows('podcasts', authDeps, {
      category: null,
      page: 1,
      range: 'week',
      sort: 'recent',
      tag: null,
    });
    expect(directoryApi.reqChannelGetMany).toHaveBeenCalledTimes(1);
    expect(directoryApi.reqChannelGetMany.mock.calls[0]?.[0]).not.toHaveProperty('q');
  });

  it('omits q when the podcasts term is blank', async () => {
    await fetchBrowseFeedRows('podcasts', authDeps, { ...dailyOptions, q: '' });
    expect(directoryApi.reqChannelGetMany).toHaveBeenCalledTimes(1);
    expect(directoryApi.reqChannelGetMany.mock.calls[0]?.[0]).not.toHaveProperty('q');
  });

  it('omits q on a podcasts category list', async () => {
    await fetchBrowseFeedRows('podcasts', authDeps, { ...dailyOptions, category: 'arts' });
    expect(directoryApi.reqChannelGetMany).toHaveBeenCalledTimes(1);
    const argument = directoryApi.reqChannelGetMany.mock.calls[0]?.[0];
    expect(argument).toEqual(
      expect.objectContaining({
        category: 'arts',
        medium: 'av',
        type: 'category',
      })
    );
    expect(argument).not.toHaveProperty('q');
  });

  it('sends a folded playlist tag beside the directory term', async () => {
    await fetchBrowseFeedRows('playlists', authDeps, { ...dailyOptions, tag: '  News ' });
    expect(directoryApi.reqPlaylistGetMany).toHaveBeenCalledTimes(1);
    expect(directoryApi.reqPlaylistGetMany.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({ q: 'Daily', tag: 'news' })
    );
  });

  it('searches playlist tags without loading the playlist directory', async () => {
    await searchBrowsePlaylistTags(authDeps, 'news');
    expect(directoryApi.reqPlaylistTagSearch).toHaveBeenCalledWith('news');
    expect(directoryApi.reqPlaylistGetMany).not.toHaveBeenCalled();
  });
});
