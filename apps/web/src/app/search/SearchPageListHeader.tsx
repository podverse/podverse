'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

import type { QueryParamsPodcastIndexSearchMedium } from '@podverse/helpers';
import type { ChipRowItem } from '@podverse/ui';
import { ChipRow, SearchInput } from '@podverse/ui';

import { useConfig } from '../../contexts/Config';
import {
  checkBackNavFlag,
  checkLinkNavFlag,
  clearBackNavFlag,
  clearLinkNavFlag,
  hasLeftInitialDocument,
} from '../../contexts/Navigation';
import type { SearchInputArrival } from './searchInputFocus';
import { readSearchInputArrival, shouldFocusSearchInput } from './searchInputFocus';
import { useSearchPageContext } from './SearchPageContext';

import chipRowStyles from '../../styles/components/MediaListChips/MediaListChips.module.scss';
import styles from './SearchPageListHeader.module.scss';

const searchInputElement = (): HTMLInputElement | null => {
  const input = document.getElementById('search-input');
  return input instanceof HTMLInputElement ? input : null;
};

export function SearchMediumChipRow() {
  const { searchParams, setSearchParams } = useSearchPageContext();
  const musicEnabled = useConfig().public.catalog.musicEnabled;
  const tFilters = useTranslations('filters');
  const tMedia = useTranslations('media');

  if (!musicEnabled) {
    return null;
  }

  const mediumItems: ChipRowItem<QueryParamsPodcastIndexSearchMedium>[] = [
    { key: 'all', label: tFilters('type.all') },
    { key: 'music', label: tMedia('music.music') },
  ];

  const onSelectMedium = (medium: QueryParamsPodcastIndexSearchMedium) => {
    if (medium === searchParams.medium) {
      return;
    }
    setSearchParams({ medium, q: searchParams.q });
  };

  return (
    <ChipRow
      className={chipRowStyles.chipRow}
      items={mediumItems}
      onSelect={onSelectMedium}
      selectedKey={searchParams.medium}
      testId="search-medium-chips"
    />
  );
}

export function SearchPageListHeader() {
  const { searchParams, setSearchParams } = useSearchPageContext();
  const tFeatures = useTranslations('features');
  const tMisc = useTranslations('misc');
  const arrivalRef = useRef<SearchInputArrival | null>(null);
  if (arrivalRef.current === null && typeof window !== 'undefined') {
    arrivalRef.current = readSearchInputArrival(
      checkBackNavFlag(),
      hasLeftInitialDocument(),
      checkLinkNavFlag()
    );
  }

  useLayoutEffect(() => {
    const arrival = arrivalRef.current;
    const input = searchInputElement();
    if (arrival === null || input === null) {
      return;
    }
    if (arrival.backNavFlag) {
      clearBackNavFlag();
    }
    if (arrival.linkNavigation === true) {
      clearLinkNavFlag();
    }
    if (!shouldFocusSearchInput(arrival)) {
      input.blur();
      return;
    }
    input.focus();
  }, []);

  useEffect(() => {
    const arrival = arrivalRef.current;
    if (arrival === null || shouldFocusSearchInput(arrival)) {
      return;
    }
    const blur = () => {
      searchInputElement()?.blur();
    };
    blur();
    const frame = window.requestAnimationFrame(blur);
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) {
        return;
      }
      searchInputElement()?.blur();
    };
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);

  const handleSearch = useCallback(
    (value: string) => {
      setSearchParams({ medium: searchParams.medium, q: value });
    },
    [searchParams.medium, setSearchParams]
  );

  return (
    <div className={styles.searchHeader}>
      <SearchInput
        aria-label={tFeatures('search.search_by_title')}
        clearButtonAriaLabel={tMisc('clear_search')}
        id="search-input"
        initialValue={searchParams.q}
        onSearch={handleSearch}
        placeholder={tFeatures('search.search_by_title')}
      />
    </div>
  );
}
