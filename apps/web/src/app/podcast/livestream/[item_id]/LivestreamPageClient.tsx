import type { DTOChannel, DTOItem, QueryParamsQueueMedium } from '@podverse/helpers';
import { hasDescriptionProse } from '@podverse/helpers';
import type { QueryParamsLiveItem } from '@podverse/helpers-requests';
import { getBoostEligibilityForContent } from '@podverse/v4v-metaboost';

import { CorePodcastHeader } from '../../../../components/Core/Podcast/CorePodcastHeader';
import { MainChipColumn } from '../../../../components/Main/MainChipColumn';
import { MainWrapper } from '../../../../components/Main/MainWrapper';
import { LivestreamHeader } from '../../../../components/Media/Livestream/LivestreamHeader';
import { getConfig } from '../../../../config';
import { LivestreamPageContextProvider } from './LivestreamPageContext';
import { LivestreamPageList } from './LivestreamPageList';
import { LivestreamPageListHeader } from './LivestreamPageListHeader';

interface LivestreamPageClientProps {
  initialQueryParams: QueryParamsLiveItem;
  ssrChannel: DTOChannel;
  ssrItem: DTOItem;
  medium: QueryParamsQueueMedium;
}

export function LivestreamPageClient(props: LivestreamPageClientProps) {
  const { initialQueryParams, ssrItem, ssrChannel, medium } = props;
  const { canShowBoostMessagesTab: ssrCanShowBoosts } = getBoostEligibilityForContent({
    valueForValueEnabled: getConfig().public.valueForValue.enabled,
    channel: ssrChannel,
    item: ssrItem,
  });

  return (
    <LivestreamPageContextProvider initialQueryParams={initialQueryParams}>
      <MainWrapper>
        <CorePodcastHeader channel={ssrChannel} item={ssrItem} />
        <MainChipColumn
          above={<LivestreamHeader channel={ssrChannel} item={ssrItem} medium={medium} />}
          chips={
            <LivestreamPageListHeader
              ssrHasSummary={hasDescriptionProse(ssrItem.item_description)}
              ssrCanShowBoosts={ssrCanShowBoosts}
              ssrHasPeople={(ssrItem.item_persons?.length ?? 0) > 0}
            />
          }
        >
          <LivestreamPageList
            ssrChannel={ssrChannel}
            ssrItem={ssrItem}
            medium={medium}
            ssrCanShowBoosts={ssrCanShowBoosts}
          />
        </MainChipColumn>
      </MainWrapper>
    </LivestreamPageContextProvider>
  );
}
