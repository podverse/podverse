'use client';

import { useTranslations } from 'next-intl';
import React from 'react';

import type { DTOChannel, DTOItem, EnclosureSelectedParams } from '@podverse/helpers';
import { getQueueForMedium } from '@podverse/helpers';
import { getShuffleHash } from '@podverse/helpers-requests';

import { useAccount } from '../../../../contexts/Account';
import { useAutoQueue } from '../../../../contexts/AutoQueue';
import { useMediaPlayer } from '../../../../contexts/MediaPlayer';
import { useModals } from '../../../../contexts/Modals';
import { useQueues } from '../../../../contexts/Queue';
import { useQueueResourcesAbridgedIndex } from '../../../../contexts/QueueResourcesAbridgedIndex';
import { getApiRequestService } from '../../../../factories/apiRequestService';
import { useLikesItemBatch } from '../../../../hooks/useLikesItemBatch';
import { useMarkQueueResourcePlayed } from '../../../../hooks/useMarkQueueResourcePlayed';
import { useMediaPlayerResourceUpdate } from '../../../../hooks/useMediaPlayerResourceUpdate';
import { useQueueAddWithGate } from '../../../../hooks/useQueueAddWithGate';
import { playbackTargetFromStandardLoad } from '../../../../lib/playback';
import {
  isQueueResourcePlayed,
  markPlayedAfterWrite,
} from '../../../../lib/queue/queueResourcePlayed';
import { savedItemProgressRatio } from '../../../../lib/queue/savedQueueProgress';
import { downloadEpisodeWithModal } from '../../../../utils/downloadModal/downloadEpisodeWithModal';
import { downloadAndSaveFile } from '../../../../utils/fileDownloader';
import { checkIsLiveItem } from '../../../../utils/mediaPlayer/mediaPlayerItemEnclosureType';
import { ItemRowMoreActions } from '../../../Media/ItemRowMoreActions';
import { PlayButtonLarge } from '../../../MediaPlayer/Buttons/PlayButtonLarge';
import { EpisodeHeaderPlayProgress } from '../../../MediaPlayer/Buttons/PlayButtonRow';
import { ReadableDate } from '../../../Time/ReadableDate';
import { getDurationAndPositionStr, ReadableDuration } from '../../../Time/ReadableDuration';
import { showToastPromiseWithLoading } from '../../../Toast/Toast';

import styles from '../../../../styles/components/Common/Media/Podcast/Episode/EpisodeHeaderPlaySection.module.scss';

type CoreEpisodeHeaderPlaySectionProps = {
  item: DTOItem;
  channel: DTOChannel;
};

export const CoreEpisodeHeaderPlaySection: React.FC<CoreEpisodeHeaderPlaySectionProps> = ({
  item,
  channel,
}) => {
  const apiRequestService = getApiRequestService();
  const { runQueueAdd } = useQueueAddWithGate();
  const tFeatures = useTranslations('features');
  const tMedia = useTranslations('media');
  const tMediaPlayer = useTranslations('media_player');
  const tInstructions = useTranslations('instructions');
  const { queues } = useQueues();
  const { setModalPlaylistAddTo, setModalSourceSelector, setModalLoginRequired } = useModals();
  const { mpItem, mpClip, mpItemSoundbite, mpIsPlaying, setMPIsPlaying } = useMediaPlayer();
  const mediaPlayerResourceUpdate = useMediaPlayerResourceUpdate();
  const { loggedInAccount } = useAccount();
  const { queueResourcesAbridgedIndex } = useQueueResourcesAbridgedIndex();
  const markQueueResourcePlayed = useMarkQueueResourcePlayed();
  const { durationStr, positionStr } = getDurationAndPositionStr(item, queueResourcesAbridgedIndex);
  const { autoQueueConfig } = useAutoQueue();
  const { isLiked, toggle } = useLikesItemBatch([item.id_text]);

  const onLikeFromMenu = () => {
    if (!loggedInAccount) {
      setModalLoginRequired({
        title: null,
        message: tInstructions('login_to_like'),
      });
      return;
    }
    void toggle(item.id_text);
  };

  const isActiveItem = item.id === mpItem?.id && !mpClip && !mpItemSoundbite;

  const loadItem = (
    enclosureSelectedParams: EnclosureSelectedParams | 'use-active-item-or-default'
  ) => {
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
        playlist_id_text: null,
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

  const moreButtonMenuItems = [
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
    {
      label: isLiked(item.id_text)
        ? tFeatures('playlist.remove_from_liked')
        : tFeatures('playlist.add_to_liked'),
      onClick: onLikeFromMenu,
    },
    {
      label: tFeatures('history.mark_as_played'),
      onClick: markAsPlayedOnClick,
    },
    {
      label: tFeatures('download.download_episode'),
      onClick: downloadEpisode,
    },
  ];

  return (
    <div className={styles.playSection}>
      <div className={styles.sectionStart}>
        <PlayButtonLarge item={item} onClick={playButtonOnClick} />
        <div className={styles.timeSection}>
          <ReadableDate date={item.pub_date} includeTime />
          {item.item_about?.duration ? ' • ' : null}
          <ReadableDuration durationStr={durationStr} positionStr={positionStr} />
        </div>
        <EpisodeHeaderPlayProgress
          completed={
            checkIsLiveItem(item)
              ? false
              : isQueueResourcePlayed(queueResourcesAbridgedIndex, { id: item.id, kind: 'item' })
          }
          item={item}
          savedProgressRatio={
            checkIsLiveItem(item)
              ? null
              : savedItemProgressRatio(queueResourcesAbridgedIndex, item.id)
          }
        />
      </div>
      <div className={styles.sectionEnd}>
        <ItemRowMoreActions
          enclosures={item.item_enclosures}
          itemTitle={item.title}
          ariaLabel={tMedia('more_options')}
          moreButtonMenuItems={moreButtonMenuItems}
          isLarge
          onLoadInPlayerWithSource={isActiveItem ? undefined : (params) => loadItem(params)}
        />
      </div>
    </div>
  );
};
