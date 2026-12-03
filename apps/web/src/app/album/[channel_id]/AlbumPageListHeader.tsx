'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import React, { useCallback } from 'react';

import type {
  QueryParamsChannelMusicAlbumSort,
  QueryParamsChannelMusicAlbumType,
} from '@podverse/helpers-requests';
import type { ChipRowItem } from '@podverse/ui';

import { CommonDetailListHeader } from '../../../components/Common/List/CommonDetailListHeader';
import { ListSortChip } from '../../../components/ListSortChip/ListSortChip';
import { useAccount } from '../../../contexts/Account';
import { sectionWhenHidden } from '../../../lib/detail/offeredSection';
import { albumSectionKeys } from '../../../lib/detail/sectionKeys';
import { useSyncHiddenSection } from '../../../lib/detail/useSyncHiddenSection';
import { detailSectionPath } from '../../../utils/detailSectionPath';
import { useAlbumPageContext } from './AlbumPageContext';

type AlbumPageListHeaderProps = {
  ssrHasAbout: boolean;
  ssrHasPeople: boolean;
  ssrHasPodroll?: boolean;
  ssrHasRemoteItems?: boolean;
  ssrCanShowBoosts: boolean;
};

export const AlbumPageListHeader: React.FC<AlbumPageListHeaderProps> = ({
  ssrHasAbout,
  ssrHasPeople,
  ssrHasPodroll,
  ssrHasRemoteItems,
  ssrCanShowBoosts,
}) => {
  const { filterParams, setFilterParams } = useAlbumPageContext();
  const router = useRouter();
  const { type, sort, range } = filterParams;
  const tFilters = useTranslations('filters');
  const tMedia = useTranslations('media');
  const tInfo = useTranslations('info');
  const tSettings = useTranslations('settings');
  const tValue = useTranslations('value');
  const { loggedInAccount } = useAccount();

  const keys = albumSectionKeys({
    hasAbout: ssrHasAbout,
    hasBoosts: ssrCanShowBoosts,
    hasPeople: ssrHasPeople,
    hasPodroll: ssrHasPodroll === true,
    hasRemoteItems: ssrHasRemoteItems === true,
    signedIn: loggedInAccount !== null && loggedInAccount !== undefined,
  });
  const resolved = sectionWhenHidden(type, keys);
  const commitSection = useCallback(
    (nextType: QueryParamsChannelMusicAlbumType) => {
      setFilterParams({ ...filterParams, page: 1, type: nextType });
    },
    [filterParams, setFilterParams]
  );
  useSyncHiddenSection(type, resolved, commitSection);

  const labelFor = (key: QueryParamsChannelMusicAlbumType): string => {
    switch (key) {
      case 'tracks':
        return tMedia('music.tracks');
      case 'about':
        return tInfo('about');
      case 'podroll':
        return tInfo('podroll');
      case 'remote-items':
        return tInfo('remote_items');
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
  const items: ChipRowItem<QueryParamsChannelMusicAlbumType>[] = keys.map((key) => ({
    key,
    label: labelFor(key),
  }));

  const sortOptions: { value: QueryParamsChannelMusicAlbumSort; label: string }[] = [
    { value: 'forward', label: tFilters('sort.forward') },
    { value: 'backward', label: tFilters('sort.backward') },
    { value: 'top', label: tFilters('sort.top') },
  ];

  return (
    <CommonDetailListHeader
      items={items}
      onSelect={(nextType) => {
        setFilterParams({ ...filterParams, type: nextType, page: 1 });
        router.replace(
          detailSectionPath(window.location.pathname, window.location.search, nextType, 'tracks'),
          { scroll: false }
        );
      }}
      selectedKey={resolved}
      testId="album-detail-chips"
      trailing={
        resolved === 'tracks' ? (
          <ListSortChip
            onChange={(nextSort, nextRange) => {
              setFilterParams({ ...filterParams, page: 1, range: nextRange, sort: nextSort });
            }}
            options={sortOptions}
            position="right"
            range={sort === 'top' ? range : null}
            rangeSort="top"
            testId="album-detail-sort"
            value={sort}
          />
        ) : null
      }
    />
  );
};
