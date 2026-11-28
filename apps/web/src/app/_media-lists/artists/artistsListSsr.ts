import type { DTOChannel, QueryParamsMedium } from '@podverse/helpers';
import { getTotalPages } from '@podverse/helpers';
import type { ApiListResponse } from '@podverse/helpers-requests';

import { safeSsrListRequest } from '../../../utils/filters/ssrFilterGuards';
import { getFilterDefaultsForPage } from '../../../utils/localSettings/localSettings';
import type { MediaListScope } from '../../../utils/mediaListChips';
import type { MediaListSearchParams, MediaListSsr } from '../mediaListSsr';
import { parseMusicChannelListSearchParams } from '../musicChannelListSearchParams';
import type { ArtistsListProps } from './ArtistsPageClient';
import { getArtistsPageFilterParams } from './ArtistsPageDropdownConfig';

export async function loadArtistsListProps(
  scope: MediaListScope,
  searchParams: MediaListSearchParams,
  ssr: MediaListSsr
): Promise<ArtistsListProps> {
  const cookieDefaults = getFilterDefaultsForPage(
    ssr.localSettings,
    scope === 'subscribed' ? 'subscribed-artists' : 'artists'
  );
  const { currentType, currentSort, currentRange, currentPage } = parseMusicChannelListSearchParams(
    scope,
    searchParams,
    ssr.canLoadPrivateSsrData,
    cookieDefaults,
    getArtistsPageFilterParams
  );

  const medium: QueryParamsMedium = 'publisher-music';
  let ssrChannels: DTOChannel[] = [];
  let ssrTotalPages = 1;

  if (scope === 'browse' || ssr.canLoadPrivateSsrData) {
    const response: ApiListResponse<DTOChannel> = await safeSsrListRequest(
      () =>
        ssr.ssrApiRequestService.reqChannelGetMany({
          page: currentPage,
          medium,
          type: currentType,
          sort: currentSort,
          range: currentRange,
          category: null,
        }),
      currentPage
    );
    ssrChannels = response.data;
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
      medium,
    },
    ssrChannels,
    ssrTotalPages,
  };
}
