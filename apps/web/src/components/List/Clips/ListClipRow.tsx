'use client';

import type { DraggableProvidedDragHandleProps } from '@hello-pangea/dnd';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import React from 'react';

import type { DTOChannel, DTOClip, DTOItem, EnclosureSelectedParams } from '@podverse/helpers';
import {
  getQueueForMedium,
  isRemovedSource,
  mergeDTOItemThenChannelImageCandidates,
} from '@podverse/helpers';
import { getShuffleHash } from '@podverse/helpers-requests';
import type { MoreButtonMenuItem } from '@podverse/ui';
import { ImagesPerView } from '@podverse/ui';

import { IMAGES } from '../../../constants/images';
import { ROUTES } from '../../../constants/routes';
import { useAccount } from '../../../contexts/Account';
import { useAutoQueue } from '../../../contexts/AutoQueue';
import { useMediaPlayer } from '../../../contexts/MediaPlayer';
import { useModals } from '../../../contexts/Modals';
import { useQueues } from '../../../contexts/Queue';
import { useQueueResourcesAbridgedIndex } from '../../../contexts/QueueResourcesAbridgedIndex';
import { getApiRequestService } from '../../../factories/apiRequestService';
import { useMediaPlayerResourceUpdate } from '../../../hooks/useMediaPlayerResourceUpdate';
import { useQueueAddWithGate } from '../../../hooks/useQueueAddWithGate';
import { playbackTargetFromStandardLoad } from '../../../lib/playback';
import { isQueueResourcePlayed } from '../../../lib/queue/queueResourcePlayed';
import { ItemRowMoreActions } from '../../Media/ItemRowMoreActions';
import { PlayButtonRow } from '../../MediaPlayer/Buttons/PlayButtonRow';
import { ReadableDate } from '../../Time/ReadableDate';
import { ReadableTimeRange } from '../../Time/ReadableTimeRange';
import { showToast, showToastPromise } from '../../Toast/Toast';
import { ListReorderHandle } from '../ListReorderHandle';
import type { ListEpisodeRowLike } from '../Podcasts/Episodes/ListEpisodeRow';

import styles from '../../../styles/components/List/Clips/ListClipRow.module.scss';

interface Props {
  channel?: DTOChannel | null;
  item?: DTOItem | null;
  clip: DTOClip;
  showChannelInfo?: boolean;
  showItemInfo?: boolean;
  isEditModeQueue?: boolean;
  showHistoryRemove?: boolean;
  removeFromQueue?: () => void;
  isEditModePlaylist?: boolean;
  removeFromPlaylist?: () => void;
  playlist_id_text: string | null;
  dragHandleProps?: DraggableProvidedDragHandleProps | null;
  onPlayAndRemove?: () => void;
  /** Queue Now Playing is informational: no row click, detail link, or play/pause control. */
  isNowPlayingQueueRow?: boolean;
  likeRow?: ListEpisodeRowLike;
}

export const ListClipRow: React.FC<Props> = ({
  channel,
  isEditModeQueue,
  showHistoryRemove = false,
  item,
  clip,
  showChannelInfo,
  showItemInfo,
  removeFromQueue,
  isEditModePlaylist,
  removeFromPlaylist,
  playlist_id_text,
  dragHandleProps,
  onPlayAndRemove,
  isNowPlayingQueueRow = false,
  likeRow,
}) => {
  const apiRequestService = getApiRequestService();
  const { runQueueAdd } = useQueueAddWithGate();
  const url = `${ROUTES.CLIP}/${clip.id_text}`;

  channel = clip.item?.channel || item?.channel || channel || null;
  item = clip.item || item || null;

  const channel_images = channel?.channel_images;
  const item_images = item?.item_images;

  const clipArtworkCandidates = mergeDTOItemThenChannelImageCandidates(
    item_images,
    channel_images,
    IMAGES.LIST.CLIPS.SIZE_FIND_TARGET,
    'lesser'
  );

  const tFeatures = useTranslations('features');
  const tAuthentication = useTranslations('authentication');
  const tInfo = useTranslations('info');
  const tMedia = useTranslations('media');
  const tMediaPlayer = useTranslations('media_player');
  const tMisc = useTranslations('misc');
  const sourceRemoved = isRemovedSource(clip);
  const snapshotTitles = [
    clip.removed_source?.item_title,
    clip.removed_source?.channel_title,
  ].filter((part): part is string => typeof part === 'string' && part.length > 0);
  const { mpClip, mpIsPlaying, setMPIsPlaying } = useMediaPlayer();
  const { loggedInAccount } = useAccount();
  const { setModalPlaylistAddTo, setModalLoginRequired } = useModals();
  const { queues } = useQueues();
  const mediaPlayerResourceUpdate = useMediaPlayerResourceUpdate();
  const { autoQueueConfig } = useAutoQueue();
  const { queueResourcesAbridgedIndex } = useQueueResourcesAbridgedIndex();

  const clipTitle = clip.title || tMisc('untitled');
  const itemTitle = item?.title || tMisc('untitled');
  const itemPubDate = item?.pub_date;
  const channelTitle = channel?.title || tMisc('untitled');

  const isActiveItem = clip.id_text === mpClip?.id_text;

  const loadItem = (
    enclosureSelectedParams: EnclosureSelectedParams | 'use-active-item-or-default'
  ) => {
    if (!channel || !item) {
      return;
    }
    mediaPlayerResourceUpdate({
      target: playbackTargetFromStandardLoad({
        channel,
        clip,
        item,
        itemChapter: null,
        itemSoundbite: null,
        musicIntent: 'explicit_play',
      }),
      itemChapterShouldSeek: false,
      isPlaying: true,
      shouldPlay: true,
      skipMoveNowPlayingToHistory: false,
      enclosureSelectedParams,
      newAutoQueueConfig: {
        playlist_id_text,
        disabled: false,
        random: autoQueueConfig.random,
        repeat: autoQueueConfig.repeat,
        nextPage: 1,
        shuffleHash: getShuffleHash(),
      },
      autoQueueShouldClear: true,
    });
  };

  const playButtonOnClick = () => {
    if (isActiveItem) {
      setMPIsPlaying(!mpIsPlaying);
    } else {
      loadItem('use-active-item-or-default');
    }
  };

  const addToQueueNextOnClick = async () => {
    if (!loggedInAccount) {
      setModalLoginRequired({
        title: null,
        message: tAuthentication('login_required'),
      });
      return;
    }

    if (channel) {
      const queue = getQueueForMedium(queues, channel.medium_id);
      if (queue) {
        void runQueueAdd(
          () => apiRequestService.reqQueueResourceClipAddNext(queue.id_text, clip.id_text),
          {
            success: tFeatures('queue.added_to_queue'),
            error: tFeatures('queue.add_error'),
          }
        );
      }
    }
  };

  const addToQueueLastOnClick = async () => {
    if (!loggedInAccount) {
      setModalLoginRequired({
        title: null,
        message: tAuthentication('login_required'),
      });
      return;
    }

    if (channel) {
      const queue = getQueueForMedium(queues, channel.medium_id);
      if (queue) {
        void runQueueAdd(
          () => apiRequestService.reqQueueResourceClipAddLast(queue.id_text, clip.id_text),
          {
            success: tFeatures('queue.added_to_queue'),
            error: tFeatures('queue.add_error'),
          }
        );
      }
    }
  };

  const addToPlaylistOnClick = () => {
    if (!loggedInAccount) {
      setModalLoginRequired({
        title: null,
        message: tAuthentication('login_required'),
      });
      return;
    }

    setModalPlaylistAddTo({
      channel: channel || clip.item?.channel || null,
      item: item ?? null,
      clip: clip,
      item_soundbite: null,
    });
  };

  const removeFromQueueOnClick = async () => {
    if (channel) {
      const queue = getQueueForMedium(queues, channel.medium_id);
      async function handler() {
        if (queue) {
          await apiRequestService.reqQueueResourceClipDelete(queue.id_text, clip.id_text);
          removeFromQueue?.();
        }
      }
      showToastPromise(handler, {
        success: tFeatures('queue.removed_from_queue'),
        error: tFeatures('queue.remove_error'),
      });
    }
  };

  const removeFromHistoryOnClick = async () => {
    if (!channel) {
      return;
    }
    const queue = getQueueForMedium(queues, channel.medium_id);
    if (!queue) {
      return;
    }
    try {
      await apiRequestService.reqQueueResourceClipDelete(queue.id_text, clip.id_text);
      removeFromQueue?.();
    } catch {
      showToast(tFeatures('queue.remove_error'), 'error');
    }
  };

  const removeFromPlaylistOnClick = async () => {
    async function handler() {
      if (playlist_id_text) {
        await apiRequestService.reqPlaylistResourceClipDelete(playlist_id_text, clip.id_text);
        removeFromPlaylist?.();
      }
    }

    showToastPromise(handler, {
      success: tFeatures('playlist.removed_from_playlist'),
      error: tFeatures('playlist.remove_error'),
    });
  };

  const onLikeFromMenu = () => {
    if (!loggedInAccount) {
      setModalLoginRequired({
        title: null,
        message: tAuthentication('login_required'),
      });
      return;
    }
    likeRow?.onToggle();
  };

  const moreButtonMenuItems: MoreButtonMenuItem[] = [];

  if (isEditModePlaylist) {
    moreButtonMenuItems.push({
      label: tFeatures('playlist.remove_from_playlist'),
      onClick: removeFromPlaylistOnClick,
      variant: 'danger',
    });
  } else if (!sourceRemoved) {
    moreButtonMenuItems.push(
      {
        label: tMediaPlayer('play'),
        onClick: () => alert(tMediaPlayer('play')),
      },
      {
        label: tFeatures('queue.queue_next'),
        onClick: addToQueueNextOnClick,
      },
      {
        label: tFeatures('queue.queue_last'),
        onClick: addToQueueLastOnClick,
      },
      {
        label: tFeatures('playlist.add_to_playlist'),
        onClick: addToPlaylistOnClick,
      },
      ...(likeRow
        ? [
            {
              label: likeRow.isLiked
                ? tFeatures('playlist.remove_from_liked')
                : tFeatures('playlist.add_to_liked'),
              onClick: onLikeFromMenu,
            } satisfies MoreButtonMenuItem,
          ]
        : [])
    );
  }

  if (isEditModeQueue) {
    moreButtonMenuItems.push({
      label: tFeatures('queue.remove_from_queue'),
      onClick: removeFromQueueOnClick,
      variant: 'danger',
    });
  }

  if (showHistoryRemove && !isEditModeQueue && !isEditModePlaylist) {
    moreButtonMenuItems.push({
      label: tFeatures('history.remove_from_history'),
      onClick: () => {
        void removeFromHistoryOnClick();
      },
      variant: 'danger',
    });
  }

  if (isEditModePlaylist) {
    // Menu already limited to remove-from-playlist in edit mode.
  }

  if (!isEditModePlaylist && loggedInAccount?.id_text === clip.account?.id_text) {
    moreButtonMenuItems.push({
      label: tFeatures('clip.edit_clip'),
      onClick: () => {
        window.location.href = `${ROUTES.CLIP}/edit/${clip.id_text}`;
      },
    });
  }

  const titleBlock = (
    <div className={styles.topSection}>
      {sourceRemoved ? (
        snapshotTitles.length > 0 ? (
          <div className={styles.subtitle}>{snapshotTitles.join(' • ')}</div>
        ) : null
      ) : (
        (showChannelInfo || showItemInfo) && (
          <div className={styles.subtitle}>
            {showChannelInfo && channelTitle}
            {showChannelInfo && showItemInfo && ' • '}
            {showItemInfo && itemTitle}
          </div>
        )
      )}
      <h3 className={styles.clipTitle}>{clipTitle}</h3>
    </div>
  );

  return (
    <div className={styles.row} data-removed-source={sourceRemoved ? 'true' : undefined}>
      {(isEditModeQueue || isEditModePlaylist) &&
        dragHandleProps !== null &&
        dragHandleProps !== undefined && (
          <ListReorderHandle className={styles.editingButtons} dragHandleProps={dragHandleProps} />
        )}
      <ImagesPerView
        candidates={sourceRemoved ? [] : clipArtworkCandidates}
        alt={sourceRemoved ? clipTitle : itemTitle || tMedia('podcast.episode_image')}
        widthDesktop={IMAGES.LIST.CLIPS.SIZE}
        heightDesktop={IMAGES.LIST.CLIPS.SIZE}
        widthMobile={IMAGES.LIST.CLIPS.SIZE}
        heightMobile={IMAGES.LIST.CLIPS.SIZE}
        classNameDesktop={styles.image}
        classNameMobile={styles.imageMobile}
        href={sourceRemoved || isNowPlayingQueueRow || onPlayAndRemove ? undefined : url}
        onClick={sourceRemoved || isNowPlayingQueueRow ? undefined : onPlayAndRemove}
      />
      <div className={styles.content}>
        {sourceRemoved || isNowPlayingQueueRow ? (
          titleBlock
        ) : onPlayAndRemove ? (
          <button type="button" className={styles.clickableTopSection} onClick={onPlayAndRemove}>
            {titleBlock}
          </button>
        ) : (
          <Link href={url}>{titleBlock}</Link>
        )}
        <div className={styles.bottomSection}>
          <div className={styles.bottomSectionStart}>
            {sourceRemoved ? (
              <>
                <ItemRowMoreActions
                  enclosures={[]}
                  itemTitle={clipTitle}
                  ariaLabel={tMedia('more_options')}
                  moreButtonMenuItems={moreButtonMenuItems}
                />
                <div className={styles.timeSection}>{tInfo('removed.content_removed')}</div>
              </>
            ) : (
              <>
                <PlayButtonRow
                  clip={clip}
                  completed={isQueueResourcePlayed(queueResourcesAbridgedIndex, {
                    id: clip.id,
                    kind: 'clip',
                  })}
                  item={item ?? null}
                  onClick={onPlayAndRemove ?? playButtonOnClick}
                  showPlayButton={!isNowPlayingQueueRow}
                  afterPlay={
                    <ItemRowMoreActions
                      enclosures={item?.item_enclosures ?? []}
                      itemTitle={itemTitle}
                      ariaLabel={tMedia('more_options')}
                      moreButtonMenuItems={moreButtonMenuItems}
                      onLoadInPlayerWithSource={
                        isActiveItem ? undefined : (params) => loadItem(params)
                      }
                    />
                  }
                  beforeProgress={
                    <div className={styles.timeSection}>
                      {showItemInfo && (
                        <>
                          <ReadableDate date={itemPubDate} />
                          {' • '}
                        </>
                      )}
                      <ReadableTimeRange startTime={clip.start_time} endTime={clip.end_time} />
                    </div>
                  }
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
