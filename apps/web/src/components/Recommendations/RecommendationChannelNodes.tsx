'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import { formatDateAbbrev } from '@podverse/helpers';
import type { MoreButtonMenuItem } from '@podverse/ui';
import { MoreButton, SkeletonFlashImage } from '@podverse/ui';

import { IMAGES } from '../../constants/images';
import { listItemImageCandidates } from '../../utils/image/listItemImageCandidates';
import { renderDividedRows } from '../List/renderDividedRows';

import listStyles from '../../styles/components/Common/List/ListNodes.module.scss';
import rowStyles from '../../styles/components/Common/List/Podcasts/ListPodcastRow.module.scss';
import styles from '../../styles/components/Recommendations/RecommendationChannelNodes.module.scss';

export type RecommendationChannelListItem = {
  href: string;
  id: string;
  imageCandidates: string[];
  lastPubDate?: Date | string | null;
  subtitle?: string | null;
  title: string;
};

type RecommendationChannelNodesProps = {
  items: RecommendationChannelListItem[];
  onHide?: (channelIdText: string) => void;
};

export const RecommendationChannelNodes: React.FC<RecommendationChannelNodesProps> = ({
  items,
  onHide,
}) => {
  return (
    <div className={listStyles.listTight}>
      {renderDividedRows(
        items,
        (item) => item.id,
        (item) => (
          <RecommendationChannelRow item={item} onHide={onHide} />
        )
      )}
    </div>
  );
};

function useHideMenuItems(
  item: RecommendationChannelListItem,
  onHide: ((channelIdText: string) => void) | undefined
): MoreButtonMenuItem[] {
  const t = useTranslations('features.recommendations');
  return useMemo(
    () => [
      {
        label: t('hide'),
        onClick: () => {
          onHide?.(item.id);
        },
      },
    ],
    [item.id, onHide, t]
  );
}

const RecommendationChannelRow: React.FC<{
  item: RecommendationChannelListItem;
  onHide?: (channelIdText: string) => void;
}> = ({ item, onHide }) => {
  const tMedia = useTranslations('media');
  const locale = useLocale();
  const moreButtonMenuItems = useHideMenuItems(item, onHide);
  const subtitle = item.subtitle?.trim() || null;

  return (
    <div className={styles.row}>
      <Link href={item.href} className={rowStyles.link}>
        <div className={`${rowStyles.listItem} ${styles.listItem}`}>
          <div className={rowStyles.artwork}>
            <SkeletonFlashImage
              candidates={listItemImageCandidates(item)}
              alt={item.title || tMedia('podcast.podcast_image')}
              width={IMAGES.LIST.PODCASTS.SIZE}
              height={IMAGES.LIST.PODCASTS.SIZE}
              className={rowStyles.image}
            />
          </div>
          <div className={rowStyles.content}>
            <h3 className={rowStyles.title}>{item.title}</h3>
            {subtitle ? <span className={rowStyles.lastPubDate}>{subtitle}</span> : null}
            {!subtitle && item.lastPubDate ? (
              <span className={rowStyles.lastPubDate}>
                {formatDateAbbrev(item.lastPubDate, locale)}
              </span>
            ) : null}
          </div>
        </div>
      </Link>
      {onHide !== undefined ? (
        <MoreButton ariaLabel={tMedia('more_options')} moreButtonMenuItems={moreButtonMenuItems} />
      ) : null}
    </div>
  );
};
