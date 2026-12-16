'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import type { EnclosureSelectedParams } from '@podverse/helpers';
import {
  addByRSSBundleEnclosuresToDTO,
  appendDistinctImageCandidate,
  buildDTOItemImageLoadCandidates,
  getQueueForMedium,
} from '@podverse/helpers';
import { getDescriptionPreviewText } from '@podverse/helpers';
import {
  buildAddByRSSResourceData,
  getAddByRSSHashId,
  getAddByRSSHashIds,
} from '@podverse/parser-mapping';
import { ImagesPerView } from '@podverse/ui';

import { IMAGES } from '../../../../constants/images';
import { useAccount } from '../../../../contexts/Account';
import type { AddByRSSListContextState } from '../../../../contexts/AddByRSSListContext';
import { useAddByRSSListContext } from '../../../../contexts/AddByRSSListContext';
import { useMediaPlayer } from '../../../../contexts/MediaPlayer';
import { useModals } from '../../../../contexts/Modals';
import { useQueues } from '../../../../contexts/Queue';
import { useQueueResourcesAbridgedIndex } from '../../../../contexts/QueueResourcesAbridgedIndex';
import { getApiRequestService } from '../../../../factories/apiRequestService';
import { useChannelVisitActions, useItemUnseenDot } from '../../../../hooks/useChannelVisit';
import { useMarkQueueResourcePlayed } from '../../../../hooks/useMarkQueueResourcePlayed';
import { usePlayAddByRSS } from '../../../../hooks/usePlayAddByRSS';
import { useQueueAddWithGate } from '../../../../hooks/useQueueAddWithGate';
import {
  isAnyAddByRssHashPlayed,
  markPlayedAfterWrite,
} from '../../../../lib/queue/queueResourcePlayed';
import { savedAddByRssProgressRatio } from '../../../../lib/queue/savedQueueProgress';
import { getAddByRSSItemPath } from '../../../../utils/addByRSS/itemPath';
import type { AddByRSSItemIndexItem, AddByRSSMappedFeed } from '../../../../utils/addByRSS/types';
import { downloadAddByRSSMediaWithModal } from '../../../../utils/downloadModal/downloadAddByRSSMediaWithModal';
import { downloadAndSaveFile } from '../../../../utils/fileDownloader';
import { ItemUnseenIndicator } from '../../../ChannelSeen/ItemUnseenIndicator';
import type { ListEpisodeRowLike } from '../../../List/Podcasts/Episodes/ListEpisodeRow';
import { ItemRowMoreActions } from '../../../Media/ItemRowMoreActions';
import { PlayButtonRow } from '../../../MediaPlayer/Buttons/PlayButtonRow';
import { ReadableDate } from '../../../Time/ReadableDate';
import { showToastPromiseWithLoading } from '../../../Toast/Toast';

import styles from '../../../../styles/components/Common/List/Podcasts/Episodes/ListEpisodeRow.module.scss';

const alertPlaceholder = (label: string) => () => {
  window.alert(`Add by RSS: ${label}`);
};

type AddByRSSEpisodeRowProps = {
  itemIdText: string;
  channelTitle: string;
  channelImageUrl?: string;
  feedUrl?: string;
  bundle: AddByRSSMappedFeed['items'][number];
  indexItem?: AddByRSSItemIndexItem | null;
  /** When set, play will set this list context for autoplay-next from list. */
  listContext?: AddByRSSListContextState | null;
  likeRow?: ListEpisodeRowLike;
  /** Mixed lists show the feed title above the episode; a single-feed page omits it. */
  showChannelInfo?: boolean;
};

export const AddByRSSEpisodeRow: React.FC<AddByRSSEpisodeRowProps> = ({
  itemIdText,
  channelTitle,
  channelImageUrl,
  feedUrl: feedUrlProp,
  bundle,
  indexItem,
  listContext: listContextProp,
  likeRow,
  showChannelInfo = true,
}) => {
  const tMedia = useTranslations('media');
  const tMediaPlayer = useTranslations('media_player');
  const tFeatures = useTranslations('features');
  const tInstructions = useTranslations('instructions');
  const { loggedInAccount } = useAccount();
  const { setModalPlaylistAddTo, setModalLoginRequired, setModalSourceSelector } = useModals();
  const { setAddByRSSListContext } = useAddByRSSListContext();
  const { mpAddByRSS, mpIsPlaying, setMPIsPlaying } = useMediaPlayer();
  const { queues } = useQueues();
  const { queueResourcesAbridgedIndex } = useQueueResourcesAbridgedIndex();
  const markQueueResourcePlayed = useMarkQueueResourcePlayed();
  const playAddByRSS = usePlayAddByRSS();
  const apiRequestService = getApiRequestService();
  const { runQueueAdd } = useQueueAddWithGate();
  const { engageItem } = useChannelVisitActions();
  const feedUrl = feedUrlProp ?? indexItem?.feedUrl;
  const pubDate =
    typeof bundle.item.pub_date === 'string'
      ? bundle.item.pub_date
      : bundle.item.pub_date !== null && bundle.item.pub_date !== undefined
        ? bundle.item.pub_date.toISOString()
        : null;
  const showUnseenDot = useItemUnseenDot({
    channelIdText: null,
    feedUrl,
    isLive: false,
    itemIdText,
    pubDate,
  });
  const addByRSSHashIds = useMemo(
    () => (indexItem ? getAddByRSSHashIds(indexItem) : undefined),
    [indexItem]
  );
  const title = bundle.item.title ?? tMedia('podcast.episode_image');
  const description = getDescriptionPreviewText(bundle.description);
  const itemImageCandidates = buildDTOItemImageLoadCandidates(
    bundle.images,
    IMAGES.LIST.EPISODES.DESKTOP.SIZE_FIND_TARGET,
    'lesser'
  );
  const imageCandidates = appendDistinctImageCandidate(channelImageUrl, itemImageCandidates);
  const url = getAddByRSSItemPath(itemIdText);

  const handleOpenDetail = () => {
    engageItem(itemIdText);
  };

  const queue =
    indexItem?.mediumId !== null && indexItem?.mediumId !== undefined
      ? getQueueForMedium(queues, indexItem.mediumId)
      : null;

  const ensureLoggedIn = (action: () => void, messageKey: string) => () => {
    if (!loggedInAccount) {
      setModalLoginRequired({ title: null, message: tInstructions(messageKey) });
      return;
    }
    action();
  };

  const addToQueueNext = () => {
    if (!queue || !indexItem) return;
    const add_by_rss_resource_data = buildAddByRSSResourceData(indexItem);
    void runQueueAdd(
      () =>
        apiRequestService.reqQueueResourceItemAddByRSSAddNext(queue.id_text, {
          add_by_rss_resource_data,
        }),
      {
        success: tFeatures('queue.added_to_queue'),
        error: tFeatures('queue.add_error'),
      }
    );
  };

  const addToQueueLast = () => {
    if (!queue || !indexItem) return;
    const add_by_rss_resource_data = buildAddByRSSResourceData(indexItem);
    void runQueueAdd(
      () =>
        apiRequestService.reqQueueResourceItemAddByRSSAddLast(queue.id_text, {
          add_by_rss_resource_data,
        }),
      {
        success: tFeatures('queue.added_to_queue'),
        error: tFeatures('queue.add_error'),
      }
    );
  };

  const addToPlaylist = () => {
    if (!indexItem) return;
    setModalPlaylistAddTo({
      channel: null,
      item: null,
      clip: null,
      item_soundbite: null,
      addByRSSResourceData: buildAddByRSSResourceData(indexItem),
      addByRSSHashId: getAddByRSSHashId(indexItem),
    });
  };

  const markAsPlayed = () => {
    if (!queue || !indexItem) return;
    const add_by_rss_resource_data = buildAddByRSSResourceData(indexItem);
    void runQueueAdd(
      () =>
        markPlayedAfterWrite(
          apiRequestService.reqQueueResourceItemAddByRSSAddHistory(queue.id_text, {
            add_by_rss_resource_data,
            completed: true,
          }),
          () => {
            markQueueResourcePlayed({
              duration: null,
              hash: getAddByRSSHashId(indexItem),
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

  const isActiveItem = !!indexItem && indexItem.idText === mpAddByRSS?.idText;

  const loadItem = (enclosureSelectedParams?: EnclosureSelectedParams) => {
    if (!indexItem) {
      return;
    }
    engageItem(itemIdText);
    if (listContextProp) {
      setAddByRSSListContext(listContextProp);
    }
    playAddByRSS(indexItem, undefined, enclosureSelectedParams);
  };

  const playButtonOnClick = () => {
    if (!indexItem) {
      alertPlaceholder(tMediaPlayer('play'))();
      return;
    }
    if (isActiveItem) {
      setMPIsPlaying(!mpIsPlaying);
      return;
    }
    loadItem();
  };

  const downloadEpisode = () => {
    if (indexItem) {
      downloadAddByRSSMediaWithModal({
        indexItem,
        setModalSourceSelector,
        showToastPromiseWithLoading,
        downloadAndSaveFile,
        tFeatures,
        variant: 'episode',
      });
    } else {
      alertPlaceholder(tFeatures('download.download_episode'))();
    }
  };

  const onLikeFromMenu = () => {
    if (!loggedInAccount) {
      setModalLoginRequired({ title: null, message: tInstructions('login_to_like') });
      return;
    }
    likeRow?.onToggle();
  };

  const moreButtonMenuItems = [
    {
      label: tMediaPlayer('play'),
      onClick: playButtonOnClick,
    },
    {
      label: tFeatures('queue.queue_next'),
      onClick: indexItem
        ? ensureLoggedIn(addToQueueNext, 'login_to_add_to_queue')
        : alertPlaceholder(tFeatures('queue.queue_next')),
    },
    {
      label: tFeatures('queue.queue_last'),
      onClick: indexItem
        ? ensureLoggedIn(addToQueueLast, 'login_to_add_to_queue')
        : alertPlaceholder(tFeatures('queue.queue_last')),
    },
    {
      label: tFeatures('playlist.add_to_playlist'),
      onClick: indexItem
        ? ensureLoggedIn(addToPlaylist, 'login_to_add_to_playlist')
        : alertPlaceholder(tFeatures('playlist.add_to_playlist')),
    },
    ...(likeRow
      ? [
          {
            label: likeRow.isLiked
              ? tFeatures('playlist.remove_from_liked')
              : tFeatures('playlist.add_to_liked'),
            onClick: onLikeFromMenu,
          },
        ]
      : []),
    {
      label: tFeatures('history.mark_as_played'),
      onClick: indexItem
        ? ensureLoggedIn(markAsPlayed, 'login_to_mark_as_played')
        : alertPlaceholder(tFeatures('history.mark_as_played')),
    },
    {
      label: tFeatures('download.download_episode'),
      onClick: downloadEpisode,
    },
  ];

  return (
    <div className={styles.row}>
      <div onClickCapture={handleOpenDetail} style={{ display: 'contents' }}>
        <ImagesPerView
          candidates={imageCandidates}
          alt={title || tMedia('podcast.episode_image')}
          widthDesktop={IMAGES.LIST.EPISODES.DESKTOP.SIZE}
          heightDesktop={IMAGES.LIST.EPISODES.DESKTOP.SIZE}
          widthMobile={IMAGES.LIST.EPISODES.MOBILE.SIZE}
          heightMobile={IMAGES.LIST.EPISODES.MOBILE.SIZE}
          classNameDesktop={styles.image}
          classNameMobile={styles.imageMobile}
          href={url}
        />
      </div>
      <div className={styles.content}>
        <Link href={url} onClick={handleOpenDetail}>
          <div className={styles.topSection}>
            {showChannelInfo ? <div className={styles.channelTitle}>{channelTitle}</div> : null}
            <div className={styles.titleLine}>
              <h3>{title}</h3>
              {showUnseenDot ? (
                <ItemUnseenIndicator
                  className={styles.unseenDot}
                  testId={`add-by-rss-episode-row-unseen-${itemIdText}`}
                />
              ) : null}
            </div>
            {description ? <div className={styles.subtitle}>{description}</div> : null}
          </div>
        </Link>
        <div className={styles.bottomSection}>
          <div className={styles.bottomSectionStart}>
            <PlayButtonRow
              addByRSSHashIds={addByRSSHashIds}
              addByRSSIdText={indexItem?.idText ?? undefined}
              completed={isAnyAddByRssHashPlayed(queueResourcesAbridgedIndex, addByRSSHashIds)}
              item={null}
              onClick={playButtonOnClick}
              savedProgressRatio={savedAddByRssProgressRatio(
                queueResourcesAbridgedIndex,
                addByRSSHashIds
              )}
              afterPlay={
                <ItemRowMoreActions
                  enclosures={
                    bundle.enclosures ? addByRSSBundleEnclosuresToDTO(bundle.enclosures) : []
                  }
                  itemTitle={title}
                  ariaLabel={tMedia('more_options')}
                  moreButtonMenuItems={moreButtonMenuItems}
                  onLoadInPlayerWithSource={isActiveItem ? undefined : (params) => loadItem(params)}
                />
              }
              beforeProgress={
                <div className={styles.timeSection}>
                  {bundle.item.pub_date ? (
                    <ReadableDate
                      date={
                        typeof bundle.item.pub_date === 'string'
                          ? bundle.item.pub_date
                          : bundle.item.pub_date.toISOString()
                      }
                    />
                  ) : null}
                </div>
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
};
