import type { DTOChannel, DTOItem } from '@podverse/helpers';
import { hasDescriptionProse } from '@podverse/helpers';
import type { QueryParamsItem } from '@podverse/helpers-requests';
import { getBoostEligibilityForContent } from '@podverse/v4v-metaboost';

import { ChannelVisitEngageItemOnMount } from '../../../components/ChannelSeen/ChannelVisitEngageItemOnMount';
import { CorePodcastHeader } from '../../../components/Core/Podcast/CorePodcastHeader';
import { CoreEpisodeHeader } from '../../../components/Core/Podcast/Episodes/CoreEpisodeHeader';
import { MainChipColumn } from '../../../components/Main/MainChipColumn';
import { MainWrapper } from '../../../components/Main/MainWrapper';
import { getConfig } from '../../../config';
import { EpisodePageContextProvider } from './EpisodePageContext';
import { EpisodePageList } from './EpisodePageList';
import { EpisodePageListHeader } from './EpisodePageListHeader';

interface EpisodePageClientProps {
  hasExplicitUrlParams: boolean;
  initialQueryParams: QueryParamsItem;
  ssrChannel: DTOChannel;
  ssrItem: DTOItem;
  ssrHasChapters: boolean;
  ssrHasSoundbites: boolean;
  ssrHasTranscripts: boolean;
}

export function EpisodePageClient(props: EpisodePageClientProps) {
  const {
    hasExplicitUrlParams,
    initialQueryParams,
    ssrItem,
    ssrChannel,
    ssrHasChapters,
    ssrHasSoundbites,
    ssrHasTranscripts,
  } = props;
  const { canShowBoostMessagesTab: ssrCanShowBoosts } = getBoostEligibilityForContent({
    valueForValueEnabled: getConfig().public.valueForValue.enabled,
    channel: ssrChannel,
    item: ssrItem,
  });

  return (
    <EpisodePageContextProvider
      hasExplicitUrlParams={hasExplicitUrlParams}
      initialQueryParams={initialQueryParams}
      ssrItemIdText={ssrItem.id_text}
    >
      <MainWrapper>
        <ChannelVisitEngageItemOnMount itemIdText={ssrItem.id_text} />
        <CorePodcastHeader channel={ssrChannel} item={ssrItem} />
        <MainChipColumn
          above={<CoreEpisodeHeader channel={ssrChannel} item={ssrItem} />}
          chips={
            <EpisodePageListHeader
              ssrHasSummary={hasDescriptionProse(ssrItem.item_description)}
              ssrHasChapters={ssrHasChapters}
              ssrHasPeople={(ssrItem.item_persons?.length ?? 0) > 0}
              ssrHasTranscripts={ssrHasTranscripts}
              ssrHasSoundbites={ssrHasSoundbites}
              ssrCanShowBoosts={ssrCanShowBoosts}
            />
          }
        >
          <EpisodePageList
            ssrChannel={ssrChannel}
            ssrItem={ssrItem}
            ssrCanShowBoosts={ssrCanShowBoosts}
            ssrHasSummary={hasDescriptionProse(ssrItem.item_description)}
            ssrHasChapters={ssrHasChapters}
            ssrHasSoundbites={ssrHasSoundbites}
            ssrHasTranscripts={ssrHasTranscripts}
          />
        </MainChipColumn>
      </MainWrapper>
    </EpisodePageContextProvider>
  );
}
