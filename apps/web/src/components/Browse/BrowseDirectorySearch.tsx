'use client';

import { useTranslations } from 'next-intl';
import type { ChangeEvent, ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';

import type { BrowseListScreenChip, QueryParamsPodcastIndexSearchMedium } from '@podverse/helpers';
import {
  ACTIVE_FEED_DIRECTORY_ID,
  BROWSE_DIRECTORY_FILTER_MAX_LENGTH,
  browseDirectoryFilterForChip,
  browseDirectoryFilterTerm,
  feedDirectoryGlobalSearchMedium,
  isBrowseDirectoryFilterVisible,
} from '@podverse/helpers';
import { Button, FilterInput } from '@podverse/ui';

import { ROUTES } from '../../constants/routes';
import { useConfig } from '../../contexts/Config';
import { useDirectoryFilterError } from './directoryFilterErrorStore';

import styles from './BrowseDirectorySearch.module.scss';

const BROWSE_DIRECTORY_FILTER_DEBOUNCE_MS = 450;

type BrowseDirectorySearchProps = {
  active: boolean;
  chip: BrowseListScreenChip;
  categoryListOpen: boolean;
  categoryChosen: boolean;
  onDirectoryTerm: (term: string | null) => void;
  children: ReactNode;
};

function browseGlobalSearchPath(
  query: string,
  medium: QueryParamsPodcastIndexSearchMedium
): string {
  const params = new URLSearchParams();
  const trimmed = query.trim();
  if (trimmed.length > 0) {
    params.set('q', trimmed);
  }
  params.set('medium', medium);
  return `${ROUTES.SEARCH}?${params.toString()}`;
}

/**
 * The field filters this chip's directory list. Search Global opens Search for the chips that
 * already have it.
 */
export function BrowseDirectorySearch({
  active,
  chip,
  categoryListOpen,
  categoryChosen,
  onDirectoryTerm,
  children,
}: BrowseDirectorySearchProps) {
  const t = useTranslations('features.browse');
  const tMisc = useTranslations('misc');
  const directoryFilter = useConfig().public.directoryFilter;
  const filterActive = active && directoryFilter !== 'off';
  const filterFailed = useDirectoryFilterError();
  const filterError = filterFailed ? t('filter_unavailable') : null;
  const [value, setValue] = useState('');
  const waitRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onDirectoryTermRef = useRef(onDirectoryTerm);
  onDirectoryTermRef.current = onDirectoryTerm;
  const categoryChosenRef = useRef(categoryChosen);
  categoryChosenRef.current = categoryChosen;

  useEffect(() => {
    if (!filterActive) {
      return;
    }
    return () => {
      if (waitRef.current !== null) {
        clearTimeout(waitRef.current);
        waitRef.current = null;
      }
      setValue('');
      onDirectoryTermRef.current(null);
    };
  }, [filterActive]);

  useEffect(() => {
    if (!categoryChosen) {
      return;
    }
    if (waitRef.current !== null) {
      clearTimeout(waitRef.current);
      waitRef.current = null;
    }
    setValue('');
  }, [categoryChosen]);

  if (!filterActive) {
    return children;
  }

  const contract = browseDirectoryFilterForChip(chip);
  const placeholder = (() => {
    switch (contract.field) {
      case 'title':
        return t('filter_by_title');
      case 'name':
        return t('filter_by_name');
    }
  })();
  const medium = feedDirectoryGlobalSearchMedium(ACTIVE_FEED_DIRECTORY_ID, chip);
  const showField = isBrowseDirectoryFilterVisible({ categoryListOpen, categoryChosen });

  const cancelWait = () => {
    if (waitRef.current !== null) {
      clearTimeout(waitRef.current);
      waitRef.current = null;
    }
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    setValue(next);
    cancelWait();
    const term = browseDirectoryFilterTerm(next);
    if (term === null) {
      onDirectoryTermRef.current(null);
      return;
    }
    waitRef.current = setTimeout(() => {
      waitRef.current = null;
      if (categoryChosenRef.current) {
        return;
      }
      onDirectoryTermRef.current(term);
    }, BROWSE_DIRECTORY_FILTER_DEBOUNCE_MS);
  };

  const handleClear = () => {
    setValue('');
    cancelWait();
    onDirectoryTermRef.current(null);
  };

  return (
    <>
      {showField ? (
        <div className={styles.row}>
          <div className={styles.field}>
            <FilterInput
              aria-label={t('filter_label')}
              clearButton={{
                ariaLabel: tMisc('clear_filter'),
                onClear: handleClear,
              }}
              id="browse-directory-search"
              maxLength={BROWSE_DIRECTORY_FILTER_MAX_LENGTH}
              name="browse-directory-search"
              onChange={handleChange}
              placeholder={placeholder}
              type="text"
              value={value}
            />
          </div>
          {medium !== null ? (
            <Button href={browseGlobalSearchPath(value, medium)} variant="secondary">
              {t('search_global')}
            </Button>
          ) : null}
        </div>
      ) : null}
      {filterError !== null && filterError !== '' ? (
        <p className={styles.filterError} role="alert">
          {filterError}
        </p>
      ) : null}
      {children}
    </>
  );
}
