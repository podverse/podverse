'use client';

import { useTranslations } from 'next-intl';
import React, { useCallback } from 'react';

import type { QueryParamsItemMusicType } from '@podverse/helpers-requests';
import type { ChipRowItem } from '@podverse/ui';

import { CommonDetailListHeader } from '../../../components/Common/List/CommonDetailListHeader';
import { sectionWhenHidden } from '../../../lib/detail/offeredSection';
import { trackSectionKeys } from '../../../lib/detail/sectionKeys';
import { useSyncHiddenSection } from '../../../lib/detail/useSyncHiddenSection';
import { useTrackPageContext } from './TrackPageContext';

type TrackPageListHeaderProps = {
  ssrHasSummary: boolean;
  ssrHasPeople: boolean;
  ssrHasTranscripts: boolean;
  ssrCanShowBoosts: boolean;
};

export const TrackPageListHeader: React.FC<TrackPageListHeaderProps> = ({
  ssrHasSummary,
  ssrHasPeople,
  ssrHasTranscripts,
  ssrCanShowBoosts,
}) => {
  const { filterParams, setFilterParams } = useTrackPageContext();
  const { type } = filterParams;
  const tInfo = useTranslations('info');
  const tValue = useTranslations('value');

  const keys = trackSectionKeys({
    hasBoosts: ssrCanShowBoosts,
    hasPeople: ssrHasPeople,
    hasSummary: ssrHasSummary,
    hasTranscripts: ssrHasTranscripts,
  });
  const resolved = sectionWhenHidden(type, keys);
  const commitSection = useCallback(
    (nextType: QueryParamsItemMusicType) => {
      setFilterParams({ ...filterParams, type: nextType });
    },
    [filterParams, setFilterParams]
  );
  useSyncHiddenSection(type, resolved, commitSection);

  const labelFor = (key: QueryParamsItemMusicType): string => {
    switch (key) {
      case 'summary':
        return tInfo('summary.summary');
      case 'transcript':
        return tInfo('transcript.lyrics');
      case 'boosts':
        return tValue('boost');
      case 'people':
        return tInfo('people.people');
      default: {
        const unexpected: never = key;
        return unexpected;
      }
    }
  };
  const items: ChipRowItem<QueryParamsItemMusicType>[] = keys.map((key) => ({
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
      testId="track-detail-chips"
      trailing={null}
    />
  );
};
