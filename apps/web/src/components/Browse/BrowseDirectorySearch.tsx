'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useState } from 'react';

import type { QueryParamsPodcastIndexSearchMedium } from '@podverse/helpers';
import { ACTIVE_FEED_DIRECTORY_ID, feedDirectoryGlobalSearchMedium } from '@podverse/helpers';
import { Button, TextInput } from '@podverse/ui';

import { ROUTES } from '../../constants/routes';
import { NoResults } from '../NoResults/NoResults';

import styles from './BrowseDirectorySearch.module.scss';

type BrowseDirectorySearchProps = {
  active: boolean;
  chip: string;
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
 * Local Browse field. A typed term stands in for a directory query that does not exist yet.
 * Search Global opens Search when this directory can query the selected chip.
 */
export function BrowseDirectorySearch({ active, chip, children }: BrowseDirectorySearchProps) {
  const t = useTranslations('features.browse');
  const tMisc = useTranslations('misc');
  const [term, setTerm] = useState('');

  if (!active) {
    return children;
  }

  const medium = feedDirectoryGlobalSearchMedium(ACTIVE_FEED_DIRECTORY_ID, chip);
  const pending = term.trim().length > 0;

  return (
    <>
      <div className={styles.row}>
        <div className={styles.field}>
          <TextInput
            aria-label={t('search_placeholder')}
            clearButton={{
              ariaLabel: tMisc('clear_search'),
              onClear: () => setTerm(''),
            }}
            id="browse-directory-search"
            name="browse-directory-search"
            onChange={(event) => setTerm(event.target.value)}
            placeholder={t('search_placeholder')}
            type="text"
            value={term}
          />
        </div>
        {medium !== null ? (
          <Button href={browseGlobalSearchPath(term, medium)} variant="secondary">
            {t('search_global')}
          </Button>
        ) : null}
      </div>
      {pending ? (
        <div data-testid="browse-directory-search-pending">
          <NoResults message={t('search_coming_soon')} role="status" />
        </div>
      ) : (
        children
      )}
    </>
  );
}
