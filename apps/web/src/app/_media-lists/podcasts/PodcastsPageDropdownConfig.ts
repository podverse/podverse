import type { CategoryMappingKeys, SortPrefScope } from '@podverse/helpers';
import {
  BROWSE_LIST_VIEW_MODE_SCOPE_PODCASTS,
  HOME_LIST_VIEW_MODE_SCOPE_PODCASTS,
} from '@podverse/helpers';
import type {
  QueryParamsStatsRange,
  QueryParamsSubscribedFullSort,
  QueryParamsSubscribedType,
} from '@podverse/helpers-requests';
import {
  QUERY_PARAMS_GLOBAL_SORT_VALUES,
  QUERY_PARAMS_SUBSCRIBED_FULL_SORT,
} from '@podverse/helpers-requests';

import { configuredSort } from '../../../lib/listScreenDefaults';
import {
  buildSubscribedListFilterParams,
  sortOptionsWithAzWhenSubscribed,
} from '../../../utils/dropdownMenuItems';
import type { MediaListScope } from '../../../utils/mediaListChips';

export function podcastsListViewModeScope(scope: MediaListScope): SortPrefScope {
  return scope === 'subscribed'
    ? HOME_LIST_VIEW_MODE_SCOPE_PODCASTS
    : BROWSE_LIST_VIEW_MODE_SCOPE_PODCASTS;
}

export function getPodcastsPageSortOptions({
  type,
  tFilters,
}: {
  type: QueryParamsSubscribedType;
  tFilters: (key: string) => string;
}): { label: string; value: QueryParamsSubscribedFullSort }[] {
  return sortOptionsWithAzWhenSubscribed(type, tFilters);
}

type PodcastsPageDropdownConfigParams = {
  type: QueryParamsSubscribedType | null;
  sort: QueryParamsSubscribedFullSort | null;
  range: QueryParamsStatsRange | null;
  category: CategoryMappingKeys | null;
  page: number;
};

export type PodcastsPageDropdownConfigCurrentParams = {
  currentType: QueryParamsSubscribedType;
  currentSort: QueryParamsSubscribedFullSort;
  currentRange: QueryParamsStatsRange | null;
  currentCategory: CategoryMappingKeys | null;
  currentPage: number;
};

export function getPodcastsPageFilterParams(
  params: PodcastsPageDropdownConfigParams,
  isValidAuthSession: boolean,
  scope: MediaListScope
): PodcastsPageDropdownConfigCurrentParams {
  return buildSubscribedListFilterParams({
    ...params,
    defaultGlobalSort: configuredSort('browse', QUERY_PARAMS_GLOBAL_SORT_VALUES, 'recent'),
    defaultSubscribedSort: configuredSort(
      'home',
      QUERY_PARAMS_SUBSCRIBED_FULL_SORT,
      isValidAuthSession ? 'a_z' : 'recent'
    ),
    globalSortValues: QUERY_PARAMS_GLOBAL_SORT_VALUES,
    isValidAuthSession,
    scope,
    subscribedSortValues: QUERY_PARAMS_SUBSCRIBED_FULL_SORT,
    supportsCategory: true,
  });
}
