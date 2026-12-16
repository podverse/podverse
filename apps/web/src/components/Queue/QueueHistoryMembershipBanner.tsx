'use client';

import { useTranslations } from 'next-intl';

import { Banner } from '@podverse/ui';

import styles from './QueueHistoryMembershipBanner.module.scss';

type QueueHistoryMembershipBannerProps = {
  testID: string;
};

export function QueueHistoryMembershipBanner({ testID }: QueueHistoryMembershipBannerProps) {
  const tQueue = useTranslations('features.queue');

  return (
    <div className={styles.banner} data-testid={testID}>
      <Banner message={tQueue('membership_banner')} role="status" variant="warning" />
    </div>
  );
}
