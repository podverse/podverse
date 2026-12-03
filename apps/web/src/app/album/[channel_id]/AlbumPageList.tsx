'use client';

import { useTranslations } from 'next-intl';
import React from 'react';

import type { DTOChannel, RemoteItemsResponse } from '@podverse/helpers';
import {
  buildAlbumPath,
  buildTrackPath,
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
import { DetailListWrapper } from '../../../components/List/DetailListWrapper';
import { ListChannelSettings } from '../../../components/List/ListChannelSettings';
import { ListTracks } from '../../../components/List/Music/Albums/Tracks/ListTracks';
import { WebLoadingSpinnerOverlay } from '../../../components/LoadingSpinner/WebLoadingSpinnerOverlay';
import { sectionWhenHidden } from '../../../lib/detail/offeredSection';
import { useAlbumPageContext } from './AlbumPageContext';

type AlbumPageListProps = {
  podroll: RemoteItemsResponse | null;
  remoteItems: RemoteItemsResponse | null;
  ssrChannel: DTOChannel;
  ssrCanShowBoosts: boolean;
};

export const AlbumPageList: React.FC<AlbumPageListProps> = ({
  podroll,
  remoteItems,
  ssrChannel,
  ssrCanShowBoosts,
}) => {
  const tMedia = useTranslations('media');
  const tV4VBoostMessages = useTranslations('v4v.boost_messages');
  const { filterParams, setFilterParams, items, totalPages, isLoading } = useAlbumPageContext();
  const { page, type } = filterParams;
  const hasAbout = hasDescriptionProse(ssrChannel.channel_description);
  const section = sectionWhenHidden(type, hasAbout ? ['tracks', 'about'] : ['tracks']) ?? type;
  const { boostsPageFetcher, breadcrumbLinkResolver, refreshTrigger } = useBoostMessagesView({
    channel: ssrChannel,
    scopeType: 'album',
    channelIdText: ssrChannel.id_text ?? null,
    ssrCanShowBoosts,
    resolveChannelHref: buildAlbumPath,
    resolveItemHref: buildTrackPath,
  });

  return (
    <DetailListWrapper>
      {section === 'tracks' && (
        <ListTracks
          page={page}
          setPage={(page) => setFilterParams({ ...filterParams, page })}
          channel={ssrChannel}
          items={items}
          totalPages={totalPages}
          viewSelected="rows"
          emptyMessage={tMedia('music.no_tracks_found')}
          isLoading={isLoading}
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
      {section === 'boosts' && boostsPageFetcher !== null && (
        <BoostMessagesSection
          heading={tV4VBoostMessages('title')}
          pageFetcher={boostsPageFetcher}
          breadcrumbLinkResolver={breadcrumbLinkResolver}
          refreshTrigger={refreshTrigger}
        />
      )}
      {section === 'podroll' && <ContentPodroll remoteItemsResponse={podroll} />}
      {section === 'remote-items' && <ContentRemoteItems remoteItemsResponse={remoteItems} />}
      {section === 'settings' && <ListChannelSettings channel={ssrChannel} />}
      <WebLoadingSpinnerOverlay isLoading={isLoading} />
    </DetailListWrapper>
  );
};
