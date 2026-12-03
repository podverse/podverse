'use client';

import { useTranslations } from 'next-intl';
import React, { useCallback } from 'react';

import type { QueryParamsLiveItemType } from '@podverse/helpers-requests';
import type { ChipRowItem } from '@podverse/ui';

import { CommonDetailListHeader } from '../../../../components/Common/List/CommonDetailListHeader';
import { sectionWhenHidden } from '../../../../lib/detail/offeredSection';
import { livestreamSectionKeys } from '../../../../lib/detail/sectionKeys';
import { useSyncHiddenSection } from '../../../../lib/detail/useSyncHiddenSection';
import { useLivestreamPageContext } from './LivestreamPageContext';

type LivestreamPageListHeaderProps = {
  ssrHasSummary: boolean;
  ssrCanShowBoosts: boolean;
  ssrHasPeople: boolean;
};

export const LivestreamPageListHeader: React.FC<LivestreamPageListHeaderProps> = ({
  ssrHasSummary,
  ssrCanShowBoosts,
  ssrHasPeople,
}) => {
  const { filterParams, setFilterParams } = useLivestreamPageContext();
  const { type } = filterParams;
  const tInfo = useTranslations('info');
  const tValue = useTranslations('value');

  const keys = livestreamSectionKeys({
    hasBoosts: ssrCanShowBoosts,
    hasPeople: ssrHasPeople,
    hasSummary: ssrHasSummary,
  });
  const resolved = sectionWhenHidden(type, keys);
  const commitSection = useCallback(
    (nextType: QueryParamsLiveItemType) => {
      setFilterParams({ ...filterParams, type: nextType });
    },
    [filterParams, setFilterParams]
  );
  useSyncHiddenSection(type, resolved, commitSection);

  const labelFor = (key: QueryParamsLiveItemType): string => {
    switch (key) {
      case 'summary':
        return tInfo('summary.summary');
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
  const items: ChipRowItem<QueryParamsLiveItemType>[] = keys.map((key) => ({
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
      testId="livestream-detail-chips"
    />
  );
};
