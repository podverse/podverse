import type { DTOItem, QueryParamsMedium } from '@podverse/helpers';
import { getTotalPages } from '@podverse/helpers';
import type { ApiListResponse } from '@podverse/helpers-requests';

import { safeSsrListRequest } from '../../../utils/filters/ssrFilterGuards';
import { getFilterDefaultsForPage } from '../../../utils/localSettings/localSettings';
import type { MediaListScope } from '../../../utils/mediaListChips';
import { parseAvCategoryListSearchParams } from '../avCategoryListSearchParams';
import type { MediaListSearchParams, MediaListSsr } from '../mediaListSsr';
import type { EpisodesListProps } from './EpisodesPageClient';

export async function loadEpisodesListProps(
  scope: MediaListScope,
  searchParams: MediaListSearchParams,
  ssr: MediaListSsr
): Promise<EpisodesListProps> {
  const cookieDefaults = getFilterDefaultsForPage(
    ssr.localSettings,
    scope === 'subscribed' ? 'subscribed-episodes' : 'episodes'
  );
  const { currentType, currentSort, currentRange, currentCategory, currentPage } =
    parseAvCategoryListSearchParams(scope, searchParams, ssr.canLoadPrivateSsrData, cookieDefaults);

  const medium: QueryParamsMedium = 'av';
  let ssrItems: DTOItem[] = [];
  let ssrTotalPages = 1;

  // A signed-out subscribed list is account data, so the page shows the sign-in message
  // without asking the server.
  if (scope === 'browse' || ssr.canLoadPrivateSsrData) {
    const response: ApiListResponse<DTOItem> = await safeSsrListRequest(
      () =>
        ssr.ssrApiRequestService.reqItemGetMany({
          page: currentPage,
          medium,
          type: currentType,
          sort: currentSort,
          range: currentRange,
          category: currentCategory,
        }),
      currentPage
    );
    ssrItems = response.data;
    ssrTotalPages = getTotalPages(
      response.meta.count,
      response.meta.limit,
      response.data.length,
      currentPage
    );
  }

  return {
    scope,
    initialQueryParams: {
      page: currentPage,
      type: currentType,
      sort: currentSort,
      range: currentRange,
      category: currentCategory,
      medium,
    },
    ssrItems,
    ssrTotalPages,
  };
}
