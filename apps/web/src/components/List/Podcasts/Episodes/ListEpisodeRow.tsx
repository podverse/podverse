'use client';

import type { DraggableProvidedDragHandleProps } from '@hello-pangea/dnd';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import React from 'react';

import type { DTOChannel, DTOItem, EnclosureSelectedParams } from '@podverse/helpers';
import {
  getDescriptionPreviewText,
  getQueueForMedium,
  mergeDTOItemThenChannelImageCandidates,
} from '@podverse/helpers';
import { getShuffleHash } from '@podverse/helpers-requests';
import type { MoreButtonMenuItem } from '@podverse/ui';
import { ImagesPerView } from '@podverse/ui';

import { IMAGES } from '../../../../constants/images';
import { ROUTES } from '../../../../constants/routes';
import { useAccount } from '../../../../contexts/Account';
import { useAutoQueue } from '../../../../contexts/AutoQueue';
import { useMediaPlayer } from '../../../../contexts/MediaPlayer';
import { useModals } from '../../../../contexts/Modals';
import { useQueues } from '../../../../contexts/Queue';
import { useQueueResourcesAbridgedIndex } from '../../../../contexts/QueueResourcesAbridgedIndex';
import { getApiRequestService } from '../../../../factories/apiRequestService';
import { useChannelVisitActions, useItemUnseenDot } from '../../../../hooks/useChannelVisit';
import { useMarkQueueResourcePlayed } from '../../../../hooks/useMarkQueueResourcePlayed';
import { useMediaPlayerResourceUpdate } from '../../../../hooks/useMediaPlayerResourceUpdate';
import { useQueueAddWithGate } from '../../../../hooks/useQueueAddWithGate';
import { playbackTargetFromStandardLoad } from '../../../../lib/playback';
import {
  isQueueResourcePlayed,
  markPlayedAfterWrite,
} from '../../../../lib/queue/queueResourcePlayed';
import { savedItemProgressRatio } from '../../../../lib/queue/savedQueueProgress';
import { buildPlaylistItemShareModalState } from '../../../../lib/share/openPlaylistItemShareModal';
import { downloadEpisodeWithModal } from '../../../../utils/downloadModal/downloadEpisodeWithModal';
import { downloadAndSaveFile } from '../../../../utils/fileDownloader';
import { checkIsLiveItem } from '../../../../utils/mediaPlayer/mediaPlayerItemEnclosureType';
import { ItemUnseenIndicator } from '../../../ChannelSeen/ItemUnseenIndicator';
import { ItemRowMoreActions } from '../../../Media/ItemRowMoreActions';
import { PlayButtonRow } from '../../../MediaPlayer/Buttons/PlayButtonRow';
import { ReadableDate } from '../../../Time/ReadableDate';
import { getDurationAndPositionStr, ReadableDuration } from '../../../Time/ReadableDuration';
import { showToast, showToastPromise, showToastPromiseWithLoading } from '../../../Toast/Toast';
import { ListReorderHandle } from '../../ListReorderHandle';

import styles from '../../../../styles/components/Common/List/Podcasts/Episodes/ListEpisodeRow.module.scss';

export type ListEpisodeRowLike = {
  isLiked: boolean;
  onToggle: () => void;
};

interface Props {
  channel: DTOChannel;
  item: DTOItem;
  showChannelInfo?: boolean;
  isEditModeQueue?: boolean;
  showHistoryRemove?: boolean;
  removeFromQueue?: () => void;
  isEditModePlaylist?: boolean;
  removeFromPlaylist?: () => void;
  playlist_id_text: string | null;
  dragHandleProps?: DraggableProvidedDragHandleProps | null;
  onPlayAndRemove?: () => void;
  /** When set, adds Add to Liked / Remove from Liked to the more menu. Omit for e.g. playlist edit-only rows. */
  likeRow?: ListEpisodeRowLike;
}

export const ListEpisodeRow: React.FC<Props> = ({
  channel,
  isEditModeQueue,
  showHistoryRemove = false,
  item,
  showChannelInfo,
  removeFromQueue,
  isEditModePlaylist,
  removeFromPlaylist,
  playlist_id_text,
  dragHandleProps,
  onPlayAndRemove,
  likeRow,
}) => {
  const apiRequestService = getApiRequestService();
  const { runQueueAdd } = useQueueAddWithGate();
  const url = `${ROUTES.EPISODE}/${item.id_text}`;
  const episodeArtworkCandidates = mergeDTOItemThenChannelImageCandidates(
    item.item_images,
    channel.channel_images,
    IMAGES.LIST.EPISODES.DESKTOP.SIZE_FIND_TARGET,
    'lesser'
  );
  const tFeatures = useTranslations('features');
  const tMedia = useTranslations('media');
  const tMediaPlayer = useTranslations('media_player');
  const tInstructions = useTranslations('instructions');
  const { queues } = useQueues();
  const { loggedInAccount } = useAccount();
  const { mpItem, mpIsPlaying, setMPIsPlaying } = useMediaPlayer();
  const mediaPlayerResourceUpdate = useMediaPlayerResourceUpdate();
  const { setModalPlaylistAddTo, setModalSourceSelector, setModalLoginRequired, setModalShare } =
    useModals();
  const { queueResourcesAbridgedIndex } = useQueueResourcesAbridgedIndex();
  const markQueueResourcePlayed = useMarkQueueResourcePlayed();
  const { durationStr, positionStr } = getDurationAndPositionStr(item, queueResourcesAbridgedIndex);
  const { autoQueueConfig } = useAutoQueue();
  const { engageItem } = useChannelVisitActions();
  const showUnseenDot = useItemUnseenDot({
    channelIdText: channel.id_text,
    isLive: item.live_item !== null && item.live_item !== undefined,
    itemIdText: item.id_text,
    pubDate: item.pub_date,
  });

  const isActiveItem = item.id === mpItem?.id;

  const loadItem = (
    enclosureSelectedParams: EnclosureSelectedParams | 'use-active-item-or-default'
  ) => {
    engageItem(item.id_text);
    mediaPlayerResourceUpdate({
      target: playbackTargetFromStandardLoad({
        channel,
        clip: null,
        item,
        itemChapter: null,
        itemSoundbite: null,
        musicIntent: 'explicit_play',
      }),
      itemChapterShouldSeek: false,
      shouldPlay: true,
      enclosureSelectedParams,
      isPlaying: true,
      skipMoveNowPlayingToHistory: false,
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

  const handleOpenDetail = () => {
    engageItem(item.id_text);
  };

  const addToQueueNextOnClick = async () => {
    if (!loggedInAccount) {
      setModalLoginRequired({
        title: null,
        message: tInstructions('login_to_add_to_queue'),
      });
      return;
    }

    const queue = getQueueForMedium(queues, channel.medium_id);
    if (queue) {
      void runQueueAdd(
        () => apiRequestService.reqQueueResourceItemAddNext(queue.id_text, item.id_text),
        {
          success: tFeatures('queue.added_to_queue'),
          error: tFeatures('queue.add_error'),
        }
      );
    }
  };

  const addToQueueLastOnClick = async () => {
    if (!loggedInAccount) {
      setModalLoginRequired({
        title: null,
        message: tInstructions('login_to_add_to_queue'),
      });
      return;
    }

    const queue = getQueueForMedium(queues, channel.medium_id);
    if (queue) {
      void runQueueAdd(
        () => apiRequestService.reqQueueResourceItemAddLast(queue.id_text, item.id_text),
        {
          success: tFeatures('queue.added_to_queue'),
          error: tFeatures('queue.add_error'),
        }
      );
    }
  };

  const addToPlaylistOnClick = () => {
    if (!loggedInAccount) {
      setModalLoginRequired({
        title: null,
        message: tInstructions('login_to_add_to_playlist'),
      });
      return;
    }

    setModalPlaylistAddTo({
      channel: channel,
      item: item,
      clip: null,
      item_soundbite: null,
    });
  };

  const markAsPlayedOnClick = async () => {
    if (!loggedInAccount) {
      setModalLoginRequired({
        title: null,
        message: tInstructions('login_to_mark_as_played'),
      });
      return;
    }

    const queue = getQueueForMedium(queues, channel.medium_id);
    if (queue) {
      void runQueueAdd(
        () =>
          markPlayedAfterWrite(
            apiRequestService.reqQueueResourceItemAddHistory(queue.id_text, item.id_text, {
              completed: true,
            }),
            () => {
              markQueueResourcePlayed({
                duration: item.item_about?.duration ?? null,
                id: item.id,
                kind: 'item',
              });
            }
          ),
        {
          success: tFeatures('history.marked_as_played'),
          error: tFeatures('history.mark_as_played_error'),
        }
      );
    }
  };

  const downloadEpisode = async () => {
    downloadEpisodeWithModal({
      item,
      setModalSourceSelector,
      tFeatures,
      showToastPromiseWithLoading,
      downloadAndSaveFile,
    });
  };

  const removeFromQueueOnClick = async () => {
    const queue = getQueueForMedium(queues, channel.medium_id);

    async function handler() {
      if (queue) {
        await apiRequestService.reqQueueResourceItemDelete(queue.id_text, item.id_text);
        removeFromQueue?.();
      }
    }

    showToastPromise(handler, {
      success: tFeatures('queue.removed_from_queue'),
      error: tFeatures('queue.remove_error'),
    });
  };

  const removeFromHistoryOnClick = async () => {
    const queue = getQueueForMedium(queues, channel.medium_id);
    if (!queue) {
      return;
    }
    try {
      await apiRequestService.reqQueueResourceItemDelete(queue.id_text, item.id_text);
      removeFromQueue?.();
    } catch {
      showToast(tFeatures('queue.remove_error'), 'error');
    }
  };

  const removeFromPlaylistOnClick = async () => {
    async function handler() {
      if (playlist_id_text) {
        await apiRequestService.reqPlaylistResourceItemDelete(playlist_id_text, item.id_text);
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
        message: tInstructions('login_to_like'),
      });
      return;
    }
    likeRow?.onToggle();
  };

  const moreButtonMenuItems: MoreButtonMenuItem[] = isEditModePlaylist
    ? [
        {
          label: tFeatures('playlist.remove_from_playlist'),
          onClick: removeFromPlaylistOnClick,
          variant: 'danger',
        },
      ]
    : [
        {
          label: tMediaPlayer('play'),
          onClick: playButtonOnClick,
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
          : []),
        {
          label: tFeatures('history.mark_as_played'),
          onClick: markAsPlayedOnClick,
        },
        {
          label: tFeatures('download.download_episode'),
          onClick: downloadEpisode,
        },
        ...(playlist_id_text
          ? [
              {
                label: tFeatures('share'),
                onClick: () => {
                  setModalShare(
                    buildPlaylistItemShareModalState({
                      channel,
                      item,
                      playlist_id_text,
                      playlist_item_id_text: item.id_text,
                    })
                  );
                },
              } satisfies MoreButtonMenuItem,
            ]
          : []),
      ];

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

  return (
    <div className={styles.row}>
      {(isEditModeQueue || isEditModePlaylist) &&
        dragHandleProps !== null &&
        dragHandleProps !== undefined && (
          <ListReorderHandle className={styles.editingButtons} dragHandleProps={dragHandleProps} />
        )}
      <div
        onClickCapture={onPlayAndRemove ? undefined : handleOpenDetail}
        style={{ display: 'contents' }}
      >
        <ImagesPerView
          candidates={episodeArtworkCandidates}
          alt={item.title || tMedia('podcast.episode_image')}
          widthDesktop={IMAGES.LIST.EPISODES.DESKTOP.SIZE}
          heightDesktop={IMAGES.LIST.EPISODES.DESKTOP.SIZE}
          widthMobile={IMAGES.LIST.EPISODES.MOBILE.SIZE}
          heightMobile={IMAGES.LIST.EPISODES.MOBILE.SIZE}
          classNameDesktop={styles.image}
          classNameMobile={styles.imageMobile}
          href={onPlayAndRemove ? undefined : url}
          onClick={onPlayAndRemove}
        />
      </div>
      <div className={styles.content}>
        {onPlayAndRemove ? (
          <button type="button" className={styles.clickableTopSection} onClick={onPlayAndRemove}>
            <div className={styles.topSection}>
              {showChannelInfo && <div className={styles.channelTitle}>{channel.title}</div>}
              <div className={styles.titleLine}>
                <h3>{item.title}</h3>
                {showUnseenDot ? (
                  <ItemUnseenIndicator
                    className={styles.unseenDot}
                    testId={`episode-row-unseen-${item.id_text}`}
                  />
                ) : null}
              </div>
              <div className={styles.subtitle}>
                {getDescriptionPreviewText(item.item_description)}
              </div>
            </div>
          </button>
        ) : (
          <Link href={url} onClick={handleOpenDetail}>
            <div className={styles.topSection}>
              {showChannelInfo && <div className={styles.channelTitle}>{channel.title}</div>}
              <div className={styles.titleLine}>
                <h3>{item.title}</h3>
                {showUnseenDot ? (
                  <ItemUnseenIndicator
                    className={styles.unseenDot}
                    testId={`episode-row-unseen-${item.id_text}`}
                  />
                ) : null}
              </div>
              <div className={styles.subtitle}>
                {getDescriptionPreviewText(item.item_description)}
              </div>
            </div>
          </Link>
        )}
        <div className={styles.bottomSection}>
          <div className={styles.bottomSectionStart}>
            <PlayButtonRow
              completed={
                checkIsLiveItem(item)
                  ? false
                  : isQueueResourcePlayed(queueResourcesAbridgedIndex, {
                      id: item.id,
                      kind: 'item',
                    })
              }
              item={item}
              onClick={onPlayAndRemove ?? playButtonOnClick}
              savedProgressRatio={
                checkIsLiveItem(item)
                  ? null
                  : savedItemProgressRatio(queueResourcesAbridgedIndex, item.id)
              }
              afterPlay={
                <ItemRowMoreActions
                  enclosures={item.item_enclosures}
                  itemTitle={item.title}
                  ariaLabel={tMedia('more_options')}
                  moreButtonMenuItems={moreButtonMenuItems}
                  onLoadInPlayerWithSource={isActiveItem ? undefined : (params) => loadItem(params)}
                />
              }
              beforeProgress={
                <div className={styles.timeSection}>
                  <ReadableDate date={item.pub_date} />
                  {durationStr ? ' • ' : null}
                  <ReadableDuration durationStr={durationStr} positionStr={positionStr} />
                </div>
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
};
