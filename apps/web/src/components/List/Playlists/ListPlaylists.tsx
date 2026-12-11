'use client';

import { useTranslations } from 'next-intl';
import React, { useRef } from 'react';

import type { DTOPlaylist } from '@podverse/helpers';
import type { QueryParamsPlaylistsType } from '@podverse/helpers-requests';
import { CallToActionMessage } from '@podverse/ui';

import { useModals } from '../../../contexts/Modals';
import { checkBackNavFlag } from '../../../contexts/Navigation';
import { useSkipInitialEffect } from '../../../hooks/useSkipInitialEffect';
import { scrollMainToTop } from '../../../utils/scroll';
import { Pagination } from '../../Pagination/Pagination';
import { ListPlaylistRow } from './ListPlaylistRow';

import styles from '../../../styles/components/List/Playlists/ListPlaylists.module.scss';

type Props = {
  page: number;
  setPage: (page: number) => void;
  playlists: DTOPlaylist[];
  totalPages: number;
  showLoginMessage: boolean;
  type?: QueryParamsPlaylistsType;
  showCreator?: boolean;
  onClick?: (playlist: DTOPlaylist) => void;
  containedPlaylistIdTexts?: ReadonlySet<string>;
  busyPlaylistIdTexts?: ReadonlySet<string>;
};

export const ListPlaylists: React.FC<Props> = ({
  page,
  setPage,
  playlists,
  totalPages,
  showLoginMessage,
  showCreator,
  onClick,
  containedPlaylistIdTexts,
  busyPlaylistIdTexts,
}) => {
  const tInstructions = useTranslations('instructions');
  const tAuthentication = useTranslations('authentication');
  const { setModalAuthLogin } = useModals();

  // Skip scroll on the first effect run when returning via back navigation.
  const skipScrollOnceRef = useRef(checkBackNavFlag());

  useSkipInitialEffect(() => {
    // Skip scroll-to-top once if this is a back navigation
    if (skipScrollOnceRef.current) {
      skipScrollOnceRef.current = false;
      return;
    }
    scrollMainToTop();
  }, [playlists]);

  const showCallToAction = showLoginMessage;
  const showPagination = !showLoginMessage;

  return (
    <>
      {showCallToAction && (
        <CallToActionMessage
          message={tInstructions('login_for_playlists')}
          buttonLabel={tAuthentication('login')}
          onButtonClick={() => setModalAuthLogin({ isOpen: true })}
        />
      )}
      {showPagination && (
        <div className={styles.listWrapper}>
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            setPage={setPage}
            paginationControlsClassName={styles.paginationControls}
          >
            {playlists.map((playlist) => (
              <ListPlaylistRow
                key={playlist.id_text}
                playlist={playlist}
                showCreator={showCreator}
                onClick={onClick ? () => onClick(playlist) : undefined}
                contained={containedPlaylistIdTexts?.has(playlist.id_text)}
                busy={busyPlaylistIdTexts?.has(playlist.id_text)}
              />
            ))}
          </Pagination>
        </div>
      )}
    </>
  );
};
