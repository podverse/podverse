'use client';

import { useTranslations } from 'next-intl';

import { LoadingSpinner } from '@podverse/ui';

import styles from '../../styles/components/LoadingSpinner/WebListLoadingSpinner.module.scss';

type WebListLoadingSpinnerProps = {
  isLoading: boolean;
};

/**
 * Spinner in the list region while a subscribed mix is still unread. Chips and filters stay
 * on screen; the rows wait until the finished list can paint once.
 */
export function WebListLoadingSpinner({ isLoading }: WebListLoadingSpinnerProps) {
  const t = useTranslations('misc');
  if (!isLoading) {
    return null;
  }
  return (
    <div className={styles.listLoading} data-testid="subscribed-list-loading">
      <LoadingSpinner ariaLabel={t('loading')} size="large" />
    </div>
  );
}
