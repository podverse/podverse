'use client';

import { useTranslations } from 'next-intl';
import React, { useCallback } from 'react';

import type { QueryParamsItemSort, QueryParamsItemType } from '@podverse/helpers-requests';
import type { ChipRowItem } from '@podverse/ui';

import { CommonDetailListHeader } from '../../../components/Common/List/CommonDetailListHeader';
import { ListSortChip } from '../../../components/ListSortChip/ListSortChip';
import { sectionWhenHidden } from '../../../lib/detail/offeredSection';
import { episodeSectionKeys } from '../../../lib/detail/sectionKeys';
import { useSyncHiddenSection } from '../../../lib/detail/useSyncHiddenSection';
import { useEpisodePageContext } from './EpisodePageContext';

type EpisodePageListHeaderProps = {
  ssrHasSummary: boolean;
  ssrHasChapters: boolean;
  ssrHasPeople: boolean;
  ssrHasSoundbites: boolean;
  ssrHasTranscripts: boolean;
  ssrCanShowBoosts?: boolean;
};

type EpisodeClipSort = 'recent' | 'oldest';

export const EpisodePageListHeader: React.FC<EpisodePageListHeaderProps> = ({
  ssrHasSummary,
  ssrHasChapters,
  ssrHasPeople,
  ssrHasSoundbites,
  ssrHasTranscripts,
  ssrCanShowBoosts,
}) => {
  const { filterParams, setFilterParams } = useEpisodePageContext();
  const { type, sort, range } = filterParams;
  const tFilters = useTranslations('filters');
  const tInfo = useTranslations('info');
  const tFeatures = useTranslations('features');
  const tValue = useTranslations('value');

  const keys = episodeSectionKeys({
    hasBoosts: ssrCanShowBoosts === true,
    hasChapters: ssrHasChapters,
    hasPeople: ssrHasPeople,
    hasSoundbites: ssrHasSoundbites,
    hasSummary: ssrHasSummary,
    hasTranscripts: ssrHasTranscripts,
  });
  const resolved = sectionWhenHidden(type, keys);
  const commitSection = useCallback(
    (nextType: QueryParamsItemType) => {
      setFilterParams({ ...filterParams, page: 1, type: nextType });
    },
    [filterParams, setFilterParams]
  );
  useSyncHiddenSection(type, resolved, commitSection);

  const labelFor = (key: QueryParamsItemType): string => {
    switch (key) {
      case 'summary':
        return tInfo('summary.summary');
      case 'chapters':
        return tInfo('chapter.chapters');
      case 'soundbites':
        return tInfo('soundbite.official_clips');
      case 'clips':
        return tFeatures('clip.clips');
      case 'boosts':
        return tValue('boost');
      case 'transcript':
        return tInfo('transcript.transcript');
      case 'people':
        return tInfo('people.people');
      default: {
        const unexpected: never = key;
        return unexpected;
      }
    }
  };
  const items: ChipRowItem<QueryParamsItemType>[] = keys.map((key) => ({
    key,
    label: labelFor(key),
  }));

  const clipSortOptions: { value: QueryParamsItemSort; label: string }[] = [
    { value: 'recent', label: tFilters('sort.recent') },
    { value: 'oldest', label: tFilters('sort.oldest') },
    { value: 'top', label: tFilters('sort.top') },
  ];
  const soundbiteSortOptions: { value: EpisodeClipSort; label: string }[] = [
    { value: 'recent', label: tFilters('sort.recent') },
    { value: 'oldest', label: tFilters('sort.oldest') },
  ];
  const soundbiteSort: EpisodeClipSort = sort === 'oldest' ? 'oldest' : 'recent';

  let trailing: React.ReactNode = null;
  if (resolved === 'clips') {
    trailing = (
      <ListSortChip
        onChange={(nextSort, nextRange) => {
          setFilterParams({ ...filterParams, page: 1, range: nextRange, sort: nextSort });
        }}
        options={clipSortOptions}
        position="right"
        range={sort === 'top' ? range : null}
        rangeSort="top"
        testId="episode-detail-sort"
        value={sort}
      />
    );
  } else if (resolved === 'soundbites') {
    trailing = (
      <ListSortChip
        onChange={(nextSort) => {
          setFilterParams({ ...filterParams, page: 1, sort: nextSort });
        }}
        options={soundbiteSortOptions}
        position="right"
        range={null}
        testId="episode-detail-sort"
        value={soundbiteSort}
      />
    );
  }

  return (
    <CommonDetailListHeader
      items={items}
      onSelect={(nextType) => {
        setFilterParams({ ...filterParams, type: nextType, page: 1 });
      }}
      selectedKey={resolved}
      testId="episode-detail-chips"
      trailing={trailing}
    />
  );
};
