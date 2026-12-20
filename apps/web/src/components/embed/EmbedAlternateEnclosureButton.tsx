'use client';

import { useTranslations } from 'next-intl';
import { FaVideo, FaWaveSquare } from 'react-icons/fa6';

import type { PlayerSourceGlyph } from '@podverse/helpers';

import styles from '../../styles/components/embed/EmbedAlternateEnclosureButton.module.scss';

type EmbedAlternateEnclosureButtonProps = {
  glyph: PlayerSourceGlyph;
  onOpen: () => void;
};

export function EmbedAlternateEnclosureButton({
  glyph,
  onOpen,
}: EmbedAlternateEnclosureButtonProps) {
  const tMedia = useTranslations('media');
  const Icon = glyph === 'video' ? FaVideo : FaWaveSquare;

  return (
    <button
      className={styles.alternateEnclosureButton}
      aria-label={tMedia('enclosure_modality.select_source')}
      data-glyph={glyph}
      data-testid="embed-player-alternate-enclosure-button"
      onClick={onOpen}
      type="button"
    >
      <Icon aria-hidden />
    </button>
  );
}
