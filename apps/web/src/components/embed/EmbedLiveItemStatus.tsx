'use client';

import { useTranslations } from 'next-intl';

import styles from '../../styles/components/embed/EmbedLiveItemStatus.module.scss';

export function EmbedLiveItemStatus() {
  const tMedia = useTranslations('media');

  return (
    <span className={styles.button} data-testid="embed-live-item-status">
      {tMedia('livestream.live')}
    </span>
  );
}
