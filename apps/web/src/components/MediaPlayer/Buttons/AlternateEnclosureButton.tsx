'use client';

import { useTranslations } from 'next-intl';
import { FaVideo, FaWaveSquare } from 'react-icons/fa6';

import { playerSourceGlyph } from '@podverse/helpers';

import { useMediaPlayer } from '../../../contexts/MediaPlayer';
import { useModals } from '../../../contexts/Modals';

import styles from '../../../styles/components/MediaPlayer/Buttons/AlternateEnclosureButton.module.scss';

export const AlternateEnclosureButton = () => {
  const { mpItem, mpItemLabeledItemEnclosures } = useMediaPlayer();
  const { setModalSourceSelector } = useModals();
  const tMediaPlayer = useTranslations('media_player');

  if (mpItemLabeledItemEnclosures.length <= 1) {
    return null;
  }

  const onClick = () => {
    setModalSourceSelector({
      labeledItemEnclosures: mpItemLabeledItemEnclosures,
      actionType: 'load-in-player',
      itemTitle: mpItem?.title ?? null,
    });
  };

  const glyph = playerSourceGlyph(mpItemLabeledItemEnclosures.map((labeled) => labeled.enclosure));
  const Icon = glyph === 'video' ? FaVideo : FaWaveSquare;

  return (
    <button
      className={styles.alternateEnclosureButton}
      aria-label={tMediaPlayer('source.select_source')}
      data-glyph={glyph}
      data-testid="media-player-alternate-enclosure-button"
      onClick={onClick}
      type="button"
    >
      <Icon aria-hidden />
    </button>
  );
};
