import type {
  QueryParamsStatsRange,
  QueryParamsSubscribedFullSort,
  QueryParamsSubscribedType,
} from '@podverse/helpers-requests';
import {
  QUERY_PARAMS_GLOBAL_SORT_VALUES,
  QUERY_PARAMS_SUBSCRIBED_FULL_SORT,
} from '@podverse/helpers-requests';

import { configuredSort } from '../../lib/listScreenDefaults';
import {
  buildSubscribedListFilterParams,
  sortOptionsWithAzWhenSubscribed,
} from '../../utils/dropdownMenuItems';

export function getProfilesPageSortOptions({
  type,
  tFilters,
}: {
  type: QueryParamsSubscribedType;
  tFilters: (key: string) => string;
}): { label: string; value: QueryParamsSubscribedFullSort }[] {
  return sortOptionsWithAzWhenSubscribed(type, tFilters);
}

type ProfilesPageDropdownConfigParams = {
  type: QueryParamsSubscribedType | null;
  sort: QueryParamsSubscribedFullSort | null;
  range: QueryParamsStatsRange | null;
  page: number;
};

export type ProfilesPageDropdownConfigCurrentParams = {
  currentType: QueryParamsSubscribedType;
  currentSort: QueryParamsSubscribedFullSort;
  currentRange: QueryParamsStatsRange | null;
  currentPage: number;
};

export function getProfilesPageFilterParams(
  params: ProfilesPageDropdownConfigParams,
  isValidAuthSession: boolean,
  listScope: 'page' | 'browse' | 'subscribed'
): ProfilesPageDropdownConfigCurrentParams {
  return buildSubscribedListFilterParams({
    ...params,
    defaultGlobalSort:
      listScope === 'browse'
        ? configuredSort('browse', QUERY_PARAMS_GLOBAL_SORT_VALUES, 'recent')
        : 'recent',
    defaultSubscribedSort: 'a_z',
    globalSortValues: QUERY_PARAMS_GLOBAL_SORT_VALUES,
    isValidAuthSession,
    subscribedSortValues: QUERY_PARAMS_SUBSCRIBED_FULL_SORT,
    supportsCategory: false,
  });
}
