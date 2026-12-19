import type { DTOAccount, DTOPerson, DTOPlaylist, QueryParamsMedium } from '@podverse/helpers';

import {
  createMobileApiRequestService,
  requestWithMobileAuthRefresh,
  requestWithoutMobileAuth,
} from '../../auth';
import type { MobileAuthRequestContext } from '../../data/repositories';
import { listResponseHasMore } from '../../lib/pagination/pagedList';
import { rememberChannelsBoostActionFromUnknown } from '../../lib/rememberChannelBoostAction';
import type { HomeFeedRowData } from '../home/homeFeedData';
import {
  mapItemsToHomeFeedRows,
  mapItemsToUpcomingLiveRows,
  normalizeChannelRows,
  normalizeClipRows,
} from '../home/homeFeedData';
import { browsePlaylistListParams } from './browsePlaylistQuery';
import type { BrowseMediaType, BrowseRangeOption, BrowseSortOption } from './browseTypes';
import { browseSortToApiRange, isBrowseCategoryMediaType } from './browseTypes';

type BrowseFeedAuthDeps = MobileAuthRequestContext;

export type BrowseFeedOptions = {
  category: string | null;
  page: number;
  q?: string;
  range: BrowseRangeOption;
  sort: BrowseSortOption;
  /** Applied playlist tag. Other media types pass null and the request ignores it. */
  tag: string | null;
};

export type BrowseFeedResult =
  | { kind: 'media'; rows: HomeFeedRowData[] }
  | { kind: 'people'; people: DTOPerson[] }
  | { kind: 'playlists'; playlists: DTOPlaylist[] }
  | { kind: 'users'; accounts: DTOAccount[] };

export type BrowseFeedPage = { feed: BrowseFeedResult; hasMore: boolean };

export const emptyBrowseFeed = (mediaType: BrowseMediaType): BrowseFeedResult => {
  if (mediaType === 'playlists') {
    return { kind: 'playlists', playlists: [] };
  }
  if (mediaType === 'users') {
    return { kind: 'users', accounts: [] };
  }
  if (mediaType === 'people') {
    return { kind: 'people', people: [] };
  }
  return { kind: 'media', rows: [] };
};

const listType = (category: string | null): 'global' | 'category' => {
  return category !== null ? 'category' : 'global';
};

const directoryTermParam = (q: string | undefined): { q?: string } => {
  if (q === undefined || q.length === 0) {
    return {};
  }
  return { q };
};

/** Match web Podcasts / Episodes / Clips: `av` folds podcast- and video-medium channels together. */
const channelMedium = (mediaType: BrowseMediaType): QueryParamsMedium => {
  if (mediaType === 'artists') {
    return 'publisher-music';
  }
  if (mediaType === 'albums') {
    return 'music';
  }
  return 'av';
};

const browseFeedPage = (
  feed: BrowseFeedResult,
  response: {
    data: readonly unknown[];
    meta: { count: number | null; limit: number; page: number };
  }
): BrowseFeedPage => ({
  feed,
  hasMore: listResponseHasMore(response.meta, response.data.length),
});

const itemMedium = (mediaType: BrowseMediaType): QueryParamsMedium => {
  return mediaType === 'tracks' ? 'music' : 'av';
};

/**
 * Directory lists are online-only. Home reads subscriptions from the device; Browse asks the
 * global (or category) endpoints instead. Each call reads one page in the chosen order: Recent,
 * or Top within the range. Top lists only rows counted above zero in that range, so a range with
 * no listens is an empty page and a short page ends the list. `hasMore` comes from the raw
 * response, before mapping, because livestream mapping drops stale rows from a full page.
 *
 * Playlists and users stay as their DTOs so the catalog rows can show item count, description,
 * creator, and bio. Those types have no artwork. Playlists include the applied tag when one is set.
 * A non-empty directory term is `q`. Podcasts, episodes, and clips leave it off when a category
 * is set.
 *
 * Podcasts, albums, artists, episodes, tracks, and people hide what the signed-in viewer
 * excluded, so they wait for a fresh access token. Playlists, users, clips, and livestreams are
 * the same for every viewer and go out with no bearer.
 */
export const fetchBrowseFeedRows = async (
  mediaType: BrowseMediaType,
  authDeps: BrowseFeedAuthDeps,
  options: BrowseFeedOptions
): Promise<BrowseFeedPage> => {
  const apiRequestService = createMobileApiRequestService(authDeps.accessToken);
  if (apiRequestService === null) {
    return { feed: emptyBrowseFeed(mediaType), hasMore: false };
  }

  const category =
    isBrowseCategoryMediaType(mediaType) && options.category !== null ? options.category : null;
  const type = listType(category);
  const sort = options.sort;
  const range = browseSortToApiRange(sort, options.range);
  const categoryAwareTerm =
    category !== null && category.length > 0 ? {} : directoryTermParam(options.q);

  if (mediaType === 'playlists') {
    const response = await requestWithoutMobileAuth(async (api) =>
      api.reqPlaylistGetMany(
        browsePlaylistListParams({
          page: options.page,
          q: options.q ?? null,
          range: options.range,
          sort,
          tag: options.tag,
        })
      )
    );
    return browseFeedPage({ kind: 'playlists', playlists: response.data }, response);
  }

  if (mediaType === 'users') {
    const response = await requestWithoutMobileAuth(async (api) =>
      api.reqAccountGetMany({
        page: options.page,
        range,
        sort,
        type: 'global',
        ...directoryTermParam(options.q),
      })
    );
    return browseFeedPage({ kind: 'users', accounts: response.data }, response);
  }

  if (mediaType === 'people') {
    const response = await requestWithMobileAuthRefresh(authDeps, async (api) =>
      api.reqPersonList({
        limit: 20,
        page: options.page,
        range: range ?? undefined,
        sort: sort === 'top' ? 'top' : 'recent',
        ...directoryTermParam(options.q),
      })
    );
    return browseFeedPage({ kind: 'people', people: response.data }, response);
  }

  if (mediaType === 'clips') {
    const response = await requestWithoutMobileAuth(async (api) =>
      api.reqClipGetManyPublic({
        category,
        medium: 'av',
        page: options.page,
        range,
        sort,
        type,
        ...categoryAwareTerm,
      })
    );
    return browseFeedPage({ kind: 'media', rows: normalizeClipRows(response.data) }, response);
  }

  if (mediaType === 'livestreams') {
    const response = await requestWithoutMobileAuth(async (api) =>
      api.reqLiveItemGetManyUpcoming({
        medium: 'all',
        page: options.page,
        type: 'global',
        ...directoryTermParam(options.q),
      })
    );
    return browseFeedPage(
      { kind: 'media', rows: mapItemsToUpcomingLiveRows(response.data) },
      response
    );
  }

  if (mediaType === 'episodes' || mediaType === 'tracks') {
    const response = await requestWithMobileAuthRefresh(authDeps, async (api) =>
      api.reqItemGetMany({
        category,
        medium: itemMedium(mediaType),
        page: options.page,
        range,
        sort,
        type,
        ...categoryAwareTerm,
      })
    );
    if (mediaType === 'episodes') {
      return browseFeedPage(
        { kind: 'media', rows: mapItemsToHomeFeedRows(response.data) },
        response
      );
    }
    return browseFeedPage(
      { kind: 'media', rows: mapItemsToHomeFeedRows(response.data, { compact: true }) },
      response
    );
  }

  const response = await requestWithMobileAuthRefresh(authDeps, async (api) =>
    api.reqChannelGetMany({
      category,
      medium: channelMedium(mediaType),
      page: options.page,
      range,
      sort,
      type,
      ...categoryAwareTerm,
    })
  );
  rememberChannelsBoostActionFromUnknown(response.data);
  return browseFeedPage(
    {
      kind: 'media',
      rows: normalizeChannelRows(response.data, {
        includeAuthor: mediaType === 'podcasts' || mediaType === 'albums',
      }),
    },
    response
  );
};

/**
 * Tag names that match `query` on public playlists.
 * The caller skips an empty query. A failed request throws.
 */
export const searchBrowsePlaylistTags = async (query: string): Promise<string[]> => {
  const response = await requestWithoutMobileAuth(async (api) => api.reqPlaylistTagSearch(query));
  return response.data;
};
