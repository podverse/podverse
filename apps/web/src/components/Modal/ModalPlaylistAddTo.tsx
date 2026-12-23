'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import React from 'react';
import { FaPenToSquare } from 'react-icons/fa6';

import type { QueryParamsQueueMedium } from '@podverse/helpers';
import type { AddByRSSResourceData, DTOPlaylist } from '@podverse/helpers';
import {
  getAddByRSSHashIdsForResourceData,
  getQueryParamFromQueueMediumId,
  getQueueMediumIdForChannelMediumId,
  isPlaylistResourceAlreadyPresent,
  MediumEnum,
} from '@podverse/helpers';
import { getTotalPages } from '@podverse/helpers';
import type { ReqPlaylistPrivateContainsParams } from '@podverse/helpers-requests';
import {
  ButtonTabs,
  CallToActionMessage,
  EmptyStateText,
  FormStack,
  IconButton,
  LoadingSpinner,
  Modal,
} from '@podverse/ui';

import { MEDIUM } from '../../constants/medium';
import { ROUTES } from '../../constants/routes';
import { useAccount } from '../../contexts/Account';
import type { ModalPlaylistAddToState } from '../../contexts/Modals';
import { useModals } from '../../contexts/Modals';
import { getApiRequestService } from '../../factories/apiRequestService';
import { useMembershipGate } from '../../hooks/useMembershipGate';
import { useSkipInitialEffect } from '../../hooks/useSkipInitialEffect';
import { ListPlaylists } from '../List/Playlists/ListPlaylists';
import { MediaHeaderMini } from '../MediaHeaderMini/MediaHeaderMini';
import { showToast } from '../Toast/Toast';

import styles from '../../styles/components/Modal/ModalPlaylistAddTo.module.scss';

type FilterParams = {
  medium: QueryParamsQueueMedium | null;
  page: number;
};

function containsParams(modal: ModalPlaylistAddToState): ReqPlaylistPrivateContainsParams | null {
  if (modal.addByRSSResourceData) {
    return { add_by_rss_resource_data: modal.addByRSSResourceData };
  }
  if (modal.clip) {
    return { clip_id_text: modal.clip.id_text };
  }
  if (modal.item_soundbite) {
    return { item_soundbite_id_text: modal.item_soundbite.id_text };
  }
  if (modal.item) {
    return { item_id_text: modal.item.id_text };
  }
  return null;
}

function withMembership(
  playlists: DTOPlaylist[],
  playlistIdText: string,
  itemCount: number
): DTOPlaylist[] {
  return playlists.map((playlist) =>
    playlist.id_text === playlistIdText ? { ...playlist, item_count: itemCount } : playlist
  );
}

function isNotFound(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('response' in error)) {
    return false;
  }
  const response = error.response;
  return typeof response === 'object' && response !== null && 'status' in response
    ? response.status === 404
    : false;
}

async function addResource(
  api: ReturnType<typeof getApiRequestService>,
  playlistIdText: string,
  modal: ModalPlaylistAddToState
): Promise<void> {
  if (modal.addByRSSResourceData) {
    await api.reqPlaylistResourceItemAddByRSSAddFirst(playlistIdText, {
      add_by_rss_resource_data: modal.addByRSSResourceData,
    });
    return;
  }
  if (modal.clip) {
    await api.reqPlaylistResourceClipAddFirst(playlistIdText, modal.clip.id_text);
    return;
  }
  if (modal.item_soundbite) {
    await api.reqPlaylistResourceItemSoundbiteAddFirst(
      playlistIdText,
      modal.item_soundbite.id_text
    );
    return;
  }
  if (modal.item) {
    await api.reqPlaylistResourceItemAddFirst(playlistIdText, modal.item.id_text);
  }
}

async function removeAddByRss(
  api: ReturnType<typeof getApiRequestService>,
  playlistIdText: string,
  resourceData: AddByRSSResourceData
): Promise<void> {
  const hashes = getAddByRSSHashIdsForResourceData(resourceData);
  let lastError: unknown;
  for (const hash of hashes) {
    try {
      await api.reqPlaylistResourceItemAddByRSSDelete(playlistIdText, hash);
      return;
    } catch (error) {
      if (!isNotFound(error)) {
        throw error;
      }
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Playlist remove failed');
}

async function removeResource(
  api: ReturnType<typeof getApiRequestService>,
  playlistIdText: string,
  modal: ModalPlaylistAddToState
): Promise<void> {
  if (modal.addByRSSResourceData) {
    await removeAddByRss(api, playlistIdText, modal.addByRSSResourceData);
    return;
  }
  if (modal.clip) {
    await api.reqPlaylistResourceClipDelete(playlistIdText, modal.clip.id_text);
    return;
  }
  if (modal.item_soundbite) {
    await api.reqPlaylistResourceItemSoundbiteDelete(playlistIdText, modal.item_soundbite.id_text);
    return;
  }
  if (modal.item) {
    await api.reqPlaylistResourceItemDelete(playlistIdText, modal.item.id_text);
  }
}

const getCurrentMediumId = (
  filterParams: FilterParams,
  modalPlaylistAddTo: ModalPlaylistAddToState
) => {
  const mediumFromChannel = modalPlaylistAddTo?.channel?.medium_id ?? null;
  const mediumFromAddByRSS = modalPlaylistAddTo?.addByRSSResourceData?.medium_id ?? null;
  return (
    filterParams.medium ||
    getQueryParamFromQueueMediumId(mediumFromChannel ?? mediumFromAddByRSS) ||
    getQueryParamFromQueueMediumId(MediumEnum.AV)
  );
};

export const ModalPlaylistAddTo: React.FC = () => {
  const apiRequestService = getApiRequestService();
  const tFeatures = useTranslations('features');
  const tMedia = useTranslations('media');
  const tInstructions = useTranslations('instructions');
  const tAuthentication = useTranslations('authentication');
  const tMisc = useTranslations('misc');
  const header = tFeatures('playlist.add_to_playlist');
  const { modalPlaylistAddTo, setModalPlaylistAddTo, setModalAuthLogin } = useModals();
  const router = useRouter();
  const [playlists, setPlaylists] = React.useState<DTOPlaylist[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [containedIds, setContainedIds] = React.useState<ReadonlySet<string>>(new Set());
  const [busyIds, setBusyIds] = React.useState<ReadonlySet<string>>(new Set());
  const busyRef = React.useRef<Set<string>>(new Set());
  const [totalPages, setTotalPages] = React.useState(0);
  const { loggedInAccount } = useAccount();
  const { blockUnlessMember, tryHandleMembershipGateError } = useMembershipGate();

  const [filterParams, setFilterParams] = React.useState<FilterParams>({
    medium: null,
    page: 1,
  });

  const fetchPlaylists = async (page: number, medium: QueryParamsQueueMedium) => {
    const response = await apiRequestService.reqPlaylistGetMany({
      page,
      type: 'private',
      sort: 'a_z',
      medium,
      range: null,
    });
    return {
      playlists: response.data,
      totalPages: getTotalPages(
        response.meta?.count,
        response.meta?.limit,
        response.data.length,
        page
      ),
    };
  };

  useSkipInitialEffect(() => {
    const handleFetch = async () => {
      setIsLoading(true);
      try {
        const params = containsParams(modalPlaylistAddTo);
        const medium = getCurrentMediumId(filterParams, modalPlaylistAddTo);
        const listPromise = fetchPlaylists(1, medium);
        const containsPromise =
          params === null
            ? Promise.resolve({ playlist_id_texts: [] })
            : apiRequestService.reqPlaylistPrivateContains(params);
        const [{ playlists, totalPages }, contains] = await Promise.all([
          listPromise,
          containsPromise,
        ]);
        setPlaylists(playlists);
        setContainedIds(new Set(contains.playlist_id_texts));
        setTotalPages(totalPages);
      } finally {
        setIsLoading(false);
      }
    };

    if (
      loggedInAccount &&
      (modalPlaylistAddTo.channel || modalPlaylistAddTo.addByRSSResourceData)
    ) {
      void handleFetch();
    }
  }, [modalPlaylistAddTo.channel, modalPlaylistAddTo.addByRSSResourceData]);

  useSkipInitialEffect(() => {
    const handleFetch = async () => {
      setIsLoading(true);
      try {
        const { playlists, totalPages } = await fetchPlaylists(
          filterParams.page,
          getCurrentMediumId(filterParams, modalPlaylistAddTo)
        );
        setPlaylists(playlists);
        setTotalPages(totalPages);
      } finally {
        setIsLoading(false);
      }
    };

    if (
      loggedInAccount &&
      (modalPlaylistAddTo.channel || modalPlaylistAddTo.addByRSSResourceData)
    ) {
      void handleFetch();
    }
  }, [filterParams]);

  const clearModalPlaylistAddTo = () => {
    setModalPlaylistAddTo({
      channel: null,
      item: null,
      clip: null,
      item_soundbite: null,
      addByRSSResourceData: null,
      addByRSSHashId: null,
    });
    setFilterParams({ medium: null, page: 1 });
    setContainedIds(new Set());
    setBusyIds(new Set());
    setPlaylists([]);
    setIsLoading(false);
  };

  const mediumIdForTabs =
    modalPlaylistAddTo?.channel?.medium_id ??
    modalPlaylistAddTo?.addByRSSResourceData?.medium_id ??
    null;
  const buttonTabs = MEDIUM.buttonTabs(
    getQueueMediumIdForChannelMediumId(mediumIdForTabs ?? undefined) ?? MediumEnum.AV,
    tMedia,
    (mediumId: number) =>
      setFilterParams({ medium: getQueryParamFromQueueMediumId(mediumId), page: 1 })
  );

  const onClick = async (playlist: DTOPlaylist) => {
    if (busyRef.current.has(playlist.id_text) || containsParams(modalPlaylistAddTo) === null) {
      return;
    }
    if (!containedIds.has(playlist.id_text) && blockUnlessMember()) {
      return;
    }
    busyRef.current.add(playlist.id_text);
    const contained = containedIds.has(playlist.id_text);
    const nextCount = Math.max(0, playlist.item_count + (contained ? -1 : 1));
    const previousCount = playlist.item_count;
    setBusyIds((current) => new Set(current).add(playlist.id_text));
    setPlaylists((current) => withMembership(current, playlist.id_text, nextCount));
    setContainedIds((current) => {
      const updated = new Set(current);
      if (contained) {
        updated.delete(playlist.id_text);
      } else {
        updated.add(playlist.id_text);
      }
      return updated;
    });

    try {
      if (contained) {
        await removeResource(apiRequestService, playlist.id_text, modalPlaylistAddTo);
        showToast(tFeatures('playlist.removed_from_playlist'), 'success');
      } else {
        await addResource(apiRequestService, playlist.id_text, modalPlaylistAddTo);
        showToast(tFeatures('playlist.added_to_playlist'), 'success');
      }
    } catch (error) {
      if (!contained && isPlaylistResourceAlreadyPresent(error)) {
        showToast(tFeatures('playlist.added_to_playlist'), 'success');
        return;
      }
      setPlaylists((current) => withMembership(current, playlist.id_text, previousCount));
      setContainedIds((current) => {
        const updated = new Set(current);
        if (contained) {
          updated.add(playlist.id_text);
        } else {
          updated.delete(playlist.id_text);
        }
        return updated;
      });
      if (tryHandleMembershipGateError(error)) {
        clearModalPlaylistAddTo();
      } else {
        showToast(
          contained ? tFeatures('playlist.remove_error') : tFeatures('playlist.add_error'),
          'error'
        );
      }
    } finally {
      busyRef.current.delete(playlist.id_text);
      setBusyIds((current) => {
        const updated = new Set(current);
        updated.delete(playlist.id_text);
        return updated;
      });
    }
  };

  const hasNoPlaylists = loggedInAccount && !isLoading && playlists.length === 0;

  const onCreatePlaylist = () => {
    clearModalPlaylistAddTo();
    router.push(`${ROUTES.PLAYLIST}/create`);
  };

  const isOpen =
    !!modalPlaylistAddTo.addByRSSResourceData ||
    !!(
      modalPlaylistAddTo.channel &&
      (modalPlaylistAddTo.item || modalPlaylistAddTo.clip || modalPlaylistAddTo.item_soundbite)
    );

  if (!modalPlaylistAddTo.channel && !modalPlaylistAddTo.addByRSSResourceData) {
    return null;
  }

  const addByRSSTitle = modalPlaylistAddTo.addByRSSResourceData?.title ?? null;

  const createPlaylistAction = loggedInAccount ? (
    <IconButton
      aria-label={tFeatures('playlist.create_playlist')}
      appearance="control"
      onClick={onCreatePlaylist}
      testId="add-to-playlist-create"
      title={tFeatures('playlist.create_playlist')}
    >
      <FaPenToSquare aria-hidden />
    </IconButton>
  ) : undefined;

  return (
    <Modal
      isOpen={isOpen}
      onClose={clearModalPlaylistAddTo}
      closeButtonAriaLabel={tMisc('close_modal')}
      header={header}
      headerAction={createPlaylistAction}
      ariaLabel={header}
    >
      {!loggedInAccount && (
        <CallToActionMessage
          layout="modal"
          message={tAuthentication('login_required')}
          buttonLabel={tAuthentication('login')}
          onButtonClick={() => {
            setModalPlaylistAddTo({
              channel: null,
              item: null,
              clip: null,
              item_soundbite: null,
              addByRSSResourceData: null,
              addByRSSHashId: null,
            });
            setModalAuthLogin({ isOpen: true });
          }}
        />
      )}
      {loggedInAccount && (
        <FormStack>
          {modalPlaylistAddTo.addByRSSResourceData ? (
            addByRSSTitle ? (
              <div className={styles.addByRSSTitle}>{addByRSSTitle}</div>
            ) : null
          ) : modalPlaylistAddTo.channel ? (
            <MediaHeaderMini
              channel={modalPlaylistAddTo.channel}
              item={modalPlaylistAddTo.item}
              item_soundbite={modalPlaylistAddTo.item_soundbite}
            />
          ) : null}
          <ButtonTabs
            buttonTabs={buttonTabs}
            selectedKey={getCurrentMediumId(filterParams, modalPlaylistAddTo)}
          />
          {isLoading ? (
            <div
              aria-live="polite"
              className={styles.loadingState}
              data-testid="add-to-playlist-loading"
              role="status"
            >
              <LoadingSpinner decorative size="medium" />
              <span>{tMisc('loading_your_content')}</span>
            </div>
          ) : hasNoPlaylists ? (
            <EmptyStateText data-testid="add-to-playlist-empty" role="status">
              {tInstructions('no_playlists_created')}
            </EmptyStateText>
          ) : (
            <ListPlaylists
              page={filterParams.page}
              setPage={(page: number) => setFilterParams({ ...filterParams, page })}
              playlists={playlists}
              totalPages={totalPages}
              showLoginMessage={false}
              onClick={onClick}
              containedPlaylistIdTexts={containedIds}
              busyPlaylistIdTexts={busyIds}
            />
          )}
        </FormStack>
      )}
    </Modal>
  );
};
