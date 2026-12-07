'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@podverse/ui';

import { browseGlobalSearchPath } from './browseGlobalSearchPath';
import { useDirectorySearchHandoff } from './DirectorySearchHandoff';

import styles from './DirectoryGlobalSearchPrompt.module.scss';

type DirectoryGlobalSearchPromptProps = {
  variant: 'empty' | 'lastPage';
};

/**
 * Offers global search after a directory search that can hand off. Renders nothing when this
 * chip has no global search, or the term has not settled.
 */
export function DirectoryGlobalSearchPrompt({ variant }: DirectoryGlobalSearchPromptProps) {
  const handoff = useDirectorySearchHandoff();
  const t = useTranslations('features.browse');
  if (handoff === null || handoff.medium === null || handoff.query.length === 0) {
    return null;
  }

  return (
    <div
      className={styles.prompt}
      data-testid={
        variant === 'empty' ? 'browse-directory-search-empty' : 'browse-directory-search-last-page'
      }
    >
      <p className={styles.message}>
        {t(variant === 'empty' ? 'directory_no_results' : 'directory_last_page')}
      </p>
      <Button href={browseGlobalSearchPath(handoff.query, handoff.medium)} variant="secondary">
        {t('search_global')}
      </Button>
    </div>
  );
}
