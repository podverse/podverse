import { useCallback, useEffect, useRef } from 'react';

import type { DTOClip, DTOItem, DTOItemSoundbite, PlaybackEventKind } from '@podverse/helpers';
import { deriveMembershipState, evaluateFeatureAccess } from '@podverse/helpers';

import { useAccount } from '../contexts/Account';
import { useQueues } from '../contexts/Queue';
import { getApiRequestService } from '../factories/apiRequestService';
import { crossDevicePlaybackStore } from '../lib/crossDevicePlayback/crossDevicePlaybackStore';
import { useQueueResourcesAbridgedIndexUpdate } from './useQueueResourcesAbridgedIndexUpdate';

export type MoveNowPlayingToHistoryCallbackParams = {
  completed?: boolean;
  mpClip: DTOClip | null;
  mpItem: DTOItem | null;
  mpItemSoundbite: DTOItemSoundbite | null;
};

export function useQueueResourcesMoveNowPlayingToHistory() {
  const { loggedInAccount } = useAccount();
  const { activeQueue } = useQueues();
  const updateAbridgedIndex = useQueueResourcesAbridgedIndexUpdate();

  const activeQueueRef = useRef(activeQueue);
  const loggedInAccountRef = useRef(loggedInAccount);
  const queueSyncAllowedRef = useRef(
    evaluateFeatureAccess('queue_history_sync', deriveMembershipState(loggedInAccount)).allowed
  );

  useEffect(() => {
    activeQueueRef.current = activeQueue;
  }, [activeQueue]);
  useEffect(() => {
    loggedInAccountRef.current = loggedInAccount;
    queueSyncAllowedRef.current = evaluateFeatureAccess(
      'queue_history_sync',
      deriveMembershipState(loggedInAccount)
    ).allowed;
  }, [loggedInAccount]);

  return useCallback(async (params: MoveNowPlayingToHistoryCallbackParams) => {
    if (!crossDevicePlaybackStore.isLocalPlaybackWriteAllowed()) {
      return;
    }

    const apiRequestService = getApiRequestService();
    const { completed, mpClip, mpItem, mpItemSoundbite } = params;
    const isLiveItem = !!mpItem?.live_item;
    const eventKind: PlaybackEventKind = completed ? 'complete' : 'skip';
    const lastPlayedAtIso = new Date().toISOString();

    if (!loggedInAccountRef.current || !activeQueueRef.current || isLiveItem) {
      return;
    }

    if (!queueSyncAllowedRef.current) {
      return;
    }

    updateAbridgedIndex(completed);

    if (mpClip) {
      await apiRequestService.reqQueueResourceClipAddHistory(
        activeQueueRef.current.id_text,
        mpClip.id_text,
        {
          playback_position: mpClip.start_time,
          last_played_at: lastPlayedAtIso,
          playback_event_kind: eventKind,
          ...(completed !== undefined ? { completed } : {}),
        }
      );
    } else if (mpItemSoundbite) {
      await apiRequestService.reqQueueResourceItemSoundbiteAddHistory(
        activeQueueRef.current.id_text,
        mpItemSoundbite.id_text,
        {
          playback_position: mpItemSoundbite.start_time,
          last_played_at: lastPlayedAtIso,
          playback_event_kind: eventKind,
          ...(completed !== undefined ? { completed } : {}),
        }
      );
    } else if (mpItem) {
      await apiRequestService.reqQueueResourceItemAddHistory(
        activeQueueRef.current.id_text,
        mpItem.id_text,
        {
          last_played_at: lastPlayedAtIso,
          playback_event_kind: eventKind,
          ...(completed ? { playback_position: '0' } : {}),
          ...(completed !== undefined ? { completed } : {}),
        }
      );
    }
  }, []);
}
