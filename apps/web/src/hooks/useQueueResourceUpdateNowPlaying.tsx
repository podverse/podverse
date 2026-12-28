import { useCallback, useEffect, useRef } from 'react';

import type {
  DTOChannel,
  DTOClip,
  DTOItem,
  DTOItemSoundbite,
  PlaybackEventKind,
} from '@podverse/helpers';
import {
  deriveMembershipState,
  evaluateFeatureAccess,
  getQueueMediumIdFromMediumId,
  isMeaningfulPlaybackEvent,
  updateQueueResourceAbridgedIndex,
} from '@podverse/helpers';
import { parseMembershipGateError } from '@podverse/helpers-requests';

import { useAccount } from '../contexts/Account';
import { useConfig } from '../contexts/Config';
import { useLocalSettings } from '../contexts/LocalSettings';
import { useQueues } from '../contexts/Queue';
import { useQueueResourcesAbridgedIndex } from '../contexts/QueueResourcesAbridgedIndex';
import { getApiRequestService } from '../factories/apiRequestService';
import { cookieConsentAllowsAnonymousFeatureStorage } from '../lib/cookieConsent/cookieConsentPolicy';
import { crossDevicePlaybackStore } from '../lib/crossDevicePlayback/crossDevicePlaybackStore';
import { clampPlaybackPositionForStorage } from '../lib/playback';
import {
  queuePlaybackWrite,
  queueResourceAlreadyStored,
  rememberQueueResourceStoredKey,
} from '../lib/queue/queuePlaybackWrite';
import { writeAnonymousPlaybackSnapshotFromPlayerState } from '../utils/anonymousPlaybackStorage';
import { buildQueueResourceAbridgedUpdatesFromNowPlayingLike } from '../utils/nowPlayingParamsToAbridgedUpdates';
import {
  clearPlaybackHandoffLocalState,
  writePlaybackHandoffLocalState,
} from './playbackHandoffState';
import { useQueueResourcesAbridgedIndexUpdate } from './useQueueResourcesAbridgedIndexUpdate';

type UpdateNowPlayingCoreParams = {
  mpChannel: DTOChannel | null;
  mpClip: DTOClip | null;
  mpItem: DTOItem | null;
  mpItemSoundbite: DTOItemSoundbite | null;
  mpDuration?: number;
  mpCurrentTime?: number;
};

export type UpdateNowPlayingParams =
  | (UpdateNowPlayingCoreParams & {
      eventKind: 'progress_tick';
      isPlaying: boolean;
    })
  | (UpdateNowPlayingCoreParams & {
      eventKind: Exclude<PlaybackEventKind, 'progress_tick'>;
      isPlaying?: boolean;
    });

export function useQueueResourcesUpdateNowPlaying() {
  const config = useConfig();
  const { cookieConsent } = useLocalSettings();
  const { loggedInAccount } = useAccount();
  const { queues, setActiveQueue } = useQueues();
  const updateAbridgedIndex = useQueueResourcesAbridgedIndexUpdate();
  const {
    queueResourcesAbridgedIndex,
    setQueueResourcesAbridgedIndex,
    serverKnownQueueResourceKeys,
    setServerKnownQueueResourceKeys,
  } = useQueueResourcesAbridgedIndex();

  const queuesRef = useRef(queues);
  const queueSyncAllowedRef = useRef(
    evaluateFeatureAccess('queue_history_sync', deriveMembershipState(loggedInAccount)).allowed
  );
  const queueResourcesAbridgedIndexRef = useRef(queueResourcesAbridgedIndex);
  const serverKnownQueueResourceKeysRef = useRef(serverKnownQueueResourceKeys);
  const allowsAnonymousFeatureStorageRef = useRef(
    cookieConsentAllowsAnonymousFeatureStorage(
      config.public.cookieConsent.bannerEnabled,
      cookieConsent
    )
  );

  useEffect(() => {
    queuesRef.current = queues;
  }, [queues]);
  useEffect(() => {
    queueSyncAllowedRef.current = evaluateFeatureAccess(
      'queue_history_sync',
      deriveMembershipState(loggedInAccount)
    ).allowed;
  }, [loggedInAccount]);
  useEffect(() => {
    if (loggedInAccount === null) {
      clearPlaybackHandoffLocalState();
    }
  }, [loggedInAccount]);
  useEffect(() => {
    queueResourcesAbridgedIndexRef.current = queueResourcesAbridgedIndex;
  }, [queueResourcesAbridgedIndex]);
  useEffect(() => {
    serverKnownQueueResourceKeysRef.current = serverKnownQueueResourceKeys;
  }, [serverKnownQueueResourceKeys]);
  useEffect(() => {
    allowsAnonymousFeatureStorageRef.current = cookieConsentAllowsAnonymousFeatureStorage(
      config.public.cookieConsent.bannerEnabled,
      cookieConsent
    );
  }, [config.public.cookieConsent.bannerEnabled, cookieConsent]);

  return useCallback(async (params: UpdateNowPlayingParams) => {
    if (!crossDevicePlaybackStore.isLocalPlaybackWriteAllowed()) {
      return;
    }

    const apiRequestService = getApiRequestService();

    const { mpChannel, mpClip, mpItem, mpItemSoundbite, mpDuration, mpCurrentTime, eventKind } =
      params;
    const isPlaying = params.eventKind === 'progress_tick' ? params.isPlaying : undefined;

    if (!isMeaningfulPlaybackEvent(eventKind, { isPlaying })) {
      return;
    }

    const lastPlayedAtIso = new Date().toISOString();

    const storedPlaybackPosition =
      mpCurrentTime !== undefined
        ? clampPlaybackPositionForStorage(
            mpCurrentTime,
            mpDuration !== undefined && Number.isFinite(mpDuration) ? mpDuration : undefined
          )
        : undefined;

    const activeQueue = queuesRef.current.find((q) => {
      return (
        q.medium_id === (mpChannel?.medium_id && getQueueMediumIdFromMediumId(mpChannel?.medium_id))
      );
    });

    const storedLookup = {
      clipId: mpClip?.id ?? null,
      soundbiteId: mpItemSoundbite?.id ?? null,
      itemId: mpItem?.id ?? null,
    };
    const playbackWrite = queuePlaybackWrite({
      queueSyncAllowed: queueSyncAllowedRef.current,
      resourceAlreadyStored: queueResourceAlreadyStored(
        serverKnownQueueResourceKeysRef.current,
        storedLookup
      ),
    });

    const writeLocalSnapshot = (): void => {
      const hasPlayable = mpClip || mpItem || mpItemSoundbite;
      if (!hasPlayable) {
        return;
      }
      const updates = buildQueueResourceAbridgedUpdatesFromNowPlayingLike(
        params,
        queueResourcesAbridgedIndexRef.current
      );
      setQueueResourcesAbridgedIndex(
        updateQueueResourceAbridgedIndex(queueResourcesAbridgedIndexRef.current, updates)
      );
      if (allowsAnonymousFeatureStorageRef.current) {
        writeAnonymousPlaybackSnapshotFromPlayerState(params);
      }
    };

    if (playbackWrite === 'local_only') {
      writeLocalSnapshot();
      return;
    }

    // A member with no queue for this medium does not keep an anonymous snapshot.
    if (playbackWrite === 'member_server' && !activeQueue) {
      return;
    }

    if (!activeQueue) {
      writeLocalSnapshot();
      return;
    }

    updateAbridgedIndex();
    if (playbackWrite === 'member_server') {
      writePlaybackHandoffLocalState({
        itemIdText: mpItem?.id_text,
        itemTitle: mpItem?.title,
        lastPlayedAt: lastPlayedAtIso,
      });
    }

    apiRequestService.reqQueueUpdateIsActiveQueue(activeQueue.id_text, true);
    setActiveQueue({
      ...activeQueue,
      is_active_queue: true,
    });

    const nowPlayingBody = {
      playback_position: storedPlaybackPosition?.toString(),
      media_file_duration: mpDuration?.toString(),
      last_played_at: lastPlayedAtIso,
      playback_event_kind: eventKind,
    };

    try {
      if (mpClip) {
        await apiRequestService.reqQueueResourceClipAddNowPlaying(
          activeQueue.id_text,
          mpClip.id_text,
          nowPlayingBody
        );
      } else if (mpItemSoundbite) {
        await apiRequestService.reqQueueResourceItemSoundbiteAddNowPlaying(
          activeQueue.id_text,
          mpItemSoundbite.id_text,
          nowPlayingBody
        );
      } else if (mpItem) {
        await apiRequestService.reqQueueResourceItemAddNowPlaying(
          activeQueue.id_text,
          mpItem.id_text,
          nowPlayingBody
        );
      }
      setServerKnownQueueResourceKeys((current) =>
        rememberQueueResourceStoredKey(current, storedLookup)
      );
    } catch (error: unknown) {
      if (playbackWrite === 'stored_row_server' && parseMembershipGateError(error) !== null) {
        writeLocalSnapshot();
        return;
      }
      throw error;
    }
  }, []);
}
