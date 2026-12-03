'use client';

import { useTranslations } from 'next-intl';
import React from 'react';

import type { DTOChannel, DTOItem, QueryParamsQueueMedium } from '@podverse/helpers';
import {
  buildArtistPath,
  buildMusicLivestreamPath,
  buildPodcastLivestreamPath,
  buildPodcastPath,
  descriptionProseText,
  hasDescriptionProse,
  isDescriptionTruncated,
} from '@podverse/helpers';

import { BoostMessagesSection } from '../../../../components/Boost/messages/BoostMessagesSection';
import { useBoostMessagesView } from '../../../../components/Boost/messages/useBoostMessagesView';
import { ContentPeopleRows } from '../../../../components/Content/About/ContentPeopleRows';
import { CoreEpisodeSummary } from '../../../../components/Core/Podcast/Episodes/CoreEpisodeSummary';
import { DetailListWrapper } from '../../../../components/List/DetailListWrapper';
import { WebLoadingSpinnerOverlay } from '../../../../components/LoadingSpinner/WebLoadingSpinnerOverlay';
import { useDescriptionClockPlayback } from '../../../../hooks/useDescriptionClockPlayback';
import { sectionWhenHidden } from '../../../../lib/detail/offeredSection';
import { livestreamSectionKeys } from '../../../../lib/detail/sectionKeys';
import { useLivestreamPageContext } from './LivestreamPageContext';

type LivestreamPageListProps = {
  ssrChannel: DTOChannel;
  ssrItem: DTOItem;
  medium: QueryParamsQueueMedium;
  ssrCanShowBoosts: boolean;
};

export const LivestreamPageList: React.FC<LivestreamPageListProps> = ({
  ssrChannel,
  ssrItem,
  medium,
  ssrCanShowBoosts,
}) => {
  const tV4VBoostMessages = useTranslations('v4v.boost_messages');
  const { filterParams, isLoading } = useLivestreamPageContext();
  const { type } = filterParams;
  const keys = livestreamSectionKeys({
    hasBoosts: ssrCanShowBoosts,
    hasPeople: (ssrItem.item_persons?.length ?? 0) > 0,
    hasSummary: hasDescriptionProse(ssrItem.item_description),
  });
  const section = sectionWhenHidden(type, keys);
  const clock = useDescriptionClockPlayback({
    channel: ssrChannel,
    item: ssrItem,
    kind: 'item',
    livestream: true,
  });
  const { boostsPageFetcher, breadcrumbLinkResolver, refreshTrigger } = useBoostMessagesView({
    channel: ssrChannel,
    itemGuid: ssrItem.guid ?? null,
    scopeType: 'livestream',
    channelIdText: ssrChannel.id_text ?? null,
    ssrCanShowBoosts,
    resolveChannelHref: (channelIdText) =>
      medium === 'music' ? buildArtistPath(channelIdText) : buildPodcastPath(channelIdText),
    resolveItemHref: (itemIdText) =>
      medium === 'music'
        ? buildMusicLivestreamPath(itemIdText)
        : buildPodcastLivestreamPath(itemIdText),
  });

  return (
    <DetailListWrapper>
      {section === 'summary' && (
        <CoreEpisodeSummary
          description={descriptionProseText(ssrItem.item_description)}
          descriptionClockLabel={clock.descriptionClockLabel}
          onDescriptionClock={clock.onDescriptionClock}
          isTruncated={isDescriptionTruncated(ssrItem.item_description)}
          fullNotesUrl={ssrItem.item_about?.website_link_url}
        />
      )}
      {section === 'people' && <ContentPeopleRows item_persons={ssrItem.item_persons} />}
      {section === 'boosts' && boostsPageFetcher !== null && (
        <BoostMessagesSection
          heading={tV4VBoostMessages('title')}
          pageFetcher={boostsPageFetcher}
          breadcrumbLinkResolver={breadcrumbLinkResolver}
          refreshTrigger={refreshTrigger}
        />
      )}
      <WebLoadingSpinnerOverlay isLoading={isLoading} />
    </DetailListWrapper>
  );
};
