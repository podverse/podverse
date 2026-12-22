import type {
  QueryParamsStatsRange,
  QueryParamsSubscribedFullSort,
} from '@podverse/helpers-requests';
import { getValidQueryParam, QUERY_PARAMS_STATS_RANGE_VALUES } from '@podverse/helpers-requests';

import type { MediaListScope } from './mediaListChips';

/** Catalog key for each popularity range. Day, week, and month live under `misc`. */
export const STATS_RANGE_LABEL_KEYS = {
  day: 'misc.day',
  week: 'misc.week',
  month: 'misc.month',
  'all-time': 'filters.range.all_time',
} as const satisfies Record<QueryParamsStatsRange, string>;

export function getRangeDropdownItems(t: (key: string) => string) {
  return QUERY_PARAMS_STATS_RANGE_VALUES.map((value) => ({
    label: t(STATS_RANGE_LABEL_KEYS[value]),
    param: 'range',
    value,
  }));
}

/** Range a global or category list uses when it is sorted by Top and no range is set. */
export const DEFAULT_DIRECTORY_TOP_RANGE: QueryParamsStatsRange = 'week';

function directoryRange(
  sort: string | null,
  range: QueryParamsStatsRange | null
): QueryParamsStatsRange | null {
  return sort === 'top' && range === null ? DEFAULT_DIRECTORY_TOP_RANGE : range;
}

type DirectoryListType = 'global' | 'subscribed' | 'category';
type SubscribedOrGlobalType = 'global' | 'subscribed';

type BuildSubscribedListFilterParamsBase<TSort extends string> = {
  defaultGlobalSort: TSort;
  defaultSubscribedSort: TSort;
  globalSortValues: readonly TSort[];
  isValidAuthSession: boolean;
  page: number;
  range: QueryParamsStatsRange | null;
  /** Account list, directory list, or the session default when omitted. */
  scope?: MediaListScope;
  sort: TSort | null;
  subscribedSortValues: readonly TSort[];
  type: DirectoryListType | null;
};

export type BuildSubscribedListFilterParamsWithCategory<
  TSort extends string,
  TCategory,
> = BuildSubscribedListFilterParamsBase<TSort> & {
  category: TCategory | null;
  supportsCategory: true;
};

export type BuildSubscribedListFilterParamsWithoutCategory<TSort extends string> =
  BuildSubscribedListFilterParamsBase<TSort> & {
    supportsCategory: false;
  };

export function buildSubscribedListFilterParams<TSort extends string, TCategory>(
  args: BuildSubscribedListFilterParamsWithCategory<TSort, TCategory>
): {
  currentCategory: TCategory | null;
  currentPage: number;
  currentRange: QueryParamsStatsRange | null;
  currentSort: TSort;
  currentType: DirectoryListType;
};
export function buildSubscribedListFilterParams<TSort extends string>(
  args: BuildSubscribedListFilterParamsWithoutCategory<TSort>
): {
  currentPage: number;
  currentRange: QueryParamsStatsRange | null;
  currentSort: TSort;
  currentType: SubscribedOrGlobalType;
};
export function buildSubscribedListFilterParams<TSort extends string, TCategory>(
  args:
    | BuildSubscribedListFilterParamsWithCategory<TSort, TCategory>
    | BuildSubscribedListFilterParamsWithoutCategory<TSort>
):
  | {
      currentCategory: TCategory | null;
      currentPage: number;
      currentRange: QueryParamsStatsRange | null;
      currentSort: TSort;
      currentType: DirectoryListType;
    }
  | {
      currentPage: number;
      currentRange: QueryParamsStatsRange | null;
      currentSort: TSort;
      currentType: SubscribedOrGlobalType;
    } {
  const {
    defaultGlobalSort,
    defaultSubscribedSort,
    globalSortValues,
    isValidAuthSession,
    page,
    range,
    scope,
    sort,
    subscribedSortValues,
    type: requestedType,
  } = args;

  if (scope === 'subscribed') {
    const currentType = 'subscribed';
    const currentSort = getValidQueryParam(subscribedSortValues, sort, defaultSubscribedSort);
    if (args.supportsCategory) {
      return {
        currentCategory: null,
        currentPage: page,
        currentRange: range,
        currentSort,
        currentType,
      };
    }
    return { currentPage: page, currentRange: range, currentSort, currentType };
  }

  let type = requestedType;
  let currentSort = sort;
  let currentRange = range;
  if (scope === 'browse' && type === 'subscribed') {
    type = 'global';
    currentSort = defaultGlobalSort;
    currentRange = null;
  }

  let currentType: DirectoryListType;
  let currentPage = page;

  if (args.supportsCategory) {
    const { category } = args;
    if (category) {
      currentType = 'category';
      currentSort = getValidQueryParam(globalSortValues, currentSort, defaultGlobalSort);
      currentRange = directoryRange(currentSort, currentRange);
      return {
        currentCategory: category,
        currentPage,
        currentRange,
        currentSort,
        currentType,
      };
    }
  }

  if (type === 'global') {
    currentType = type;
    currentSort = getValidQueryParam(globalSortValues, currentSort, defaultGlobalSort);
    currentRange = directoryRange(currentSort, currentRange);
    if (args.supportsCategory) {
      const { category: cat } = args;
      return {
        currentCategory: cat,
        currentPage,
        currentRange,
        currentSort,
        currentType,
      };
    }
    return { currentPage, currentRange, currentSort, currentType };
  }

  if (type === 'subscribed') {
    currentType = type;
    currentSort = getValidQueryParam(subscribedSortValues, currentSort, defaultSubscribedSort);
    if (args.supportsCategory) {
      const { category: cat } = args;
      return {
        currentCategory: cat,
        currentPage,
        currentRange,
        currentSort,
        currentType,
      };
    }
    return { currentPage, currentRange, currentSort, currentType };
  }

  if (isValidAuthSession) {
    currentType = 'subscribed';
    currentSort = getValidQueryParam(subscribedSortValues, currentSort, defaultSubscribedSort);
    currentRange = null;
    currentPage = 1;
    if (args.supportsCategory) {
      return {
        currentCategory: null,
        currentPage,
        currentRange,
        currentSort,
        currentType,
      };
    }
    return { currentPage, currentRange, currentSort, currentType };
  }

  currentType = 'global';
  currentSort = getValidQueryParam(globalSortValues, currentSort, defaultGlobalSort);
  currentRange = directoryRange(currentSort, null);
  currentPage = 1;
  if (args.supportsCategory) {
    return {
      currentCategory: null,
      currentPage,
      currentRange,
      currentSort,
      currentType,
    };
  }
  return { currentPage, currentRange, currentSort, currentType };
}

export function sortOptionsWithAzWhenSubscribed(
  type: string,
  tFilters: (key: string) => string
): { label: string; value: QueryParamsSubscribedFullSort }[] {
  const recentAndTop: { label: string; value: QueryParamsSubscribedFullSort }[] = [
    { label: tFilters('sort.recent'), value: 'recent' },
    { label: tFilters('sort.top'), value: 'top' },
  ];
  return type === 'subscribed'
    ? [{ label: tFilters('sort.a_z'), value: 'a_z' }, ...recentAndTop]
    : recentAndTop;
}
