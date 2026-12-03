'use client';

import { useTranslations } from 'next-intl';
import React, { useCallback } from 'react';

import type { DTOChannel } from '@podverse/helpers';
import type { QueryParamsChannelMusicArtistType } from '@podverse/helpers-requests';
import type { ChipRowItem } from '@podverse/ui';

import { CommonDetailListHeader } from '../../../components/Common/List/CommonDetailListHeader';
import { useAccount } from '../../../contexts/Account';
import { sectionWhenHidden } from '../../../lib/detail/offeredSection';
import { artistSectionKeys } from '../../../lib/detail/sectionKeys';
import { useSyncHiddenSection } from '../../../lib/detail/useSyncHiddenSection';
import { useArtistPageAddByRssPresence } from './ArtistPageAddByRssSections';
import { useArtistPageContext } from './ArtistPageContext';

type ArtistPageListHeaderProps = {
  channel: DTOChannel;
  ssrHasPodroll: boolean;
  ssrHasAlbums: boolean;
  ssrHasTracks: boolean;
  ssrHasDescription: boolean;
  ssrHasPeople: boolean;
  ssrCanShowBoosts: boolean;
};

export const ArtistPageListHeader: React.FC<ArtistPageListHeaderProps> = ({
  channel,
  ssrHasPodroll,
  ssrHasAlbums,
  ssrHasTracks,
  ssrHasDescription,
  ssrHasPeople,
  ssrCanShowBoosts,
}) => {
  const presence = useArtistPageAddByRssPresence(channel);
  const showAlbums = ssrHasAlbums || presence.hasAlbums;
  const showTracks = ssrHasTracks || presence.hasTracks;
  const { filterParams, setFilterParams } = useArtistPageContext();
  const { type } = filterParams;
  const tMedia = useTranslations('media');
  const tInfo = useTranslations('info');
  const tSettings = useTranslations('settings');
  const tValue = useTranslations('value');
  const { loggedInAccount } = useAccount();

  const keys = artistSectionKeys({
    hasAbout: ssrHasDescription,
    hasAlbums: showAlbums,
    hasBoosts: ssrCanShowBoosts,
    hasPeople: ssrHasPeople,
    hasPodroll: ssrHasPodroll,
    hasTracks: showTracks,
    signedIn: loggedInAccount !== null && loggedInAccount !== undefined,
  });
  const resolved = sectionWhenHidden(type, keys);
  const commitSection = useCallback(
    (nextType: QueryParamsChannelMusicArtistType) => {
      setFilterParams({ ...filterParams, type: nextType });
    },
    [filterParams, setFilterParams]
  );
  useSyncHiddenSection(type, resolved, commitSection);

  const labelFor = (key: QueryParamsChannelMusicArtistType): string => {
    switch (key) {
      case 'albums':
        return tMedia('music.albums');
      case 'tracks':
        return tMedia('music.tracks');
      case 'about':
        return tInfo('about');
      case 'podroll':
        return tInfo('podroll');
      case 'boosts':
        return tValue('boost');
      case 'people':
        return tInfo('people.people');
      case 'settings':
        return tSettings('settings');
      default: {
        const unexpected: never = key;
        return unexpected;
      }
    }
  };
  const items: ChipRowItem<QueryParamsChannelMusicArtistType>[] = keys.map((key) => ({
    key,
    label: labelFor(key),
  }));

  return (
    <CommonDetailListHeader
      items={items}
      onSelect={(nextType) => {
        setFilterParams({ ...filterParams, type: nextType });
      }}
      selectedKey={resolved}
      testId="artist-detail-chips"
    />
  );
};
