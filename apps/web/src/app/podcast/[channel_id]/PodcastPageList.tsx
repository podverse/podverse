'use client';

import { useTranslations } from 'next-intl';
import React from 'react';

import type { DTOChannel, RemoteItemsResponse } from '@podverse/helpers';
import {
  descriptionProseText,
  hasDescriptionProse,
  isDescriptionTruncated,
} from '@podverse/helpers';

import { BoostMessagesSection } from '../../../components/Boost/messages/BoostMessagesSection';
import { useBoostMessagesView } from '../../../components/Boost/messages/useBoostMessagesView';
import { ChannelPeopleSections } from '../../../components/Content/About/ChannelPeopleSections';
import { ContentAbout } from '../../../components/Content/About/ContentAbout';
import { ContentPodroll } from '../../../components/Content/Podroll/ContentPodroll';
import { ContentRemoteItems } from '../../../components/Content/RemoteItems/ContentRemoteItems';
import { ListClips } from '../../../components/List/Clips/ListClips';
import { DetailListWrapper } from '../../../components/List/DetailListWrapper';
import { ListItemSoundbites } from '../../../components/List/ItemSoundbites/ListItemSoundbites';
import { ListChannelSettings } from '../../../components/List/ListChannelSettings';
import { ListEpisodes } from '../../../components/List/Podcasts/Episodes/ListEpisodes';
import { WebLoadingSpinnerOverlay } from '../../../components/LoadingSpinner/WebLoadingSpinnerOverlay';
import { sectionWhenHidden } from '../../../lib/detail/offeredSection';
import { usePodcastPageContext } from './PodcastPageContext';

type PodcastPageListProps = {
  podroll: RemoteItemsResponse | null;
  remoteItems: RemoteItemsResponse | null;
  ssrChannel: DTOChannel;
  ssrCanShowBoosts: boolean;
};

export const PodcastPageList: React.FC<PodcastPageListProps> = ({
  podroll,
  remoteItems,
  ssrChannel,
  ssrCanShowBoosts,
}) => {
  const tFeatures = useTranslations('features');
  const tInfo = useTranslations('info');
  const tMedia = useTranslations('media');
  const tV4VBoostMessages = useTranslations('v4v.boost_messages');
  const { filterParams, setFilterParams, items, itemSoundbites, clips, totalPages, isLoading } =
    usePodcastPageContext();
  const { page } = filterParams;

  const { type } = filterParams;
  const hasAbout = hasDescriptionProse(ssrChannel.channel_description);
  const section = sectionWhenHidden(type, hasAbout ? ['episodes', 'about'] : ['episodes']) ?? type;
  const { boostsPageFetcher, breadcrumbLinkResolver, refreshTrigger } = useBoostMessagesView({
    channel: ssrChannel,
    scopeType: 'channel',
    channelIdText: ssrChannel.id_text ?? null,
    ssrCanShowBoosts,
  });

  return (
    <DetailListWrapper>
      {section === 'episodes' && (
        <ListEpisodes
          page={page}
          setPage={(page) => setFilterParams({ ...filterParams, page })}
          channel={ssrChannel}
          items={items}
          totalPages={totalPages}
          viewSelected="rows"
          emptyMessage={tMedia('podcast.no_episodes_found')}
          isLoading={isLoading}
        />
      )}
      {section === 'soundbites' && (
        <ListItemSoundbites
          page={page}
          setPage={(page) => setFilterParams({ ...filterParams, page })}
          channel={ssrChannel}
          item={null}
          itemSoundbites={itemSoundbites}
          totalPages={totalPages}
          showItemInfo
          emptyMessage={tInfo('soundbite.no_official_clips_found')}
          isLoading={isLoading}
        />
      )}
      {section === 'clips' && (
        <ListClips
          page={page}
          setPage={(page) => setFilterParams({ ...filterParams, page })}
          clips={clips}
          channel={ssrChannel}
          totalPages={totalPages}
          showItemInfo
          emptyMessage={tFeatures('clip.no_clips_found')}
          isLoading={isLoading}
        />
      )}
      {section === 'boosts' && boostsPageFetcher !== null && (
        <BoostMessagesSection
          heading={tV4VBoostMessages('title')}
          pageFetcher={boostsPageFetcher}
          breadcrumbLinkResolver={breadcrumbLinkResolver}
          refreshTrigger={refreshTrigger}
        />
      )}
      {section === 'about' && (
        <ContentAbout
          description={descriptionProseText(ssrChannel.channel_description)}
          isTruncated={isDescriptionTruncated(ssrChannel.channel_description)}
          fullDescriptionUrl={ssrChannel.channel_about?.website_link_url}
        />
      )}
      {section === 'people' && (
        <ChannelPeopleSections
          channelIdText={ssrChannel.id_text}
          channelPersons={ssrChannel.channel_persons ?? []}
        />
      )}
      {section === 'podroll' && <ContentPodroll remoteItemsResponse={podroll} />}
      {section === 'remote-items' && <ContentRemoteItems remoteItemsResponse={remoteItems} />}
      {section === 'settings' && <ListChannelSettings channel={ssrChannel} />}
      <WebLoadingSpinnerOverlay isLoading={isLoading} />
    </DetailListWrapper>
  );
};
