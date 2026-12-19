import { useCallback, useMemo } from 'react';

import { getAddByRSSHashId } from '@podverse/helpers';
import type { AddByRSSResourceData } from '@podverse/helpers/dto';
import { MediumEnum } from '@podverse/helpers/medium';
import { getQueueForMedium } from '@podverse/helpers/queue';

import { useAuth } from '../auth/AuthProvider';
import { useQueues } from '../contexts/QueuesProvider';
import type { MobileAuthRequestContext, MoveNowPlayingToHistoryTarget } from '../data';
import { queueRepository } from '../data';
import { queueForHistoryMove } from '../lib/queue/queueForHistoryMove';
import { createInFlightGuard } from '../lib/rateLimit/createInFlightGuard';
import { useQueueResourcesLoadActive } from './useQueueResourcesLoadActive';

export type QueueMutationMediaType = 'episodes' | 'tracks' | 'clips';
export type QueueMutationKind = 'item' | 'clip';

const mediumIdForMutation = (
  kind: QueueMutationKind,
  mediaType: QueueMutationMediaType
): number => {
  // Clips always live in the AV queue; tracks map to the Music queue, everything else to AV.
  if (kind === 'clip') {
    return MediumEnum.Podcast;
  }
  return mediaType === 'tracks' ? MediumEnum.Music : MediumEnum.Podcast;
};

/**
 * Queue mutation hook (add next/last, mark played state, move now-playing to history). Resolves the
 * target queue by medium via `getQueueForMedium` from the store, delegates the write to
 * `queueRepository` (which force-refreshes SQLite + projects the native cache), then refreshes the
 * store through the load-active hook. Screens call this — never `req*` directly. Anonymous callers
 * are no-ops because server-backed queues require authentication.
 *
 * Add and mark-as-played are keyed in-flight so a double-tap cannot fire parallel writes. Add by
 * RSS items are written with their resource data, because they have no catalog id.
 */
export function useQueueMutations() {
  const { accessToken, clearSession, refreshToken, setTokens, status } = useAuth();
  const { activeQueue, queues } = useQueues();
  const loadActive = useQueueResourcesLoadActive();
  const guard = useMemo(() => createInFlightGuard(), []);

  const buildContext = useCallback(
    (): MobileAuthRequestContext => ({ accessToken, clearSession, refreshToken, setTokens }),
    [accessToken, clearSession, refreshToken, setTokens]
  );

  const addToQueue = useCallback(
    async (
      position: 'next' | 'last',
      idText: string,
      kind: QueueMutationKind,
      mediaType: QueueMutationMediaType
    ): Promise<boolean> => {
      if (status !== 'authenticated') {
        return false;
      }

      const result = await guard.run(`add:${position}:${idText}`, async () => {
        const mediumId = mediumIdForMutation(kind, mediaType);
        const queue = getQueueForMedium(queues, mediumId);
        if (queue === null) {
          return false;
        }

        const context = buildContext();
        if (kind === 'clip') {
          await (position === 'next'
            ? queueRepository.addClipNext(context, queue.id_text, idText)
            : queueRepository.addClipLast(context, queue.id_text, idText));
        } else {
          await (position === 'next'
            ? queueRepository.addItemNext(context, queue.id_text, idText)
            : queueRepository.addItemLast(context, queue.id_text, idText));
        }

        await loadActive(mediumId);
        return true;
      });
      return result === false ? false : result;
    },
    [buildContext, guard, loadActive, queues, status]
  );

  const addToQueueNext = useCallback(
    (idText: string, kind: QueueMutationKind, mediaType: QueueMutationMediaType) =>
      addToQueue('next', idText, kind, mediaType),
    [addToQueue]
  );

  const addToQueueLast = useCallback(
    (idText: string, kind: QueueMutationKind, mediaType: QueueMutationMediaType) =>
      addToQueue('last', idText, kind, mediaType),
    [addToQueue]
  );

  const addAddByRssToQueue = useCallback(
    async (
      position: 'next' | 'last',
      resourceData: AddByRSSResourceData,
      medium: 'av' | 'music'
    ): Promise<boolean> => {
      if (status !== 'authenticated') {
        return false;
      }

      const hashId = getAddByRSSHashId(resourceData);
      const result = await guard.run(`add:${position}:add-by-rss:${hashId}`, async () => {
        const mediumId = medium === 'music' ? MediumEnum.Music : MediumEnum.Podcast;
        const queue = getQueueForMedium(queues, mediumId);
        if (queue === null) {
          return false;
        }

        const context = buildContext();
        await (position === 'next'
          ? queueRepository.addAddByRssNext(context, queue.id_text, resourceData)
          : queueRepository.addAddByRssLast(context, queue.id_text, resourceData));

        await loadActive(mediumId);
        return true;
      });
      return result === false ? false : result;
    },
    [buildContext, guard, loadActive, queues, status]
  );

  const addAddByRssToQueueNext = useCallback(
    (resourceData: AddByRSSResourceData, medium: 'av' | 'music') =>
      addAddByRssToQueue('next', resourceData, medium),
    [addAddByRssToQueue]
  );

  const addAddByRssToQueueLast = useCallback(
    (resourceData: AddByRSSResourceData, medium: 'av' | 'music') =>
      addAddByRssToQueue('last', resourceData, medium),
    [addAddByRssToQueue]
  );

  const markAsPlayed = useCallback(
    async (
      idText: string,
      kind: QueueMutationKind,
      mediaType: QueueMutationMediaType,
      completed = true
    ): Promise<boolean> => {
      if (status !== 'authenticated') {
        return false;
      }

      const result = await guard.run(`mark:${idText}`, async () => {
        const mediumId = mediumIdForMutation(kind, mediaType);
        const queue = getQueueForMedium(queues, mediumId);
        if (queue === null) {
          return false;
        }

        await queueRepository.markAsPlayed(buildContext(), queue.id_text, {
          completed,
          idText,
          kind,
        });
        await loadActive(mediumId);
        return true;
      });
      return result === false ? false : result;
    },
    [buildContext, guard, loadActive, queues, status]
  );

  const markAddByRssAsPlayed = useCallback(
    async (
      resourceData: AddByRSSResourceData,
      medium: 'av' | 'music',
      completed = true
    ): Promise<boolean> => {
      if (status !== 'authenticated') {
        return false;
      }

      const hashId = getAddByRSSHashId(resourceData);
      const result = await guard.run(`mark:add-by-rss:${hashId}`, async () => {
        const mediumId = medium === 'music' ? MediumEnum.Music : MediumEnum.Podcast;
        const queue = getQueueForMedium(queues, mediumId);
        if (queue === null) {
          return false;
        }

        await queueRepository.markAsPlayed(buildContext(), queue.id_text, {
          completed,
          kind: 'add_by_rss',
          resourceData,
        });
        await loadActive(mediumId);
        return true;
      });
      return result === false ? false : result;
    },
    [buildContext, guard, loadActive, queues, status]
  );

  const moveNowPlayingToHistory = useCallback(
    async (target: MoveNowPlayingToHistoryTarget, mediumId?: number): Promise<boolean> => {
      if (status !== 'authenticated') {
        return false;
      }

      const queue = queueForHistoryMove(queues, activeQueue, mediumId);
      if (queue === null) {
        return false;
      }

      await queueRepository.moveNowPlayingToHistory(buildContext(), queue.id_text, target);
      await loadActive(queue.medium_id);
      return true;
    },
    [activeQueue, buildContext, loadActive, queues, status]
  );

  return {
    addAddByRssToQueueLast,
    addAddByRssToQueueNext,
    addToQueueLast,
    addToQueueNext,
    markAddByRssAsPlayed,
    markAsPlayed,
    moveNowPlayingToHistory,
  };
}
