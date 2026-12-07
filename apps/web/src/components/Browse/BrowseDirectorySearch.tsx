'use client';

import { useTranslations } from 'next-intl';
import type { ChangeEvent, ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';

import type { BrowseListScreenChip } from '@podverse/helpers';
import {
  ACTIVE_FEED_DIRECTORY_ID,
  BROWSE_DIRECTORY_SEARCH_MAX_LENGTH,
  browseDirectorySearchForChip,
  browseDirectorySearchTerm,
  feedDirectoryGlobalSearchMedium,
  isBrowseDirectorySearchVisible,
} from '@podverse/helpers';
import { ListSearchInput } from '@podverse/ui';

import { useConfig } from '../../contexts/Config';
import { useDirectorySearchError } from './directorySearchErrorStore';
import { DirectorySearchHandoffProvider } from './DirectorySearchHandoff';

import styles from './BrowseDirectorySearch.module.scss';

const BROWSE_DIRECTORY_SEARCH_DEBOUNCE_MS = 450;

type BrowseDirectorySearchProps = {
  active: boolean;
  chip: BrowseListScreenChip;
  categoryListOpen: boolean;
  categoryChosen: boolean;
  onDirectoryTerm: (term: string | null) => void;
  children: ReactNode;
};

/**
 * Directory search for this chip. Chips that can open global search hand that term to the
 * results list once the search has settled.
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
  const searchActive = active && directoryFilter !== 'off';
  const searchFailed = useDirectorySearchError();
  const searchError = searchFailed ? t('search_unavailable') : null;
  const [value, setValue] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const waitRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onDirectoryTermRef = useRef(onDirectoryTerm);
  onDirectoryTermRef.current = onDirectoryTerm;
  const categoryChosenRef = useRef(categoryChosen);
  categoryChosenRef.current = categoryChosen;

  const publishTerm = (term: string | null) => {
    setAppliedQuery(term ?? '');
    onDirectoryTermRef.current(term);
  };

  useEffect(() => {
    if (!searchActive) {
      return;
    }
    return () => {
      if (waitRef.current !== null) {
        clearTimeout(waitRef.current);
        waitRef.current = null;
      }
      setValue('');
      setAppliedQuery('');
      onDirectoryTermRef.current(null);
    };
  }, [searchActive]);

  useEffect(() => {
    if (!categoryChosen) {
      return;
    }
    if (waitRef.current !== null) {
      clearTimeout(waitRef.current);
      waitRef.current = null;
    }
    setValue('');
    setAppliedQuery('');
    onDirectoryTermRef.current(null);
  }, [categoryChosen]);

  if (!searchActive) {
    return children;
  }

  const contract = browseDirectorySearchForChip(chip);
  const placeholder = (() => {
    switch (contract.field) {
      case 'title':
        return t('search_by_title');
      case 'name':
        return t('search_by_name');
    }
  })();
  const medium = feedDirectoryGlobalSearchMedium(ACTIVE_FEED_DIRECTORY_ID, chip);
  const showField = isBrowseDirectorySearchVisible({ categoryListOpen, categoryChosen });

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
    const term = browseDirectorySearchTerm(next);
    if (term === null) {
      publishTerm(null);
      return;
    }
    waitRef.current = setTimeout(() => {
      waitRef.current = null;
      if (categoryChosenRef.current) {
        return;
      }
      publishTerm(term);
    }, BROWSE_DIRECTORY_SEARCH_DEBOUNCE_MS);
  };

  const handleClear = () => {
    setValue('');
    cancelWait();
    publishTerm(null);
  };

  return (
    <>
      {showField ? (
        <div className={styles.row}>
          <div className={styles.field}>
            <ListSearchInput
              aria-label={t('search_label')}
              clearButton={{
                ariaLabel: tMisc('clear_search'),
                onClear: handleClear,
              }}
              id="browse-directory-search"
              maxLength={BROWSE_DIRECTORY_SEARCH_MAX_LENGTH}
              name="browse-directory-search"
              onChange={handleChange}
              placeholder={placeholder}
              type="text"
              value={value}
            />
          </div>
        </div>
      ) : null}
      {searchError !== null && searchError !== '' ? (
        <p className={styles.searchError} role="alert">
          {searchError}
        </p>
      ) : null}
      <DirectorySearchHandoffProvider value={{ medium, query: appliedQuery }}>
        {children}
      </DirectorySearchHandoffProvider>
    </>
  );
}
