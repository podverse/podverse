import { z } from 'zod';

import type { CategoryMappingKeys } from '@podverse/helpers';
import { CATEGORY_MAPPING_KEYS } from '@podverse/helpers';
import type {
  QueryParamsStatsRange,
  QueryParamsSubscribedPartialSort,
  QueryParamsSubscribedType,
} from '@podverse/helpers-requests';
import {
  QUERY_PARAMS_STATS_RANGE_VALUES,
  QUERY_PARAMS_SUBSCRIBED_PARTIAL_SORT,
  QUERY_PARAMS_SUBSCRIBED_TYPE,
} from '@podverse/helpers-requests';

import { guardSubscribedSsrFilter } from '../../utils/filters/ssrFilterGuards';
import type { MediaListScope } from '../../utils/mediaListChips';
import type { EpisodesPageDropdownConfigCurrentParams } from './episodes/EpisodesPageDropdownConfig';
import { getEpisodesPageFilterParams } from './episodes/EpisodesPageDropdownConfig';
import type { MediaListSearchParams } from './mediaListSsr';
import { firstMediaListSearchParam } from './mediaListSsr';

const [firstCategoryMappingKey, ...restCategoryMappingKeys] = CATEGORY_MAPPING_KEYS;
if (firstCategoryMappingKey === undefined) {
  throw new Error('CATEGORY_MAPPING_KEYS is empty');
}

const searchParamsSchema = z.object({
  page: z
    .string()
    .transform((v) => parseInt(v, 10))
    .optional()
    .default(1),
  type: z.enum(QUERY_PARAMS_SUBSCRIBED_TYPE).optional().nullable().default(null),
  sort: z.enum(QUERY_PARAMS_SUBSCRIBED_PARTIAL_SORT).optional().nullable().default(null),
  range: z.enum(QUERY_PARAMS_STATS_RANGE_VALUES).optional().nullable().default(null),
  category: z
    .enum([firstCategoryMappingKey, ...restCategoryMappingKeys])
    .optional()
    .nullable()
    .default(null),
});

type SearchParams = z.infer<typeof searchParamsSchema>;

/** Cookie fields shared by the episodes and clips list pages. */
type AvCategoryListCookieDefaults = {
  type: QueryParamsSubscribedType;
  sort: QueryParamsSubscribedPartialSort;
  range: QueryParamsStatsRange | null;
  category: CategoryMappingKeys | null;
};

export function parseAvCategoryListSearchParams(
  scope: MediaListScope,
  searchParams: MediaListSearchParams,
  isAuthenticated: boolean,
  cookieDefaults?: AvCategoryListCookieDefaults
): EpisodesPageDropdownConfigCurrentParams {
  const parsed = searchParamsSchema.safeParse({
    page: firstMediaListSearchParam(searchParams, 'page'),
    type: firstMediaListSearchParam(searchParams, 'type'),
    sort: firstMediaListSearchParam(searchParams, 'sort'),
    range: firstMediaListSearchParam(searchParams, 'range'),
    category: firstMediaListSearchParam(searchParams, 'category'),
  });

  if (scope === 'subscribed') {
    const data = parsed.success ? parsed.data : null;
    return getEpisodesPageFilterParams(
      {
        page: parsed.success ? parsed.data.page : 1,
        type: data?.type ?? cookieDefaults?.type ?? (isAuthenticated ? 'subscribed' : 'global'),
        sort: data?.sort ?? cookieDefaults?.sort ?? null,
        range: data?.range ?? cookieDefaults?.range ?? null,
        category: data?.category ?? cookieDefaults?.category ?? null,
      },
      isAuthenticated,
      'subscribed'
    );
  }

  if (!parsed.success) {
    const guarded = guardSubscribedSsrFilter({
      isAuthenticated,
      type: cookieDefaults?.type ?? (isAuthenticated ? 'subscribed' : 'global'),
      sort: cookieDefaults?.sort ?? null,
      range: cookieDefaults?.range ?? null,
      category: cookieDefaults?.category ?? null,
      page: 1,
      fallback: {
        type: 'global',
        sort: null,
        range: null,
        category: null,
        page: 1,
      },
    });

    return getEpisodesPageFilterParams(
      {
        page: guarded.page,
        type: guarded.type ?? 'global',
        sort: guarded.sort,
        range: guarded.range,
        category: guarded.category,
      },
      isAuthenticated,
      'browse'
    );
  }

  return getEpisodesPageFilterParams(
    guardedEpisodesParams(parsed.data, isAuthenticated, cookieDefaults),
    isAuthenticated,
    'browse'
  );
}

function guardedEpisodesParams(
  data: SearchParams,
  isAuthenticated: boolean,
  cookieDefaults?: AvCategoryListCookieDefaults
) {
  const guarded = guardSubscribedSsrFilter({
    isAuthenticated,
    type: data.type ?? cookieDefaults?.type ?? (isAuthenticated ? 'subscribed' : 'global'),
    sort: data.sort ?? cookieDefaults?.sort ?? null,
    range: data.range ?? cookieDefaults?.range ?? null,
    category: data.category ?? cookieDefaults?.category ?? null,
    page: data.page,
    fallback: {
      type: 'global',
      sort: null,
      range: null,
      category: null,
      page: 1,
    },
  });

  return {
    page: guarded.page,
    type: guarded.type ?? 'global',
    sort: guarded.sort,
    range: guarded.range,
    category: guarded.category,
  };
}
