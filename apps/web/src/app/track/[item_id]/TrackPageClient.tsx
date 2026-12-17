import type { DTOChannel, DTOItem } from '@podverse/helpers';
import { hasDescriptionProse } from '@podverse/helpers';
import type { QueryParamsItemMusic } from '@podverse/helpers-requests';
import { getBoostEligibilityForContent } from '@podverse/v4v-metaboost';

import { CoreAlbumHeader } from '../../../components/Core/Artist/Album/CoreAlbumHeader';
import { CoreTrackHeader } from '../../../components/Core/Artist/Album/Track/CoreTrackHeader';
import { MainChipColumn } from '../../../components/Main/MainChipColumn';
import { MainWrapper } from '../../../components/Main/MainWrapper';
import { getConfig } from '../../../config';
import { TrackPageContextProvider } from './TrackPageContext';
import { TrackPageList } from './TrackPageList';
import { TrackPageListHeader } from './TrackPageListHeader';

interface TrackPageClientProps {
  initialQueryParams: QueryParamsItemMusic;
  ssrChannel: DTOChannel;
  ssrItem: DTOItem;
  ssrHasTranscripts: boolean;
}

export function TrackPageClient(props: TrackPageClientProps) {
  const { initialQueryParams, ssrItem, ssrChannel, ssrHasTranscripts } = props;
  const { canShowBoostMessagesTab: ssrCanShowBoosts } = getBoostEligibilityForContent({
    valueForValueEnabled: getConfig().public.valueForValue.enabled,
    channel: ssrChannel,
    item: ssrItem,
  });

  return (
    <TrackPageContextProvider initialQueryParams={initialQueryParams}>
      <MainWrapper>
        <CoreAlbumHeader channel={ssrChannel} item={ssrItem} />
        <MainChipColumn
          above={<CoreTrackHeader channel={ssrChannel} item={ssrItem} />}
          chips={
            <TrackPageListHeader
              ssrHasSummary={hasDescriptionProse(ssrItem.item_description)}
              ssrHasPeople={(ssrItem.item_persons?.length ?? 0) > 0}
              ssrHasTranscripts={ssrHasTranscripts}
              ssrCanShowBoosts={ssrCanShowBoosts}
            />
          }
        >
          <TrackPageList
            ssrChannel={ssrChannel}
            ssrItem={ssrItem}
            ssrCanShowBoosts={ssrCanShowBoosts}
            ssrHasSummary={hasDescriptionProse(ssrItem.item_description)}
            ssrHasTranscripts={ssrHasTranscripts}
          />
        </MainChipColumn>
      </MainWrapper>
    </TrackPageContextProvider>
  );
}
