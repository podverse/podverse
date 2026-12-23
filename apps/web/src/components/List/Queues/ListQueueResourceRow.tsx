'use client';

import type { DraggableProvidedDragHandleProps } from '@hello-pangea/dnd';
import { useTranslations } from 'next-intl';
import React from 'react';

import type { DTOQueueResource } from '@podverse/helpers';
import { getQueueForMedium, MediumEnum } from '@podverse/helpers';
import { addByRssDisplayedDurationSeconds } from '@podverse/parser-mapping';
import type { MoreButtonMenuItem } from '@podverse/ui';
import { Button, ImagesPerView, MoreButton } from '@podverse/ui';

import { IMAGES } from '../../../constants/images';
import { useAccount } from '../../../contexts/Account';
import { useModals } from '../../../contexts/Modals';
import { useQueues } from '../../../contexts/Queue';
import { getApiRequestService } from '../../../factories/apiRequestService';
import { useMarkQueueResourcePlayed } from '../../../hooks/useMarkQueueResourcePlayed';
import { usePlayAddByRSS } from '../../../hooks/usePlayAddByRSS';
import { useQueueAddWithGate } from '../../../hooks/useQueueAddWithGate';
import { parsePlaybackSeconds } from '../../../lib/playback';
import { markPlayedAfterWrite } from '../../../lib/queue/queueResourcePlayed';
import { loadAddByRSSIndexItemFromResourceData } from '../../../utils/addByRSS/playFromQueueResource';
import { addByRSSResourceMergedArtworkCandidates } from '../../../utils/image/addByRSSResourceArtworkCandidates';
import { ReadableDate } from '../../Time/ReadableDate';
import { ReadableDuration } from '../../Time/ReadableDuration';
import { showToast, showToastPromise } from '../../Toast/Toast';
import { ListClipRow } from '../Clips/ListClipRow';
import { ListItemSoundbiteRow } from '../ItemSoundbites/ListItemSoundbiteRow';
import { ListReorderHandle } from '../ListReorderHandle';
import { ListTrackRow } from '../Music/Albums/Tracks/ListTrackRow';
import { ListEpisodeRow } from '../Podcasts/Episodes/ListEpisodeRow';

import styles from '../../../styles/components/Common/List/Podcasts/Episodes/ListEpisodeRow.module.scss';

interface Props {
  queueResource: DTOQueueResource;
  removeFromQueue?: () => void;
  isEditModeQueue: boolean;
  showHistoryRemove?: boolean;
  dragHandleProps?: DraggableProvidedDragHandleProps | null;
  onPlayAndRemove?: () => void;
  /** Queue Now Playing is informational: no row click, detail link, or play/pause control. */
  isNowPlayingQueueRow?: boolean;
}

export const ListQueueResourceRow: React.FC<Props> = ({
  queueResource,
  removeFromQueue,
  isEditModeQueue,
  showHistoryRemove = false,
  dragHandleProps,
  onPlayAndRemove,
  isNowPlayingQueueRow = false,
}) => {
  const apiRequestService = getApiRequestService();
  const tFeatures = useTranslations('features');
  const tMedia = useTranslations('media');
  const tMediaPlayer = useTranslations('media_player');
  const tAuthentication = useTranslations('authentication');
  const { loggedInAccount } = useAccount();
  const { setModalLoginRequired, setModalPlaylistAddTo } = useModals();
  const { activeQueue, queues } = useQueues();
  const playAddByRSS = usePlayAddByRSS();
  const { runQueueAdd } = useQueueAddWithGate();
  const markQueueResourcePlayed = useMarkQueueResourcePlayed();
  const item = queueResource.item;
  const clip = queueResource.clip;
  const item_soundbite = queueResource.item_soundbite;
  const add_by_rss_hash_id = queueResource.add_by_rss_hash_id;
  const is_add_by_rss_redacted = queueResource.is_add_by_rss_redacted === true;
  const showReorderHandle =
    isEditModeQueue && dragHandleProps !== null && dragHandleProps !== undefined;

  if (add_by_rss_hash_id) {
    const resourceData = queueResource.add_by_rss_resource_data;
    const addByRSSTitle = is_add_by_rss_redacted
      ? tFeatures('add_by_rss.private_item_placeholder')
      : (resourceData?.title ?? 'Add-by-RSS');

    const mediumId =
      typeof resourceData?.medium_id === 'number' ? resourceData.medium_id : MediumEnum.Podcast;
    const isMusic = mediumId === MediumEnum.Music;

    const imageCandidates = !is_add_by_rss_redacted
      ? addByRSSResourceMergedArtworkCandidates(
          resourceData,
          isMusic
            ? IMAGES.LIST.TRACKS.DESKTOP.SIZE_FIND_TARGET
            : IMAGES.LIST.EPISODES.DESKTOP.SIZE_FIND_TARGET,
          'lesser'
        )
      : [];

    const channelTitle =
      !is_add_by_rss_redacted && typeof resourceData?.channel_title === 'string'
        ? resourceData.channel_title
        : undefined;
    const pubDate =
      !is_add_by_rss_redacted && typeof resourceData?.pub_date === 'string'
        ? resourceData.pub_date
        : undefined;
    const duration =
      !is_add_by_rss_redacted && resourceData
        ? addByRssDisplayedDurationSeconds(resourceData, queueResource.media_file_duration)
        : null;

    const queue = getQueueForMedium(queues, mediumId);

    const ensureLoggedIn = (action: () => void) => () => {
      if (!loggedInAccount) {
        setModalLoginRequired({ title: null, message: tAuthentication('login_required') });
        return;
      }
      action();
    };

    const removeFromQueueOnClick = async () => {
      if (!activeQueue?.id_text) return;
      await apiRequestService.reqQueueResourceItemAddByRSSDelete(
        activeQueue.id_text,
        add_by_rss_hash_id
      );
      removeFromQueue?.();
    };

    const playAddByRssFromQueue = () => {
      if (is_add_by_rss_redacted || !resourceData) {
        return;
      }
      if (onPlayAndRemove) {
        onPlayAndRemove();
        return;
      }
      void (async () => {
        const indexItem = await loadAddByRSSIndexItemFromResourceData(resourceData);
        if (!indexItem) {
          return;
        }
        const playbackPosition = queueResource.playback_position
          ? parsePlaybackSeconds(queueResource.playback_position)
          : undefined;
        playAddByRSS(indexItem, playbackPosition);
      })();
    };

    const addToQueueNext = () => {
      if (!queue || !resourceData) return;
      void runQueueAdd(
        () =>
          apiRequestService.reqQueueResourceItemAddByRSSAddNext(queue.id_text, {
            add_by_rss_resource_data: resourceData,
          }),
        {
          success: tFeatures('queue.added_to_queue'),
          error: tFeatures('queue.add_error'),
        }
      );
    };

    const addToQueueLast = () => {
      if (!queue || !resourceData) return;
      void runQueueAdd(
        () =>
          apiRequestService.reqQueueResourceItemAddByRSSAddLast(queue.id_text, {
            add_by_rss_resource_data: resourceData,
          }),
        {
          success: tFeatures('queue.added_to_queue'),
          error: tFeatures('queue.add_error'),
        }
      );
    };

    const addToPlaylist = () => {
      if (!resourceData) return;
      setModalPlaylistAddTo({
        channel: null,
        item: null,
        clip: null,
        item_soundbite: null,
        addByRSSResourceData: resourceData,
        addByRSSHashId: add_by_rss_hash_id,
      });
    };

    const removeFromHistoryOnClick = async () => {
      if (!queue?.id_text) {
        return;
      }
      try {
        await apiRequestService.reqQueueResourceItemAddByRSSDelete(
          queue.id_text,
          add_by_rss_hash_id
        );
        removeFromQueue?.();
      } catch {
        showToast(tFeatures('queue.remove_error'), 'error');
      }
    };

    const markAsPlayed = () => {
      if (!queue || !resourceData) return;
      void runQueueAdd(
        () =>
          markPlayedAfterWrite(
            apiRequestService.reqQueueResourceItemAddByRSSAddHistory(queue.id_text, {
              add_by_rss_resource_data: resourceData,
              completed: true,
            }),
            () => {
              markQueueResourcePlayed({
                duration: null,
                hash: add_by_rss_hash_id,
                kind: 'add_by_rss',
              });
            }
          ),
        {
          success: tFeatures('history.marked_as_played'),
          error: tFeatures('history.mark_as_played_error'),
        }
      );
    };

    const moreButtonMenuItems: MoreButtonMenuItem[] =
      isEditModeQueue && !is_add_by_rss_redacted
        ? [
            {
              label: tFeatures('queue.remove_from_queue'),
              onClick: () => {
                showToastPromise(removeFromQueueOnClick(), {
                  success: tFeatures('queue.removed_from_queue'),
                  error: tFeatures('queue.remove_error'),
                });
              },
              variant: 'danger' as const,
            },
          ]
        : !isEditModeQueue && !is_add_by_rss_redacted && resourceData
          ? [
              {
                label: tMediaPlayer('play'),
                onClick: playAddByRssFromQueue,
              },
              {
                label: tFeatures('queue.queue_next'),
                onClick: ensureLoggedIn(addToQueueNext),
              },
              {
                label: tFeatures('queue.queue_last'),
                onClick: ensureLoggedIn(addToQueueLast),
              },
              {
                label: tFeatures('playlist.add_to_playlist'),
                onClick: ensureLoggedIn(addToPlaylist),
              },
              {
                label: tFeatures('history.mark_as_played'),
                onClick: ensureLoggedIn(markAsPlayed),
              },
            ]
          : [];

    if (showHistoryRemove && !isEditModeQueue) {
      moreButtonMenuItems.push({
        label: tFeatures('history.remove_from_history'),
        onClick: () => {
          void removeFromHistoryOnClick();
        },
        variant: 'danger',
      });
    }

    // Render music track style (compact row with play-on-click)
    if (isMusic) {
      const trackContent = (
        <>
          <ImagesPerView
            candidates={imageCandidates}
            alt={addByRSSTitle}
            widthDesktop={IMAGES.LIST.TRACKS.DESKTOP.SIZE}
            heightDesktop={IMAGES.LIST.TRACKS.DESKTOP.SIZE}
            widthMobile={IMAGES.LIST.TRACKS.MOBILE.SIZE}
            heightMobile={IMAGES.LIST.TRACKS.MOBILE.SIZE}
            classNameDesktop={styles.image}
            classNameMobile={styles.imageMobile}
          />
          <div className={styles.trackWrapper}>
            <div className={styles.trackContent}>
              <div className={styles.trackTextWrapper}>
                {channelTitle && <div className={styles.trackArtist}>{channelTitle}</div>}
                <h3 className={styles.trackTitle}>{addByRSSTitle}</h3>
              </div>
            </div>
          </div>
        </>
      );

      return (
        <div className={styles.trackRow}>
          {showReorderHandle && (
            <ListReorderHandle
              className={styles.editingButtons}
              dragHandleProps={dragHandleProps}
            />
          )}
          {isNowPlayingQueueRow ? (
            <div className={styles.trackClickable}>{trackContent}</div>
          ) : (
            <Button
              variant="unstyled"
              className={styles.trackClickable}
              onClick={playAddByRssFromQueue}
            >
              {trackContent}
            </Button>
          )}
          <MoreButton
            ariaLabel={tMedia('more_options')}
            moreButtonMenuItems={moreButtonMenuItems}
          />
        </div>
      );
    }

    const topSectionContent = (
      <div className={styles.topSection}>
        {channelTitle && <div className={styles.channelTitle}>{channelTitle}</div>}
        <h3>{addByRSSTitle}</h3>
      </div>
    );

    // Render episode style (full row with date, duration)
    return (
      <div className={styles.row}>
        {showReorderHandle && (
          <ListReorderHandle className={styles.editingButtons} dragHandleProps={dragHandleProps} />
        )}
        <ImagesPerView
          candidates={imageCandidates}
          alt={addByRSSTitle}
          widthDesktop={IMAGES.LIST.EPISODES.DESKTOP.SIZE}
          heightDesktop={IMAGES.LIST.EPISODES.DESKTOP.SIZE}
          widthMobile={IMAGES.LIST.EPISODES.MOBILE.SIZE}
          heightMobile={IMAGES.LIST.EPISODES.MOBILE.SIZE}
          classNameDesktop={styles.image}
          classNameMobile={styles.imageMobile}
          onClick={isNowPlayingQueueRow ? undefined : playAddByRssFromQueue}
        />
        <div className={styles.content}>
          {isNowPlayingQueueRow ? (
            topSectionContent
          ) : (
            <button
              type="button"
              className={styles.clickableTopSection}
              onClick={playAddByRssFromQueue}
            >
              {topSectionContent}
            </button>
          )}
          <div className={styles.bottomSection}>
            <div className={styles.bottomSectionStart}>
              <MoreButton
                ariaLabel={tMedia('more_options')}
                moreButtonMenuItems={moreButtonMenuItems}
              />
              <div className={styles.timeSection}>
                {pubDate && <ReadableDate date={pubDate} />}
                {pubDate && duration ? ' • ' : null}
                {duration !== null && (
                  <ReadableDuration durationStr={String(duration)} positionStr={null} />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (item) {
    const channel = item.channel;

    if (channel) {
      if (channel.medium_id === MediumEnum.Podcast || channel.medium_id === MediumEnum.Video) {
        return (
          <ListEpisodeRow
            channel={channel}
            item={item}
            showChannelInfo
            isEditModeQueue={isEditModeQueue}
            showHistoryRemove={showHistoryRemove}
            dragHandleProps={dragHandleProps}
            removeFromQueue={removeFromQueue}
            playlist_id_text={null}
            onPlayAndRemove={onPlayAndRemove}
            isNowPlayingQueueRow={isNowPlayingQueueRow}
          />
        );
      } else if (channel.medium_id === MediumEnum.Music) {
        return (
          <ListTrackRow
            channel={channel}
            item={item}
            showChannelInfo
            isEditModeQueue={isEditModeQueue}
            showHistoryRemove={showHistoryRemove}
            dragHandleProps={dragHandleProps}
            removeFromQueue={removeFromQueue}
            playlist_id_text={null}
            onPlayAndRemove={onPlayAndRemove}
            isNowPlayingQueueRow={isNowPlayingQueueRow}
          />
        );
      }
    }
  } else if (clip) {
    const item = clip.item;
    const channel = item?.channel;

    if (channel) {
      if (channel.medium_id === MediumEnum.Podcast) {
        return (
          <ListClipRow
            channel={channel}
            item={item}
            clip={clip}
            showChannelInfo
            showItemInfo
            isEditModeQueue={isEditModeQueue}
            showHistoryRemove={showHistoryRemove}
            dragHandleProps={dragHandleProps}
            removeFromQueue={removeFromQueue}
            playlist_id_text={null}
            onPlayAndRemove={onPlayAndRemove}
            isNowPlayingQueueRow={isNowPlayingQueueRow}
          />
        );
      }
    }
  } else if (item_soundbite) {
    const item = item_soundbite.item;
    const channel = item?.channel;

    if (channel) {
      return (
        <ListItemSoundbiteRow
          channel={channel}
          item={item}
          item_soundbite={item_soundbite}
          showChannelInfo
          showItemInfo
          isEditModeQueue={isEditModeQueue}
          showHistoryRemove={showHistoryRemove}
          dragHandleProps={dragHandleProps}
          removeFromQueue={removeFromQueue}
          playlist_id_text={null}
          onPlayAndRemove={onPlayAndRemove}
          isNowPlayingQueueRow={isNowPlayingQueueRow}
        />
      );
    }
  }

  return null;
};
