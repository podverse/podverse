'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useRef } from 'react';

import { CallToActionMessage } from '@podverse/ui';

import { useModals } from '../../contexts/Modals';
import { checkBackNavFlag } from '../../contexts/Navigation';
import { useSkipInitialEffect } from '../../hooks/useSkipInitialEffect';
import { scrollMainToTop } from '../../utils/scroll';
import { Pagination } from '../Pagination/Pagination';

import styles from '../../styles/components/Common/List/Podcasts/ListPodcasts.module.scss';

type CoreChannelPageListProps = {
  page: number;
  setPage: (page: number) => void;
  totalPages: number;
  showSubscribeMessage: boolean;
  scrollTarget: readonly unknown[];
  listNodes: ReactNode;
};

export function CoreChannelPageList({
  page,
  setPage,
  totalPages,
  showSubscribeMessage,
  scrollTarget,
  listNodes,
}: CoreChannelPageListProps) {
  const tInstructions = useTranslations('instructions');
  const tAuthentication = useTranslations('authentication');
  const { setModalAuthLogin } = useModals();

  // Skip scroll on the first effect run when returning via back navigation.
  // Check synchronously during render to capture the flag before it's cleared
  const skipScrollOnceRef = useRef(checkBackNavFlag());

  useSkipInitialEffect(() => {
    // Skip scroll-to-top once if this is a back navigation
    if (skipScrollOnceRef.current) {
      skipScrollOnceRef.current = false;
      return;
    }
    scrollMainToTop();
  }, [scrollTarget]);

  const showCallToAction = showSubscribeMessage;
  const showPagination = !showSubscribeMessage;

  return (
    <>
      {showCallToAction && (
        <CallToActionMessage
          message={tInstructions('login_for_subscriptions')}
          buttonLabel={tAuthentication('login')}
          onButtonClick={() => setModalAuthLogin({ isOpen: true })}
        />
      )}
      {showPagination && (
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          setPage={setPage}
          paginationControlsClassName={styles.paginationControls}
        >
          {listNodes}
        </Pagination>
      )}
    </>
  );
}
