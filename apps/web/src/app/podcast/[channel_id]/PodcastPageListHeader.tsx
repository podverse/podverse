'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import React, { useCallback } from 'react';

import type { QueryParamsChannelSort, QueryParamsChannelType } from '@podverse/helpers-requests';
import type { ChipRowItem } from '@podverse/ui';

import { CommonDetailListHeader } from '../../../components/Common/List/CommonDetailListHeader';
import { ListSortChip } from '../../../components/ListSortChip/ListSortChip';
import { useAccount } from '../../../contexts/Account';
import { sectionWhenHidden } from '../../../lib/detail/offeredSection';
import { podcastSectionKeys } from '../../../lib/detail/sectionKeys';
import { useSyncHiddenSection } from '../../../lib/detail/useSyncHiddenSection';
import { detailSectionPath } from '../../../utils/detailSectionPath';
import { usePodcastPageContext } from './PodcastPageContext';

type PodcastPageListHeaderProps = {
  ssrHasAbout: boolean;
  ssrHasPeople: boolean;
  ssrHasPodroll?: boolean;
  ssrHasRemoteItems?: boolean;
  ssrHasItemSoundbites?: boolean;
  ssrCanShowBoosts?: boolean;
};

export const PodcastPageListHeader: React.FC<PodcastPageListHeaderProps> = ({
  ssrHasAbout,
  ssrHasPeople,
  ssrHasPodroll,
  ssrHasRemoteItems,
  ssrHasItemSoundbites,
  ssrCanShowBoosts,
}) => {
  const { filterParams, setFilterParams } = usePodcastPageContext();
  const router = useRouter();
  const { type, sort, range } = filterParams;
  const tFilters = useTranslations('filters');
  const tMedia = useTranslations('media');
  const tInfo = useTranslations('info');
  const tFeatures = useTranslations('features');
  const tSettings = useTranslations('settings');
  const tValue = useTranslations('value');
  const { loggedInAccount } = useAccount();

  const keys = podcastSectionKeys({
    hasAbout: ssrHasAbout,
    hasBoosts: ssrCanShowBoosts === true,
    hasPeople: ssrHasPeople,
    hasPodroll: ssrHasPodroll === true,
    hasRemoteItems: ssrHasRemoteItems === true,
    hasSoundbites: ssrHasItemSoundbites === true,
    signedIn: loggedInAccount !== null && loggedInAccount !== undefined,
  });
  const resolved = sectionWhenHidden(type, keys);
  const commitSection = useCallback(
    (nextType: QueryParamsChannelType) => {
      setFilterParams({ ...filterParams, page: 1, type: nextType });
    },
    [filterParams, setFilterParams]
  );
  useSyncHiddenSection(type, resolved, commitSection);

  const labelFor = (key: QueryParamsChannelType): string => {
    switch (key) {
      case 'episodes':
        return tMedia('podcast.episodes');
      case 'about':
        return tInfo('about');
      case 'clips':
        return tFeatures('clip.clips');
      case 'soundbites':
        return tInfo('soundbite.official_clips');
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
  const items: ChipRowItem<QueryParamsChannelType>[] = keys.map((key) => ({
    key,
    label: labelFor(key),
  }));

  const sortOptions: { value: QueryParamsChannelSort; label: string }[] = [
    { value: 'recent', label: tFilters('sort.recent') },
    { value: 'oldest', label: tFilters('sort.oldest') },
    { value: 'top', label: tFilters('sort.top') },
  ];

  return (
    <CommonDetailListHeader
      items={items}
      onSelect={(nextType) => {
        setFilterParams({ ...filterParams, type: nextType, page: 1 });
        router.replace(
          detailSectionPath(window.location.pathname, window.location.search, nextType, 'episodes'),
          { scroll: false }
        );
      }}
      selectedKey={resolved}
      testId="podcast-detail-chips"
      trailing={
        resolved === 'episodes' || resolved === 'clips' ? (
          <ListSortChip
            onChange={(nextSort, nextRange) => {
              setFilterParams({ ...filterParams, page: 1, range: nextRange, sort: nextSort });
            }}
            options={sortOptions}
            position="right"
            range={sort === 'top' ? range : null}
            rangeSort="top"
            testId="podcast-detail-sort"
            value={sort}
          />
        ) : null
      }
    />
  );
};
