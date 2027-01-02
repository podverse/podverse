'use client';

import { useCallback, useRef } from 'react';

import type { PlaybackEventKind } from '@podverse/helpers';
import {
  deriveMembershipState,
  evaluateFeatureAccess,
  getAddByRSSHashId,
  getAddByRSSHashIdsForResourceData,
  getQueueForMedium,
  isMeaningfulPlaybackEvent,
} from '@podverse/helpers';

import { useAccount } from '../contexts/Account';
import { useMediaPlayer } from '../contexts/MediaPlayer';
import { useQueues } from '../contexts/Queue';
import { useQueueResourcesAbridgedIndex } from '../contexts/QueueResourcesAbridgedIndex';
import { getApiRequestService } from '../factories/apiRequestService';
import { crossDevicePlaybackStore } from '../lib/crossDevicePlayback/crossDevicePlaybackStore';
import {
  queuePlaybackWrite,
  queueResourceAlreadyStored,
  rememberQueueResourceStoredKey,
} from '../lib/queue/queuePlaybackWrite';
import { useMarkQueueResourcePlayed } from './useMarkQueueResourcePlayed';

const mediaFileDurationField = (
  durationSeconds: number
): { media_file_duration: string } | Record<string, never> => {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return {};
  }
  return { media_file_duration: String(durationSeconds) };
};

/**
 * Returns callbacks to save add-by-RSS playback position and to add to history on ended.
 */
export function useAddByRSSPositionSave() {
  const { mpAddByRSS, mpDuration } = useMediaPlayer();
  const { queues } = useQueues();
  const { loggedInAccount } = useAccount();
  const { serverKnownQueueResourceKeys, setServerKnownQueueResourceKeys } =
    useQueueResourcesAbridgedIndex();
  const markQueueResourcePlayed = useMarkQueueResourcePlayed();
  const queueSyncAllowedRef = useRef(false);
  queueSyncAllowedRef.current = evaluateFeatureAccess(
    'queue_history_sync',
    deriveMembershipState(loggedInAccount)
  ).allowed;
  const serverKnownKeysRef = useRef(serverKnownQueueResourceKeys);
  serverKnownKeysRef.current = serverKnownQueueResourceKeys;

  const savePosition = useCallback(
    (
      positionSeconds: number,
      eventKind: 'play' | 'pause' | 'progress_tick' | 'seek',
      isPlaying?: boolean
    ) => {
      if (!crossDevicePlaybackStore.isLocalPlaybackWriteAllowed()) {
        return;
      }

      const apiRequestService = getApiRequestService();
      if (!loggedInAccount || !mpAddByRSS?.resourceData) return;
      if (!isMeaningfulPlaybackEvent(eventKind, { isPlaying })) {
        return;
      }
      const mediumId = mpAddByRSS.resourceData.medium_id;
      if (typeof mediumId !== 'number') return;
      const queue = getQueueForMedium(queues, mediumId);
      if (!queue?.id_text) return;
      const resourceAlreadyStored = getAddByRSSHashIdsForResourceData(mpAddByRSS.resourceData).some(
        (hashId) => queueResourceAlreadyStored(serverKnownKeysRef.current, { addByRssHash: hashId })
      );
      const playbackWrite = queuePlaybackWrite({
        queueSyncAllowed: queueSyncAllowedRef.current,
        resourceAlreadyStored,
      });
      if (playbackWrite === 'local_only') {
        return;
      }
      const lastPlayedAtIso = new Date().toISOString();
      apiRequestService
        .reqQueueResourceItemAddByRSSAddNowPlaying(queue.id_text, {
          add_by_rss_resource_data: mpAddByRSS.resourceData,
          ...mediaFileDurationField(mpDuration),
          playback_position: String(positionSeconds),
          last_played_at: lastPlayedAtIso,
          playback_event_kind: eventKind,
        })
        .then(() => {
          if (playbackWrite === 'member_server') {
            setServerKnownQueueResourceKeys((current) =>
              rememberQueueResourceStoredKey(current, {
                addByRssHash: getAddByRSSHashId(mpAddByRSS.resourceData),
              })
            );
          }
        })
        .catch(() => {
          // Best-effort
        });
    },
    [loggedInAccount, mpAddByRSS, mpDuration, queues]
  );

  const handleEnded = useCallback(
    async (_positionSeconds: number) => {
      if (!crossDevicePlaybackStore.isLocalPlaybackWriteAllowed()) {
        return;
      }

      const apiRequestService = getApiRequestService();
      if (!loggedInAccount || !mpAddByRSS?.resourceData) return;
      const mediumId = mpAddByRSS.resourceData.medium_id;
      if (typeof mediumId !== 'number') return;
      const queue = getQueueForMedium(queues, mediumId);
      if (!queue?.id_text) return;
      if (!queueSyncAllowedRef.current) return;
      const lastPlayedAtIso = new Date().toISOString();
      const eventKind: PlaybackEventKind = 'complete';
      try {
        await apiRequestService.reqQueueResourceItemAddByRSSAddHistory(queue.id_text, {
          add_by_rss_resource_data: mpAddByRSS.resourceData,
          ...mediaFileDurationField(mpDuration),
          playback_position: '0',
          completed: true,
          last_played_at: lastPlayedAtIso,
          playback_event_kind: eventKind,
        });
        markQueueResourcePlayed({
          duration: null,
          hash: getAddByRSSHashId(mpAddByRSS.resourceData),
          kind: 'add_by_rss',
        });
      } catch {
        // Best-effort
      }
    },
    [loggedInAccount, markQueueResourcePlayed, mpAddByRSS, mpDuration, queues]
  );

  const handleClose = useCallback(
    async (positionSeconds: number) => {
      const apiRequestService = getApiRequestService();
      if (!loggedInAccount || !mpAddByRSS?.resourceData) return;
      const mediumId = mpAddByRSS.resourceData.medium_id;
      if (typeof mediumId !== 'number') return;
      const queue = getQueueForMedium(queues, mediumId);
      if (!queue?.id_text) return;
      if (!queueSyncAllowedRef.current) return;
      const playbackPosition = Number.isFinite(positionSeconds) ? String(positionSeconds) : '0';
      const lastPlayedAtIso = new Date().toISOString();
      const eventKind: PlaybackEventKind = 'skip';
      await apiRequestService
        .reqQueueResourceItemAddByRSSAddHistory(queue.id_text, {
          add_by_rss_resource_data: mpAddByRSS.resourceData,
          ...mediaFileDurationField(mpDuration),
          playback_position: playbackPosition,
          completed: false,
          last_played_at: lastPlayedAtIso,
          playback_event_kind: eventKind,
        })
        .catch(() => {
          // Best-effort
        });
    },
    [loggedInAccount, mpAddByRSS, mpDuration, queues]
  );

  return { savePosition, handleEnded, handleClose };
}
