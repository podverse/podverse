'use client';

import { useTranslations } from 'next-intl';
import React from 'react';

import type { DTOPlaylist } from '@podverse/helpers';
import { formatPlaylistTagLine } from '@podverse/helpers';

import { ROUTES } from '../../../constants/routes';
import { Link } from '../../Link/Link';

import styles from '../../../styles/components/List/Playlists/ListPlaylistRow.module.scss';

interface Props {
  playlist: DTOPlaylist;
  showCreator?: boolean;
  onClick?: () => void;
  /** When set, the row is a toggle for whether the resource is already in the playlist. */
  contained?: boolean;
  busy?: boolean;
}

export const ListPlaylistRow: React.FC<Props> = ({
  playlist,
  showCreator,
  onClick,
  contained,
  busy,
}) => {
  const tMisc = useTranslations('misc');
  const tFeatures = useTranslations('features');
  const url = `${ROUTES.PLAYLIST}/${playlist.id_text}`;
  const creator = playlist?.account?.account_profile?.display_name || tMisc('anonymous');
  const tagLine = formatPlaylistTagLine(playlist.tags);

  return (
    <Link
      href={!onClick ? url : undefined}
      className={styles.link}
      onClick={onClick}
      aria-pressed={contained}
      disabled={busy}
    >
      <div className={styles.listItem}>
        <div className={styles.content}>
          <div className={styles.title}>{playlist.title}</div>
          <div className={styles.subtitleWrapper}>
            <span>{tFeatures('playlist.item_count', { count: playlist.item_count })}</span>
            {playlist.description && (
              <>
                <span> – </span>
                <span>{playlist.description}</span>
              </>
            )}
          </div>
          {showCreator && <div className={styles.creator}>{creator}</div>}
          {tagLine !== null ? (
            <div className={styles.tags} data-testid={`playlist-row-tags-${playlist.id_text}`}>
              {tagLine}
            </div>
          ) : null}
        </div>
        {contained === true ? (
          <span
            aria-hidden="true"
            className={styles.check}
            data-testid={`playlist-row-check-${playlist.id_text}`}
          >
            ✓
          </span>
        ) : null}
      </div>
    </Link>
  );
};
