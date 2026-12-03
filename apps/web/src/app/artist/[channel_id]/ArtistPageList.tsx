'use client';

import { useTranslations } from 'next-intl';
import React from 'react';

import type {
  DTOChannel,
  DTOItem,
  DTORemoteChannelStub,
  RemoteItemsResponse,
} from '@podverse/helpers';
import {
  buildArtistPath,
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
import { remoteItemsResponseHasRows } from '../../../components/Content/remoteItemStubRow';
import { DetailListWrapper } from '../../../components/List/DetailListWrapper';
import { ListChannelSettings } from '../../../components/List/ListChannelSettings';
import { ListTracksRemoteItems } from '../../../components/List/Music/Albums/Tracks/ListTracksRemoteItems';
import { useAccount } from '../../../contexts/Account';
import { sectionWhenHidden } from '../../../lib/detail/offeredSection';
import { artistSectionKeys } from '../../../lib/detail/sectionKeys';
import { ArtistPageAlbumSections } from './ArtistPageAlbumSections';
import {
  ArtistPageYourAddByRssTracks,
  useArtistPageAddByRssPresence,
} from './ArtistPageAddByRssSections';
import { useArtistPageContext } from './ArtistPageContext';

type ArtistPageListProps = {
  podroll: RemoteItemsResponse | null;
  ssrChannel: DTOChannel;
  ssrChannelsAdded: DTOChannel[];
  ssrChannelsUnadded: DTORemoteChannelStub[];
  ssrItemsAdded: DTOItem[];
  ssrCanShowBoosts: boolean;
};

export const ArtistPageList: React.FC<ArtistPageListProps> = ({
  podroll,
  ssrChannel,
  ssrChannelsAdded,
  ssrChannelsUnadded,
  ssrItemsAdded,
  ssrCanShowBoosts,
}) => {
  const tV4VBoostMessages = useTranslations('v4v.boost_messages');
  const { filterParams } = useArtistPageContext();
  const { type } = filterParams;
  const { loggedInAccount } = useAccount();
  const presence = useArtistPageAddByRssPresence(ssrChannel);
  const hasAbout = hasDescriptionProse(ssrChannel.channel_description);
  const keys = artistSectionKeys({
    hasAbout,
    hasAlbums: ssrChannelsAdded.length > 0 || ssrChannelsUnadded.length > 0 || presence.hasAlbums,
    hasBoosts: ssrCanShowBoosts,
    hasPeople:
      (ssrChannel.channel_persons?.length ?? 0) > 0 ||
      (ssrChannel.person_appearance_count ?? 0) > 0,
    hasPodroll: remoteItemsResponseHasRows(podroll),
    hasTracks: ssrItemsAdded.length > 0 || presence.hasTracks,
    signedIn: loggedInAccount !== null && loggedInAccount !== undefined,
  });
  const section = sectionWhenHidden(type, keys) ?? type;
  const { boostsPageFetcher, breadcrumbLinkResolver, refreshTrigger } = useBoostMessagesView({
    channel: ssrChannel,
    scopeType: 'artist',
    channelIdText: ssrChannel.id_text ?? null,
    ssrCanShowBoosts,
    resolveChannelHref: buildArtistPath,
    resolveItemHref: buildTrackPath,
  });

  return (
    <DetailListWrapper>
      {section === 'albums' && (
        <ArtistPageAlbumSections
          channel={ssrChannel}
          channelsAdded={ssrChannelsAdded}
          channelsUnadded={ssrChannelsUnadded}
        />
      )}
      {section === 'tracks' && (
        <>
          <ListTracksRemoteItems itemsAdded={ssrItemsAdded} viewSelected="rows" />
          <ArtistPageYourAddByRssTracks channel={ssrChannel} />
        </>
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
      {section === 'settings' && <ListChannelSettings channel={ssrChannel} />}
    </DetailListWrapper>
  );
};
