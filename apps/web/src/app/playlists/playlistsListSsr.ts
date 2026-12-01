import { z } from 'zod';

import type { DTOPlaylist, QueryParamsQueueMedium } from '@podverse/helpers';
import { getTotalPages, QUERY_PARAMS_QUEUE_MEDIUMS } from '@podverse/helpers';
import type { ApiListResponse, QueryParamsPlaylists } from '@podverse/helpers-requests';
import {
  QUERY_PARAMS_PLAYLISTS_TYPE_VALUES,
  QUERY_PARAMS_STATS_RANGE_VALUES,
  QUERY_PARAMS_SUBSCRIBED_FULL_SORT,
} from '@podverse/helpers-requests';

import { getCatalogConfig } from '../../lib/catalog/catalogPolicy';
import { configuredSort } from '../../lib/listScreenDefaults';
import { safeSsrListRequest } from '../../utils/filters/ssrFilterGuards';
import type { PlaylistsFilterDefaults } from '../../utils/localSettings/localSettings';
import { getFilterDefaultsForPage } from '../../utils/localSettings/localSettings';
import type { MediaListSearchParams, MediaListSsr } from '../_media-lists/mediaListSsr';
import { firstMediaListSearchParam } from '../_media-lists/mediaListSsr';
import type { PlaylistsListProps } from './PlaylistsPageClient';
import {
  DEFAULT_PLAYLISTS_PAGE_MEDIUM,
  getPlaylistsPageFilterParams,
} from './PlaylistsPageDropdownConfig';
import { playlistQueryTag, resolvePlaylistsPageFilters } from './resolvePlaylistsPageFilters';

export const searchParamsSchema = z.object({
  page: z
    .string()
    .transform((v) => parseInt(v, 10))
    .optional()
    .default(1),
  type: z.enum(QUERY_PARAMS_PLAYLISTS_TYPE_VALUES).optional().nullable().default(null),
  sort: z.enum(QUERY_PARAMS_SUBSCRIBED_FULL_SORT).optional().nullable().default(null),
  range: z.enum(QUERY_PARAMS_STATS_RANGE_VALUES).optional().nullable().default(null),
  medium: z.enum(QUERY_PARAMS_QUEUE_MEDIUMS).optional().nullable().default(null),
  tag: z.string().optional(),
});

export type PlaylistsPageSearchParams = z.infer<typeof searchParamsSchema>;

type FetchPlaylists = (params: QueryParamsPlaylists) => Promise<ApiListResponse<DTOPlaylist>>;

type LoadPlaylistsListParams = {
  page: number;
  type: QueryParamsPlaylists['type'];
  sort: QueryParamsPlaylists['sort'];
  range: QueryParamsPlaylists['range'];
  medium: QueryParamsQueueMedium;
  tag: string | null;
};

export type LoadedPlaylistList = {
  playlists: DTOPlaylist[];
  totalPages: number;
  page: number;
  medium: QueryParamsQueueMedium;
  musicFilterVisible: boolean;
  /** Visitor medium kept in the cookie when an empty Music list opened All. */
  rememberedMedium?: QueryParamsQueueMedium;
};

/**
 * One playlist page for the visitor's type, sort, range, medium, and tag.
 * With Music off, an empty Music page loads All at page 1 and keeps the remembered medium.
 * All and Podcasts also check page 1 of Music so the filter can include Music when that page has a row.
 * That Music check does not send a tag.
 */
export async function loadPlaylistsList(
  fetchPlaylists: FetchPlaylists,
  params: LoadPlaylistsListParams
): Promise<LoadedPlaylistList> {
  const musicEnabled = getCatalogConfig().musicEnabled;
  const requestPage = (medium: QueryParamsQueueMedium, page: number, includeTag: boolean) => {
    const tag = includeTag ? playlistQueryTag(params.type, params.tag) : undefined;
    return safeSsrListRequest<DTOPlaylist>(
      () =>
        fetchPlaylists({
          page,
          type: params.type,
          sort: params.sort,
          range: params.range,
          medium,
          ...(tag === undefined ? {} : { tag }),
        }),
      page
    );
  };

  if (musicEnabled) {
    const response = await requestPage(params.medium, params.page, true);
    return toLoadedPlaylistList(response, params.page, params.medium, true);
  }

  if (params.medium === 'music') {
    const response = await requestPage('music', params.page, true);
    if (response.data.length > 0) {
      return toLoadedPlaylistList(response, params.page, 'music', true);
    }
    const allResponse = await requestPage('all', 1, true);
    return toLoadedPlaylistList(allResponse, 1, 'all', false, 'music');
  }

  const [response, musicProbe] = await Promise.all([
    requestPage(params.medium, params.page, true),
    requestPage('music', 1, false),
  ]);
  return toLoadedPlaylistList(response, params.page, params.medium, musicProbe.data.length > 0);
}

/**
 * Public playlists for the Browse chip. Type stays public.
 * Sort, range, medium, and tag are remembered on this list.
 */
export async function loadPlaylistsBrowseProps(
  searchParams: MediaListSearchParams,
  ssr: MediaListSsr
): Promise<PlaylistsListProps> {
  const cookieDefaults = getFilterDefaultsForPage(ssr.localSettings, 'browse-playlists');
  const { page, sort, range, medium, tag } = resolveBrowseParams(searchParams, cookieDefaults);
  const { currentPage, currentSort, currentRange, currentMedium } = getPlaylistsPageFilterParams(
    {
      page,
      type: 'public',
      sort,
      range,
      medium,
    },
    ssr.canLoadPrivateSsrData
  );
  const loaded = await loadPlaylistsList(
    (request) => ssr.ssrApiRequestService.reqPlaylistGetMany(request),
    {
      page: currentPage,
      type: 'public',
      sort: currentSort,
      range: currentRange,
      medium: currentMedium,
      tag,
    }
  );

  return {
    listScope: 'browse',
    initialQueryParams: {
      page: loaded.page,
      type: 'public',
      sort: currentSort,
      range: currentRange,
      medium: loaded.medium,
      tag,
    },
    musicFilterVisible: loaded.musicFilterVisible,
    rememberedMedium: loaded.rememberedMedium,
    ssrPlaylists: loaded.playlists,
    ssrTotalPages: loaded.totalPages,
  };
}

/** Followed playlists for the Subscribed chip. Type stays private_followed. */
export async function loadPlaylistsSubscribedProps(
  searchParams: MediaListSearchParams,
  ssr: MediaListSsr
): Promise<PlaylistsListProps> {
  const cookieDefaults = getFilterDefaultsForPage(ssr.localSettings, 'subscribed-playlists');
  const parsed = searchParamsSchema.safeParse({
    page: firstMediaListSearchParam(searchParams, 'page'),
    sort: firstMediaListSearchParam(searchParams, 'sort'),
    range: firstMediaListSearchParam(searchParams, 'range'),
    medium: firstMediaListSearchParam(searchParams, 'medium'),
  });
  const sort = (parsed.success ? parsed.data.sort : null) ?? cookieDefaults?.sort ?? 'a_z';
  const range =
    (parsed.success ? parsed.data.range : null) ??
    cookieDefaults?.range ??
    (sort === 'top' ? 'week' : null);
  const medium =
    (parsed.success ? parsed.data.medium : null) ??
    cookieDefaults?.medium ??
    DEFAULT_PLAYLISTS_PAGE_MEDIUM;
  const page = parsed.success ? parsed.data.page : 1;
  const { currentPage, currentSort, currentRange, currentMedium } = getPlaylistsPageFilterParams(
    {
      page,
      type: 'private_followed',
      sort,
      range,
      medium,
    },
    ssr.canLoadPrivateSsrData
  );
  const initialQueryParams = {
    page: currentPage,
    type: 'private_followed' as const,
    sort: currentSort,
    range: currentRange,
    medium: currentMedium,
    tag: null,
  };
  if (!ssr.canLoadPrivateSsrData) {
    return {
      listScope: 'subscribed',
      initialQueryParams,
      musicFilterVisible: false,
      ssrPlaylists: [],
      ssrTotalPages: 0,
    };
  }
  const loaded = await loadPlaylistsList(
    (request) => ssr.ssrApiRequestService.reqPlaylistGetMany(request),
    {
      page: currentPage,
      type: 'private_followed',
      sort: currentSort,
      range: currentRange,
      medium: currentMedium,
      tag: null,
    }
  );
  return {
    listScope: 'subscribed',
    initialQueryParams: {
      ...initialQueryParams,
      page: loaded.page,
      medium: loaded.medium,
    },
    musicFilterVisible: loaded.musicFilterVisible,
    rememberedMedium: loaded.rememberedMedium,
    ssrPlaylists: loaded.playlists,
    ssrTotalPages: loaded.totalPages,
  };
}

function toLoadedPlaylistList(
  response: ApiListResponse<DTOPlaylist>,
  page: number,
  medium: QueryParamsQueueMedium,
  musicFilterVisible: boolean,
  rememberedMedium?: QueryParamsQueueMedium
): LoadedPlaylistList {
  return {
    playlists: response.data,
    totalPages: getTotalPages(response.meta.count, response.meta.limit, response.data.length, page),
    page,
    medium,
    musicFilterVisible,
    rememberedMedium,
  };
}

function resolveBrowseParams(
  searchParams: MediaListSearchParams,
  cookieDefaults: PlaylistsFilterDefaults | undefined
) {
  const parsed = searchParamsSchema.safeParse({
    page: firstMediaListSearchParam(searchParams, 'page'),
    sort: firstMediaListSearchParam(searchParams, 'sort'),
    range: firstMediaListSearchParam(searchParams, 'range'),
    medium: firstMediaListSearchParam(searchParams, 'medium'),
    tag: firstMediaListSearchParam(searchParams, 'tag'),
  });

  const sort =
    (parsed.success ? parsed.data.sort : null) ??
    cookieDefaults?.sort ??
    configuredSort('browse', QUERY_PARAMS_SUBSCRIBED_FULL_SORT, 'recent');
  const range =
    (parsed.success ? parsed.data.range : null) ??
    cookieDefaults?.range ??
    (sort === 'top' ? 'week' : null);
  const page = parsed.success ? parsed.data.page : 1;
  const medium =
    (parsed.success ? parsed.data.medium : null) ??
    cookieDefaults?.medium ??
    DEFAULT_PLAYLISTS_PAGE_MEDIUM;
  // Browse does not read the /playlists opening.
  // The tag comes from the URL, then this list's cookie.
  const tag = resolvePlaylistsPageFilters({
    isAuthenticated: false,
    useEnvTag: false,
    url: {
      page,
      type: 'public',
      sort: null,
      range: null,
      medium: null,
      tag: parsed.success ? parsed.data.tag : undefined,
    },
    cookie: cookieDefaults,
    opening: {
      sort: 'recent',
      range: null,
      type: 'public',
      medium: null,
      tag: null,
    },
  }).tag;

  return {
    page,
    sort,
    range,
    medium,
    tag,
  };
}
