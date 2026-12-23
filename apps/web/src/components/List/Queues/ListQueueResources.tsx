'use client';

import type { DropResult } from '@hello-pangea/dnd';
import { DragDropContext, Draggable, Droppable } from '@hello-pangea/dnd';
import { useTranslations } from 'next-intl';
import React from 'react';

import type { DTOItem, DTOQueueResource, QueryParamsQueueMedium } from '@podverse/helpers';
import {
  getQueueMediumIdForChannelMediumId,
  getQueueMediumIdFromType,
  MediumEnum,
} from '@podverse/helpers';
import { getShuffleHash } from '@podverse/helpers-requests';
import { splitQueueScreenResources } from '@podverse/playback-core';
import { CallToActionMessage } from '@podverse/ui';

import { useAutoQueue } from '../../../contexts/AutoQueue';
import { useMediaPlayer } from '../../../contexts/MediaPlayer';
import { useModals } from '../../../contexts/Modals';
import { useQueues } from '../../../contexts/Queue';
import { getApiRequestService } from '../../../factories/apiRequestService';
import { useMediaPlayerResourceUpdate } from '../../../hooks/useMediaPlayerResourceUpdate';
import { useMembershipGate } from '../../../hooks/useMembershipGate';
import { usePlayAddByRSS } from '../../../hooks/usePlayAddByRSS';
import { useQueueResourcesLoadActive } from '../../../hooks/useQueueResourcesLoadActive';
import { parsePlaybackSeconds, playbackTargetFromStandardLoad } from '../../../lib/playback';
import { loadAddByRSSIndexItemFromResourceData } from '../../../utils/addByRSS/playFromQueueResource';
import { NoResults } from '../../NoResults/NoResults';
import { ListClipRow } from '../Clips/ListClipRow';
import { ListItemSoundbiteRow } from '../ItemSoundbites/ListItemSoundbiteRow';
import { ListTrackRow } from '../Music/Albums/Tracks/ListTrackRow';
import { ListEpisodeRow } from '../Podcasts/Episodes/ListEpisodeRow';
import { ListQueueResourceRow } from './ListQueueResourceRow';

import styles from '../../../styles/components/List/Queues/ListQueueResources.module.scss';

type Props = {
  isLoading: boolean;
  queueMedium: QueryParamsQueueMedium;
  queueResources: DTOQueueResource[];
  showLoginMessage: boolean;
};

function playerPlayingContentId(player: {
  mpAddByRSS: { idText: string } | null;
  mpClip: { id_text: string } | null;
  mpItem: { id_text: string } | null;
  mpItemSoundbite: { id_text: string } | null;
}): string | null {
  if (player.mpAddByRSS?.idText) {
    return player.mpAddByRSS.idText;
  }
  if (player.mpClip?.id_text) {
    return player.mpClip.id_text;
  }
  if (player.mpItemSoundbite?.id_text) {
    return player.mpItemSoundbite.id_text;
  }
  if (player.mpItem?.id_text) {
    return player.mpItem.id_text;
  }
  return null;
}

export const ListQueueResources: React.FC<Props> = ({
  isLoading,
  queueMedium,
  queueResources,
  showLoginMessage,
}) => {
  const apiRequestService = getApiRequestService();
  const tAuthentication = useTranslations('authentication');
  const tQueue = useTranslations('features.queue');
  const { setModalAuthLogin } = useModals();
  const { blockUnlessFeature, tryHandleMembershipGateError } = useMembershipGate();
  const { activeQueue } = useQueues();
  const queueResourcesLoadActive = useQueueResourcesLoadActive();
  const mediaPlayer = useMediaPlayer();
  const { mpAddByRSS, mpChannel, mpClip, mpItem, mpItemSoundbite } = mediaPlayer;
  const mediaPlayerResourceUpdate = useMediaPlayerResourceUpdate();
  const playAddByRSS = usePlayAddByRSS();
  const { autoQueueConfig } = useAutoQueue();

  const viewedMediumId = getQueueMediumIdFromType(queueMedium);
  const playingContentId = playerPlayingContentId({
    mpAddByRSS,
    mpClip,
    mpItem,
    mpItemSoundbite,
  });
  const playerMediumId = (() => {
    if (mpAddByRSS !== null) {
      const mediumId = mpAddByRSS.resourceData.medium_id;
      return getQueueMediumIdForChannelMediumId(
        typeof mediumId === 'number' ? mediumId : undefined
      );
    }
    return getQueueMediumIdForChannelMediumId(mpChannel?.medium_id ?? undefined);
  })();
  const viewedQueueMatchesPlayerMedium =
    viewedMediumId !== null && playerMediumId !== null && viewedMediumId === playerMediumId;

  const split = React.useMemo(
    () =>
      splitQueueScreenResources(queueResources, {
        playingContentId,
        viewedQueueMatchesPlayerMedium,
      }),
    [playingContentId, queueResources, viewedQueueMatchesPlayerMedium]
  );

  const [optimisticResources, setOptimisticResources] = React.useState<{
    base: DTOQueueResource[];
    rows: DTOQueueResource[];
  } | null>(null);
  const resources =
    optimisticResources !== null && optimisticResources.base === split.upcoming
      ? optimisticResources.rows
      : split.upcoming;
  const setResources = React.useCallback(
    (rows: DTOQueueResource[]) => {
      setOptimisticResources({ base: split.upcoming, rows });
    },
    [split.upcoming]
  );
  const nowPlayingQueueResource = split.nowPlaying;

  const createPlayAndRemoveHandler = (queueResource: DTOQueueResource) => {
    return async () => {
      // Remove from visual list immediately
      const updatedResources = resources.filter((res) => res.id !== queueResource.id);
      setResources(updatedResources);

      // Handle add-by-RSS items
      if (queueResource.add_by_rss_hash_id) {
        const resourceData = queueResource.add_by_rss_resource_data;
        const indexItem = await loadAddByRSSIndexItemFromResourceData(resourceData);
        if (indexItem) {
          const playbackPosition = queueResource.playback_position
            ? parseFloat(String(queueResource.playback_position))
            : undefined;
          playAddByRSS(
            indexItem,
            playbackPosition !== undefined && !Number.isNaN(playbackPosition)
              ? playbackPosition
              : undefined
          );
        }
        return;
      }

      // Handle regular items
      const item = queueResource.item;
      const clip = queueResource.clip;
      const item_soundbite = queueResource.item_soundbite;

      if (clip) {
        const clipItem = clip.item;
        const channel = clipItem?.channel;
        if (channel && clipItem) {
          mediaPlayerResourceUpdate({
            target: playbackTargetFromStandardLoad({
              channel,
              clip,
              item: clipItem,
              itemChapter: null,
              itemSoundbite: null,
              musicIntent: 'explicit_play',
            }),
            explicitPlaybackSeconds: parsePlaybackSeconds(queueResource.playback_position),
            itemChapterShouldSeek: false,
            isPlaying: true,
            shouldPlay: true,
            skipMoveNowPlayingToHistory: false,
            enclosureSelectedParams: 'use-active-item-or-default',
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
        }
      } else if (item_soundbite) {
        const soundbiteItem = item_soundbite.item;
        const channel = soundbiteItem?.channel;
        if (channel && soundbiteItem) {
          mediaPlayerResourceUpdate({
            target: playbackTargetFromStandardLoad({
              channel,
              clip: null,
              item: soundbiteItem,
              itemChapter: null,
              itemSoundbite: item_soundbite,
              musicIntent: 'explicit_play',
            }),
            explicitPlaybackSeconds: parsePlaybackSeconds(queueResource.playback_position),
            itemChapterShouldSeek: false,
            isPlaying: true,
            shouldPlay: true,
            skipMoveNowPlayingToHistory: false,
            enclosureSelectedParams: 'use-active-item-or-default',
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
        }
      } else if (item) {
        const channel = item.channel;
        if (channel) {
          mediaPlayerResourceUpdate({
            target: playbackTargetFromStandardLoad({
              channel,
              clip: null,
              item,
              itemChapter: null,
              itemSoundbite: null,
              musicIntent: 'explicit_play',
            }),
            explicitPlaybackSeconds: parsePlaybackSeconds(queueResource.playback_position),
            itemChapterShouldSeek: false,
            isPlaying: true,
            shouldPlay: true,
            skipMoveNowPlayingToHistory: false,
            enclosureSelectedParams: 'use-active-item-or-default',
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
        }
      }
    };
  };

  const showPlayerOnlyNowPlaying =
    !isLoading &&
    nowPlayingQueueResource === null &&
    viewedQueueMatchesPlayerMedium &&
    playingContentId !== null;

  const showNowPlayingSection =
    !isLoading && (nowPlayingQueueResource !== null || showPlayerOnlyNowPlaying);
  const showCallToAction = showLoginMessage;
  const showEmptyMessage =
    !showLoginMessage && !isLoading && !showNowPlayingSection && resources.length === 0;
  const showQueueList =
    !showLoginMessage && !isLoading && (showNowPlayingSection || resources.length > 0);

  const removeNowPlayingFromQueue = () => {
    void queueResourcesLoadActive();
  };

  const playerOnlyNowPlayingRow = (() => {
    if (!showPlayerOnlyNowPlaying) {
      return null;
    }
    if (mpAddByRSS) {
      const placeholderItem: DTOItem = {
        id: 0,
        id_text: '',
        channel_id: 0,
        item_flag_status_id: 1,
        item_about: { id: 0, item_id: 0 },
        item_chat: { id: 0, item_id: 0, server: '' },
        item_license: { id: 0, item_id: 0, identifier: '', url: null },
        item_location: { id: 0, item_id: 0, name: null },
        item_season: { id: 0, channel_season_id: 0, item_id: 0, title: null },
        item_content_links: [],
        item_enclosures: [],
        item_fundings: [],
        item_images: [],
        item_persons: [],
        item_social_interacts: [],
        item_soundbites: [],
        item_transcripts: [],
        item_txts: [],
        item_values: [],
      };
      const syntheticResource: DTOQueueResource = {
        add_by_rss_hash_id: mpAddByRSS.idText,
        add_by_rss_resource_data: mpAddByRSS.resourceData,
        clip_id: null,
        completed: false,
        id: 0,
        item: placeholderItem,
        item_id: null,
        item_soundbite_id: null,
        list_position: '0',
        media_file_duration: '0',
        playback_position: '0',
        playlist_id: 0,
      };
      return (
        <ListQueueResourceRow
          isEditModeQueue={false}
          isNowPlayingQueueRow
          queueResource={syntheticResource}
        />
      );
    }
    if (mpClip && mpItem && mpChannel) {
      return (
        <ListClipRow
          channel={mpChannel}
          clip={mpClip}
          isEditModeQueue={false}
          isNowPlayingQueueRow
          item={mpItem}
          playlist_id_text={null}
          showChannelInfo
          showItemInfo
        />
      );
    }
    if (mpItemSoundbite && mpItem && mpChannel) {
      return (
        <ListItemSoundbiteRow
          channel={mpChannel}
          isEditModeQueue={false}
          isNowPlayingQueueRow
          item={mpItem}
          item_soundbite={mpItemSoundbite}
          playlist_id_text={null}
          showChannelInfo
          showItemInfo
        />
      );
    }
    if (mpItem && mpChannel) {
      if (mpChannel.medium_id === MediumEnum.Music) {
        return (
          <ListTrackRow
            channel={mpChannel}
            isEditModeQueue={false}
            isNowPlayingQueueRow
            item={mpItem}
            playlist_id_text={null}
            showChannelInfo
          />
        );
      }
      return (
        <ListEpisodeRow
          channel={mpChannel}
          isEditModeQueue={false}
          isNowPlayingQueueRow
          item={{ ...mpItem, item_description: undefined }}
          playlist_id_text={null}
          showChannelInfo
        />
      );
    }
    return null;
  })();

  const handleDragEnd = async (result: DropResult) => {
    if (!result.destination) {
      return;
    }
    if (blockUnlessFeature('queue_history_sync')) {
      return;
    }
    const reordered = Array.from(resources);
    const [removed] = reordered.splice(result.source.index, 1);
    if (!removed) {
      console.warn('No resource found at source index');
      return;
    }
    reordered.splice(result.destination.index, 0, removed);
    setResources(reordered);

    const queue_id_text = activeQueue?.id_text;
    if (!queue_id_text) {
      console.warn('No queue_id_text provided to ListQueueResources');
      return;
    }

    function getIdText(resource: DTOQueueResource) {
      if (resource.add_by_rss_hash_id) {
        return resource.add_by_rss_hash_id;
      }
      if (resource.clip) {
        return resource.clip.id_text;
      }
      if (resource.item_soundbite) {
        return resource.item_soundbite.id_text;
      }
      if (resource.item) {
        return resource.item.id_text;
      }
      return undefined;
    }

    function getType(resource: DTOQueueResource) {
      if (resource.add_by_rss_hash_id) {
        return 'add_by_rss';
      }
      if (resource.clip) {
        return 'clip';
      }
      if (resource.item_soundbite) {
        return 'item_soundbite';
      }
      if (resource.item) {
        return 'item';
      }
      return undefined;
    }

    const movedType = getType(removed);
    const movedIdText = getIdText(removed);

    if (!movedType || !movedIdText) {
      console.warn('Could not determine moved resource type or id_text');
      return;
    }

    const destIdx = result.destination.index;
    const prevResource = reordered[destIdx - 1];
    const nextResource = reordered[destIdx + 1];

    try {
      let updatedResource: DTOQueueResource | null = null;
      if (destIdx === 0) {
        if (movedType === 'add_by_rss' && removed.add_by_rss_resource_data) {
          updatedResource = await apiRequestService.reqQueueResourceItemAddByRSSAddNext(
            queue_id_text,
            { add_by_rss_resource_data: removed.add_by_rss_resource_data }
          );
        } else if (movedType === 'item') {
          updatedResource = await apiRequestService.reqQueueResourceItemAddNext(
            queue_id_text,
            movedIdText
          );
        } else if (movedType === 'clip') {
          updatedResource = await apiRequestService.reqQueueResourceClipAddNext(
            queue_id_text,
            movedIdText
          );
        } else if (movedType === 'item_soundbite') {
          updatedResource = await apiRequestService.reqQueueResourceItemSoundbiteAddNext(
            queue_id_text,
            movedIdText
          );
        }
      } else if (destIdx === reordered.length - 1) {
        if (movedType === 'add_by_rss' && removed.add_by_rss_resource_data) {
          updatedResource = await apiRequestService.reqQueueResourceItemAddByRSSAddLast(
            queue_id_text,
            { add_by_rss_resource_data: removed.add_by_rss_resource_data }
          );
        } else if (movedType === 'item') {
          updatedResource = await apiRequestService.reqQueueResourceItemAddLast(
            queue_id_text,
            movedIdText
          );
        } else if (movedType === 'clip') {
          updatedResource = await apiRequestService.reqQueueResourceClipAddLast(
            queue_id_text,
            movedIdText
          );
        } else if (movedType === 'item_soundbite') {
          updatedResource = await apiRequestService.reqQueueResourceItemSoundbiteAddLast(
            queue_id_text,
            movedIdText
          );
        }
      } else {
        const prevPosition = prevResource ? prevResource.list_position : undefined;
        const nextPosition = nextResource ? nextResource.list_position : undefined;
        if (
          movedType === 'add_by_rss' &&
          removed.add_by_rss_resource_data &&
          prevPosition !== undefined &&
          nextPosition !== undefined
        ) {
          updatedResource = await apiRequestService.reqQueueResourceItemAddByRSSAddBetween(
            queue_id_text,
            {
              add_by_rss_resource_data: removed.add_by_rss_resource_data,
              position1: String(prevPosition),
              position2: String(nextPosition),
            }
          );
        } else if (
          movedType === 'item' &&
          prevPosition !== undefined &&
          nextPosition !== undefined
        ) {
          updatedResource = await apiRequestService.reqQueueResourceItemAddBetween(
            queue_id_text,
            movedIdText,
            { position1: String(prevPosition), position2: String(nextPosition) }
          );
        } else if (
          movedType === 'clip' &&
          prevPosition !== undefined &&
          nextPosition !== undefined
        ) {
          updatedResource = await apiRequestService.reqQueueResourceClipAddBetween(
            queue_id_text,
            movedIdText,
            { position1: String(prevPosition), position2: String(nextPosition) }
          );
        } else if (
          movedType === 'item_soundbite' &&
          prevPosition !== undefined &&
          nextPosition !== undefined
        ) {
          updatedResource = await apiRequestService.reqQueueResourceItemSoundbiteAddBetween(
            queue_id_text,
            movedIdText,
            { position1: String(prevPosition), position2: String(nextPosition) }
          );
        }
      }

      const updatedReordered = [...reordered];
      if (updatedResource) {
        const updatedListPosition = updatedResource.list_position;
        const movedResource = updatedReordered[destIdx];

        if (!movedResource || !removed) {
          return;
        }

        if (
          movedType === 'add_by_rss' &&
          movedResource.add_by_rss_hash_id === removed.add_by_rss_hash_id
        ) {
          updatedReordered[destIdx] = {
            ...movedResource,
            list_position: updatedListPosition,
          };
        } else if (movedType === 'clip' && movedResource.clip_id === removed.clip_id) {
          updatedReordered[destIdx] = {
            ...movedResource,
            list_position: updatedListPosition,
          };
        } else if (
          movedType === 'item_soundbite' &&
          movedResource.item_soundbite_id === removed.item_soundbite_id
        ) {
          updatedReordered[destIdx] = {
            ...movedResource,
            list_position: updatedListPosition,
          };
        } else if (movedType === 'item' && movedResource.item_id === removed.item_id) {
          updatedReordered[destIdx] = {
            ...movedResource,
            list_position: updatedListPosition,
          };
        }
      }

      setResources(updatedReordered);

      await queueResourcesLoadActive();
    } catch (error) {
      if (!tryHandleMembershipGateError(error)) {
        console.error('Error updating queue order', error);
      }
    }
  };

  const isMusic = getQueueMediumIdFromType(queueMedium) === MediumEnum.Music;
  const listWrapperClassName = isMusic ? styles.listTracks : styles.list;
  const queueListClassName = isMusic ? styles.queueListMusic : styles.queueListAV;
  const emptyMessage = isMusic ? tQueue('empty_music') : tQueue('empty_podcasts');

  return (
    <>
      {showCallToAction && (
        <CallToActionMessage
          message={tAuthentication('login_required')}
          buttonLabel={tAuthentication('login')}
          onButtonClick={() => setModalAuthLogin({ isOpen: true })}
        />
      )}
      {showEmptyMessage && <NoResults message={emptyMessage} role="status" />}
      {showQueueList && (
        <div className={styles.listWrapper}>
          <div className={listWrapperClassName}>
            {showNowPlayingSection && (
              <section className={styles.nowPlayingSection} aria-labelledby="queue-now-playing">
                <h2 className={styles.nowPlayingHeading} id="queue-now-playing">
                  {tQueue('now_playing')}
                </h2>
                {nowPlayingQueueResource !== null ? (
                  <ListQueueResourceRow
                    isEditModeQueue={true}
                    isNowPlayingQueueRow
                    queueResource={nowPlayingQueueResource}
                    removeFromQueue={removeNowPlayingFromQueue}
                  />
                ) : (
                  playerOnlyNowPlayingRow
                )}
              </section>
            )}
            {resources.length > 0 && (
              <DragDropContext onDragEnd={handleDragEnd}>
                <Droppable droppableId="queue-list">
                  {(provided) => (
                    <div
                      ref={provided.innerRef}
                      className={queueListClassName}
                      {...provided.droppableProps}
                    >
                      {resources.map((queueResource, idx) => (
                        <Draggable
                          key={queueResource.id}
                          draggableId={String(queueResource.id)}
                          index={idx}
                        >
                          {(providedDraggable) => (
                            <div
                              ref={providedDraggable.innerRef}
                              {...providedDraggable.draggableProps}
                            >
                              <ListQueueResourceRow
                                queueResource={queueResource}
                                removeFromQueue={() => {
                                  const updatedResources = resources.filter(
                                    (res) => res.id !== queueResource.id
                                  );
                                  setResources(updatedResources);
                                }}
                                isEditModeQueue={true}
                                dragHandleProps={providedDraggable.dragHandleProps}
                                onPlayAndRemove={createPlayAndRemoveHandler(queueResource)}
                              />
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </DragDropContext>
            )}
          </div>
        </div>
      )}
    </>
  );
};
