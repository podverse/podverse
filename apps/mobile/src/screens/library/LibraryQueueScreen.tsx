import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';

import type { DTOQueueResource } from '@podverse/helpers/dto';
import type { QueueListMedium } from '@podverse/helpers/medium';
import { DEFAULT_QUEUE_LIST_MEDIUM, getQueueMediumIdFromType } from '@podverse/helpers/medium';

import { useAuth } from '../../auth/AuthProvider';
import { QueueHistoryMembershipBanner } from '../../components/feedback/QueueHistoryMembershipBanner';
import type { OptionChipOption } from '../../components/form/OptionChipGroup';
import { OptionChipGroup } from '../../components/form/OptionChipGroup';
import { FillList, ReorderHandle, SwipeActionRow } from '../../components/primitives';
import type { ReorderDropEvent } from '../../components/reorder/ReorderableSections';
import { ReorderableSections } from '../../components/reorder/ReorderableSections';
import { SectionHeading } from '../../components/section/SectionHeading';
import { AuthAwareLoadState } from '../../components/state/AuthAwareLoadState';
import { ListEmpty } from '../../components/state/ListEmpty';
import { ListError } from '../../components/state/ListError';
import { LoadingSection } from '../../components/state/LoadingSection';
import { useQueues } from '../../contexts/QueuesProvider';
import type { MobileAuthRequestContext } from '../../data';
import { queueRepository } from '../../data';
import { usePrimaryQueue } from '../../hooks/usePrimaryQueue';
import { useQueueResourcesAbridgedIndex } from '../../hooks/useQueueResourcesAbridgedIndex';
import { useQueueResourcesLoadActive } from '../../hooks/useQueueResourcesLoadActive';
import { shouldReplaceCachedValue } from '../../lib/cachedValue';
import { resolveListFill } from '../../lib/listFill';
import {
  type PlaybackTargetQueueRow,
  playbackTargetToQueueHomeRow,
  queueMediumIdForPlaybackTarget,
} from '../../lib/queue/playbackTargetQueueRow';
import { showQueueHistoryMembershipBanner } from '../../lib/queue/queueHistoryMembershipBanner';
import { splitQueueScreenResources } from '../../lib/queue/queueScreenResources';
import type { QueueReorderMutation } from '../../lib/reorder/resolveQueueDrop';
import { resolveQueueDrop } from '../../lib/reorder/resolveQueueDrop';
import type { QueueResourceHomeRow } from '../../lib/rows/homeRowMappers';
import { queueResourceToHomeRow } from '../../lib/rows/homeRowMappers';
import { useMembershipGate } from '../../membership/MembershipGateProvider';
import { useAccessTier } from '../../membership/useAccessTier';
import type { LibraryStackParamList } from '../../navigation';
import { SlideUpDismissContent } from '../../navigation/SlideUpDismissContent';
import { useSlideUpDismissScroll } from '../../navigation/SlideUpDismissGesture';
import { usePlaybackRowDisplay } from '../../playback/crossDevice/useCrossDevicePlayerDisplay';
import { usePlaybackRow, usePlaybackSession } from '../../playback/PlaybackProvider';
import { listChipRowBottomGap, screenBodyInsets } from '../../theme/screenLayout';
import { useTheme } from '../../theme/useTheme';
import { HomeFeedRow } from '../home/HomeFeedRow';

type LibraryQueueScreenProps = NativeStackScreenProps<LibraryStackParamList, 'LibraryQueue'>;

type QueueRow = QueueResourceHomeRow;
type QueueActionNoticeKey = 'errors.generic' | 'features.queue.remove_error';

const ACTION_MOVE_DOWN = 'moveDown';
const ACTION_MOVE_UP = 'moveUp';
const REORDER_DROP_SECTION_ID = 'queue';
const REORDER_LIST_SENTINEL = 'library-queue-reorder-root';

const queueListKeyExtractor = (entry: string): string => entry;
const queueRowKeyExtractor = (row: QueueRow): string => row.id;
const noopQueuePress = (): void => undefined;

type LibraryQueueRowProps = {
  onPlayAndRemove: (resource: DTOQueueResource) => void;
  onSwipeRemove: (resource: DTOQueueResource) => Promise<void>;
  removeLabel: string;
  resource: DTOQueueResource;
  row: QueueRow;
};

function LibraryQueueRow({
  onPlayAndRemove,
  onSwipeRemove,
  removeLabel,
  resource,
  row,
}: LibraryQueueRowProps) {
  const handlePlay = useCallback(() => {
    onPlayAndRemove(resource);
  }, [onPlayAndRemove, resource]);
  const handleRemove = useCallback(() => {
    return onSwipeRemove(resource);
  }, [onSwipeRemove, resource]);

  return (
    <SwipeActionRow
      onRemove={handleRemove}
      removeLabel={removeLabel}
      testID={`queue-row-${row.queueResourceId}-swipe`}
    >
      <HomeFeedRow
        customActions={null}
        mediaType={row.mediaType}
        onPlayPress={handlePlay}
        onPress={handlePlay}
        onQueuePress={noopQueuePress}
        row={row}
        trailing={<ReorderHandle testID={`queue-row-${row.queueResourceId}-reorder`} />}
      />
    </SwipeActionRow>
  );
}

type LibraryNowPlayingQueueRowProps = {
  onPlayToggle: () => void;
  onSwipeRemove?: (resource: DTOQueueResource) => Promise<void>;
  removeLabel: string;
  resource: DTOQueueResource | null;
  row: QueueRow | PlaybackTargetQueueRow;
};

function LibraryNowPlayingQueueRow({
  onPlayToggle,
  onSwipeRemove,
  removeLabel,
  resource,
  row,
}: LibraryNowPlayingQueueRowProps) {
  const handleRemove = useCallback(() => {
    if (resource === null || onSwipeRemove === undefined) {
      return Promise.resolve();
    }
    return onSwipeRemove(resource);
  }, [onSwipeRemove, resource]);

  const feedRow = (
    <HomeFeedRow
      customActions={null}
      mediaType={row.mediaType}
      onPlayPress={onPlayToggle}
      onPress={onPlayToggle}
      onQueuePress={noopQueuePress}
      row={row}
      testID={
        resource !== null ? `queue-now-playing-row-${resource.id}` : 'queue-now-playing-row-player'
      }
    />
  );

  if (resource === null || onSwipeRemove === undefined) {
    return feedRow;
  }

  return (
    <SwipeActionRow
      onRemove={handleRemove}
      removeLabel={removeLabel}
      testID={`queue-now-playing-row-${resource.id}-swipe`}
    >
      {feedRow}
    </SwipeActionRow>
  );
}

export function QueueScreenBody() {
  const { t } = useTranslation();
  const dismissScroll = useSlideUpDismissScroll();
  const { styles: themeStyles, tokens } = useTheme();
  const { accessToken, clearSession, refreshToken, setTokens, status } = useAuth();
  const queueResourcesAbridgedIndex = useQueueResourcesAbridgedIndex();
  const { activeQueue, activeQueueUpcomingResources } = useQueues();
  const { fetchActiveQueueListMedium } = usePrimaryQueue();
  const { handleGateError, openGate } = useMembershipGate();
  const { canUse, evaluateFeature, isTierKnown } = useAccessTier();
  const { pause, playQueueResourceFromQueue, resume } = usePlaybackSession();
  const { activeTarget } = usePlaybackRow();
  const { activeMediaId: playingContentId, isPlaying } = usePlaybackRowDisplay();
  const loadActiveQueueResources = useQueueResourcesLoadActive();
  const dragTapBlockUntilRef = useRef<number>(0);
  const queueResourcesRef = useRef<readonly DTOQueueResource[]>([]);
  const loadRequestIdRef = useRef(0);
  const [selectedMedium, setSelectedMedium] = useState<QueueListMedium>(DEFAULT_QUEUE_LIST_MEDIUM);
  /** Medium whose rows are already in `queueResources`. Stays stale across a chip tap until load settles. */
  const [settledMedium, setSettledMedium] = useState<QueueListMedium | null>(null);
  const [queueResources, setQueueResources] = useState<readonly DTOQueueResource[]>([]);
  const [nowPlayingQueueResource, setNowPlayingQueueResource] = useState<DTOQueueResource | null>(
    null
  );
  const [isMediumReady, setIsMediumReady] = useState<boolean>(false);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isDragActive, setIsDragActive] = useState<boolean>(false);
  const [isSavingOrder, setIsSavingOrder] = useState<boolean>(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [actionNoticeKey, setActionNoticeKey] = useState<QueueActionNoticeKey | null>(null);

  const selectedMediumId = getQueueMediumIdFromType(selectedMedium);
  const playerMediumId =
    activeTarget === null ? null : queueMediumIdForPlaybackTarget(activeTarget);
  const viewedQueueMatchesPlayerMedium =
    selectedMediumId !== null && playerMediumId !== null && selectedMediumId === playerMediumId;

  useEffect(() => {
    // The load that settles a medium commits its rows and spinner together. Ignore context
    // writes while that load is in flight so the screen cannot paint an intermediate frame.
    if (isInitialLoading) {
      return;
    }

    const expectedMediumId = getQueueMediumIdFromType(selectedMedium);
    if (
      expectedMediumId === null ||
      activeQueue === null ||
      activeQueue.medium_id !== expectedMediumId
    ) {
      return;
    }

    const split = splitQueueScreenResources(activeQueueUpcomingResources, {
      playingContentId,
      viewedQueueMatchesPlayerMedium,
    });
    if (shouldReplaceCachedValue(queueResourcesRef.current, split.upcoming)) {
      queueResourcesRef.current = split.upcoming;
      setQueueResources(split.upcoming);
    }
    setNowPlayingQueueResource((previous) =>
      shouldReplaceCachedValue(previous, split.nowPlaying) ? split.nowPlaying : previous
    );
  }, [
    activeQueue,
    activeQueueUpcomingResources,
    isInitialLoading,
    playingContentId,
    selectedMedium,
    viewedQueueMatchesPlayerMedium,
  ]);

  // Open on the account active-queue medium (even with no now-playing row); else podcasts.
  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      void (async () => {
        const nextMedium = await fetchActiveQueueListMedium();
        if (!isMounted) {
          return;
        }
        setSelectedMedium((previousMedium) => {
          if (previousMedium !== nextMedium) {
            loadRequestIdRef.current += 1;
            queueResourcesRef.current = [];
            setQueueResources([]);
            setNowPlayingQueueResource(null);
            setIsInitialLoading(true);
            setErrorKey(null);
          }
          return nextMedium;
        });
        setIsMediumReady(true);
      })();

      return () => {
        isMounted = false;
      };
    }, [fetchActiveQueueListMedium])
  );
  const styles = useMemo(() => {
    const bodyInsets = screenBodyInsets(tokens.spacing);
    return StyleSheet.create({
      container: {
        backgroundColor: themeStyles.screen.backgroundColor,
        flex: 1,
      },
      headerSection: {
        gap: tokens.spacing.base,
        paddingBottom: listChipRowBottomGap(tokens.spacing),
        paddingTop: bodyInsets.paddingTop,
      },
      nowPlayingHeading: {
        marginBottom: tokens.spacing.lg,
      },
      listContent: {
        flexGrow: 1,
        paddingBottom: tokens.spacing['2xl'],
        paddingHorizontal: bodyInsets.paddingHorizontal,
      },
      notice: {
        color: themeStyles.textSecondary.color,
        fontSize: 13,
        marginTop: tokens.spacing.sm,
        paddingHorizontal: bodyInsets.paddingHorizontal,
      },
    });
  }, [themeStyles, tokens]);

  const queueRows = useMemo<QueueRow[]>(() => {
    return queueResources.flatMap((resource) => {
      const row = queueResourceToHomeRow(resource, 'queue', {
        addByRssPrivateTitle: t('features.add_by_rss.private_item_placeholder'),
      });
      return row === null ? [] : [row];
    });
  }, [queueResources, t]);

  const queueResourcesById = useMemo(() => {
    return new Map(queueResources.map((resource) => [resource.id, resource]));
  }, [queueResources]);

  const reorderData = useMemo<readonly string[]>(() => {
    return queueRows.length > 0 ? [REORDER_LIST_SENTINEL] : [];
  }, [queueRows.length]);

  const mediumOptions = useMemo<readonly OptionChipOption<QueueListMedium>[]>(
    () => [
      { label: t('media.podcast.podcasts'), testID: 'library-queue-medium-av', value: 'av' },
      { label: t('media.music.music'), testID: 'library-queue-medium-music', value: 'music' },
    ],
    [t]
  );

  const loadQueue = useCallback(
    async (options?: { refresh?: boolean }) => {
      if (!isMediumReady) {
        return;
      }

      const requestId = loadRequestIdRef.current + 1;
      loadRequestIdRef.current = requestId;
      const isCurrent = () => loadRequestIdRef.current === requestId;

      if (options?.refresh === true) {
        setIsRefreshing(true);
      } else {
        setIsInitialLoading(true);
      }
      setErrorKey(null);

      try {
        const result = await loadActiveQueueResources(
          getQueueMediumIdFromType(selectedMedium) ?? undefined
        );
        if (!isCurrent()) {
          return;
        }

        // Commit filtered rows in the same turn as clearing the spinner so ListEmpty cannot paint
        // an empty frame while the context→local effect has not run yet.
        const split = splitQueueScreenResources(result.upcomingResources, {
          playingContentId,
          viewedQueueMatchesPlayerMedium,
        });
        queueResourcesRef.current = split.upcoming;
        setQueueResources(split.upcoming);
        setNowPlayingQueueResource(split.nowPlaying);
        setSettledMedium(selectedMedium);
      } catch {
        if (!isCurrent()) {
          return;
        }
        setErrorKey('errors.generic');
        setSettledMedium(selectedMedium);
      } finally {
        if (isCurrent()) {
          setIsInitialLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [
      isMediumReady,
      loadActiveQueueResources,
      playingContentId,
      selectedMedium,
      viewedQueueMatchesPlayerMedium,
    ]
  );

  const buildAuthContext = useCallback(
    (): MobileAuthRequestContext => ({
      accessToken,
      clearSession,
      refreshToken,
      setTokens,
    }),
    [accessToken, clearSession, refreshToken, setTokens]
  );

  const removeResourceFromMemory = useCallback(
    (resourceId: number): { index: number; resource: DTOQueueResource } | null => {
      const current = queueResourcesRef.current;
      const index = current.findIndex((resource) => resource.id === resourceId);
      if (index < 0) {
        return null;
      }

      const resource = current[index];
      if (resource === undefined) {
        return null;
      }
      const next = [...current.slice(0, index), ...current.slice(index + 1)];
      queueResourcesRef.current = next;
      setQueueResources(next);
      return { index, resource };
    },
    []
  );

  const restoreResourceToMemory = useCallback(
    (snapshot: { index: number; resource: DTOQueueResource }) => {
      const current = queueResourcesRef.current;
      if (current.some((resource) => resource.id === snapshot.resource.id)) {
        return;
      }

      const next = [...current];
      const insertionIndex = Math.max(0, Math.min(snapshot.index, next.length));
      next.splice(insertionIndex, 0, snapshot.resource);
      queueResourcesRef.current = next;
      setQueueResources(next);
    },
    []
  );

  const removeResourceFromQueue = useCallback(
    async (resource: DTOQueueResource): Promise<void> => {
      if (activeQueue === null) {
        throw new Error('Cannot remove queue row without an active queue');
      }

      const context = buildAuthContext();
      if (
        typeof resource.add_by_rss_hash_id === 'string' &&
        resource.add_by_rss_hash_id.length > 0
      ) {
        await queueRepository.removeAddByRss(
          context,
          activeQueue.id_text,
          resource.add_by_rss_hash_id
        );
        return;
      }

      const soundbiteIdText = resource.item_soundbite?.id_text;
      if (soundbiteIdText !== null && soundbiteIdText !== undefined && soundbiteIdText.length > 0) {
        await queueRepository.removeSoundbite(context, activeQueue.id_text, soundbiteIdText);
        return;
      }

      const clipIdText = resource.clip?.id_text;
      if (clipIdText !== null && clipIdText !== undefined && clipIdText.length > 0) {
        await queueRepository.removeClip(context, activeQueue.id_text, clipIdText);
        return;
      }

      const itemIdText = resource.item?.id_text;
      if (itemIdText !== null && itemIdText !== undefined && itemIdText.length > 0) {
        await queueRepository.removeItem(context, activeQueue.id_text, itemIdText);
        return;
      }

      throw new Error('Queue row is missing a removable resource id');
    },
    [activeQueue, buildAuthContext]
  );

  const reconcileQueue = useCallback(async () => {
    await loadActiveQueueResources(getQueueMediumIdFromType(selectedMedium) ?? undefined);
  }, [loadActiveQueueResources, selectedMedium]);

  const updateQueueResourceListPosition = useCallback(
    (resourceId: number, listPosition: string) => {
      const updated = queueResourcesRef.current.map((resource) =>
        resource.id === resourceId ? { ...resource, list_position: listPosition } : resource
      );
      queueResourcesRef.current = updated;
      setQueueResources(updated);
    },
    []
  );

  const applyQueueReorderMutation = useCallback(
    async (mutation: QueueReorderMutation): Promise<DTOQueueResource | null> => {
      if (activeQueue === null) {
        throw new Error('Cannot reorder queue rows without an active queue');
      }

      const context = buildAuthContext();
      if (mutation.type === 'addBetween') {
        if (mutation.target.kind === 'clip') {
          return queueRepository.addClipBetween(
            context,
            activeQueue.id_text,
            mutation.target.idText,
            mutation.position1,
            mutation.position2
          );
        }
        if (mutation.target.kind === 'soundbite') {
          return queueRepository.addSoundbiteBetween(
            context,
            activeQueue.id_text,
            mutation.target.idText,
            mutation.position1,
            mutation.position2
          );
        }
        if (mutation.target.kind === 'add_by_rss') {
          return queueRepository.addAddByRssBetween(
            context,
            activeQueue.id_text,
            mutation.target.resourceData,
            mutation.position1,
            mutation.position2
          );
        }
        return queueRepository.addItemBetween(
          context,
          activeQueue.id_text,
          mutation.target.idText,
          mutation.position1,
          mutation.position2
        );
      }

      if (mutation.type === 'addNext') {
        if (mutation.target.kind === 'clip') {
          return queueRepository.addClipNext(context, activeQueue.id_text, mutation.target.idText);
        }
        if (mutation.target.kind === 'soundbite') {
          return queueRepository.addSoundbiteNext(
            context,
            activeQueue.id_text,
            mutation.target.idText
          );
        }
        if (mutation.target.kind === 'add_by_rss') {
          return queueRepository.addAddByRssNext(
            context,
            activeQueue.id_text,
            mutation.target.resourceData
          );
        }
        return queueRepository.addItemNext(context, activeQueue.id_text, mutation.target.idText);
      }

      if (mutation.target.kind === 'clip') {
        return queueRepository.addClipLast(context, activeQueue.id_text, mutation.target.idText);
      }
      if (mutation.target.kind === 'soundbite') {
        return queueRepository.addSoundbiteLast(
          context,
          activeQueue.id_text,
          mutation.target.idText
        );
      }
      if (mutation.target.kind === 'add_by_rss') {
        return queueRepository.addAddByRssLast(
          context,
          activeQueue.id_text,
          mutation.target.resourceData
        );
      }
      return queueRepository.addItemLast(context, activeQueue.id_text, mutation.target.idText);
    },
    [activeQueue, buildAuthContext]
  );

  const handleReorder = useCallback(
    async (fromIndex: number, toIndex: number): Promise<void> => {
      if (isSavingOrder) {
        return;
      }

      // A known denial opens the dialog before the list moves. While the tier is unknown the
      // request runs and the server's answer decides.
      if (isTierKnown) {
        const access = evaluateFeature('queue_history_sync');
        if (!access.allowed) {
          openGate(access.reason);
          return;
        }
      }

      const resolved = resolveQueueDrop(queueResourcesRef.current, fromIndex, toIndex);
      if (resolved.kind === 'none') {
        return;
      }

      queueResourcesRef.current = resolved.reordered;
      setQueueResources(resolved.reordered);
      setActionNoticeKey(null);
      setIsSavingOrder(true);

      let reorderError: unknown = null;
      try {
        const moved = await applyQueueReorderMutation(resolved.mutation);
        if (moved !== null) {
          updateQueueResourceListPosition(resolved.mutation.movedResourceId, moved.list_position);
        }
      } catch (error) {
        reorderError = error;
        if (!handleGateError(error)) {
          setActionNoticeKey('errors.generic');
        }
      } finally {
        try {
          await reconcileQueue();
        } catch {
          // Best-effort reload keeps server order authoritative after drag failures.
        }
        setIsSavingOrder(false);
      }

      if (reorderError !== null) {
        return;
      }
    },
    [
      applyQueueReorderMutation,
      evaluateFeature,
      handleGateError,
      isSavingOrder,
      isTierKnown,
      openGate,
      reconcileQueue,
      updateQueueResourceListPosition,
    ]
  );

  const handleDrop = useCallback(
    (event: ReorderDropEvent) => {
      if (
        event.fromSection !== REORDER_DROP_SECTION_ID ||
        event.toSection !== REORDER_DROP_SECTION_ID
      ) {
        return;
      }
      void handleReorder(event.fromIndex, event.toIndex);
    },
    [handleReorder]
  );

  const handleDragActiveChange = useCallback((isActive: boolean) => {
    setIsDragActive(isActive);
    if (!isActive) {
      dragTapBlockUntilRef.current = Date.now() + 300;
    }
  }, []);

  const handlePlayAndRemove = useCallback(
    (resource: DTOQueueResource) => {
      if (isDragActive || isSavingOrder || Date.now() < dragTapBlockUntilRef.current) {
        return;
      }

      const removed = removeResourceFromMemory(resource.id);
      if (removed === null) {
        return;
      }

      setActionNoticeKey(null);
      void (async () => {
        try {
          await playQueueResourceFromQueue(resource);
          await reconcileQueue();
        } catch (error) {
          restoreResourceToMemory(removed);
          if (!handleGateError(error)) {
            setActionNoticeKey('features.queue.remove_error');
          }
        }
      })();
    },
    [
      handleGateError,
      isDragActive,
      isSavingOrder,
      playQueueResourceFromQueue,
      reconcileQueue,
      removeResourceFromMemory,
      restoreResourceToMemory,
    ]
  );

  const handleSwipeRemove = useCallback(
    (resource: DTOQueueResource): Promise<void> => {
      if (isDragActive || isSavingOrder) {
        return Promise.resolve();
      }

      const removed = removeResourceFromMemory(resource.id);
      if (removed === null) {
        return Promise.resolve();
      }

      setActionNoticeKey(null);
      return (async () => {
        try {
          await removeResourceFromQueue(resource);
          await reconcileQueue();
        } catch (error) {
          restoreResourceToMemory(removed);
          if (!handleGateError(error)) {
            setActionNoticeKey('features.queue.remove_error');
          }
          throw error;
        }
      })();
    },
    [
      handleGateError,
      isDragActive,
      isSavingOrder,
      reconcileQueue,
      removeResourceFromMemory,
      removeResourceFromQueue,
      restoreResourceToMemory,
    ]
  );

  useEffect(() => {
    if (!isMediumReady) {
      return;
    }

    void loadQueue();
  }, [isMediumReady, loadQueue, status]);

  const handleMediumChange = useCallback(
    (nextMedium: QueueListMedium) => {
      if (nextMedium === selectedMedium) {
        return;
      }

      // Invalidate in-flight loads for the medium the user just left. Leave settledMedium stale so
      // ListEmpty cannot treat the cleared list as a settled empty for the new chip.
      loadRequestIdRef.current += 1;
      setSelectedMedium(nextMedium);
      queueResourcesRef.current = [];
      setQueueResources([]);
      setNowPlayingQueueResource(null);
      setIsInitialLoading(true);
      setErrorKey(null);
    },
    [selectedMedium]
  );

  const handleRetry = useCallback(() => {
    void loadQueue();
  }, [loadQueue]);

  const handleRefresh = useCallback(() => {
    void loadQueue({ refresh: true });
  }, [loadQueue]);

  const playerOnlyNowPlayingRow = useMemo(() => {
    if (
      nowPlayingQueueResource !== null ||
      !viewedQueueMatchesPlayerMedium ||
      activeTarget === null
    ) {
      return null;
    }
    return playbackTargetToQueueHomeRow(activeTarget, queueResourcesAbridgedIndex);
  }, [
    activeTarget,
    nowPlayingQueueResource,
    queueResourcesAbridgedIndex,
    viewedQueueMatchesPlayerMedium,
  ]);

  const nowPlayingHomeRow = useMemo(() => {
    if (nowPlayingQueueResource === null) {
      return null;
    }
    const row = queueResourceToHomeRow(nowPlayingQueueResource, 'queue', {
      addByRssPrivateTitle: t('features.add_by_rss.private_item_placeholder'),
    });
    return row === null ? null : { ...row, description: null };
  }, [nowPlayingQueueResource, t]);

  const isQueueSettled = !isInitialLoading && settledMedium === selectedMedium;
  const showNowPlayingSection =
    isQueueSettled &&
    !(errorKey !== null && queueRows.length === 0) &&
    (nowPlayingHomeRow !== null || playerOnlyNowPlayingRow !== null);

  const emptyMessageKey =
    selectedMedium === 'music' ? 'features.queue.empty_music' : 'features.queue.empty_podcasts';
  const queueFill = resolveListFill({
    errorKey,
    isSettled: isQueueSettled,
    rowCount: showNowPlayingSection ? queueRows.length + 1 : queueRows.length,
  });
  const listEmpty = useMemo(() => {
    if (queueFill === 'loading') {
      return <LoadingSection testID="library-queue-loading" />;
    }
    if (queueFill === 'error' && errorKey !== null) {
      return <ListError messageKey={errorKey} onRetry={handleRetry} testID="library-queue-error" />;
    }
    if (queueFill === 'empty') {
      return <ListEmpty messageKey={emptyMessageKey} testID="library-queue-empty" />;
    }
    return null;
  }, [emptyMessageKey, errorKey, handleRetry, queueFill]);

  const listFooter = useMemo(
    () =>
      actionNoticeKey !== null ? <Text style={styles.notice}>{t(actionNoticeKey)}</Text> : null,
    [actionNoticeKey, styles.notice, t]
  );

  const removeLabel = t('features.queue.remove_from_queue');

  const handleNowPlayingPlayToggle = useCallback(() => {
    if (isPlaying) {
      pause();
      return;
    }
    void resume();
  }, [isPlaying, pause, resume]);

  const showMembershipBanner = showQueueHistoryMembershipBanner({
    isSignedIn: status === 'authenticated',
    isTierKnown,
    queueSyncAllowed: canUse('queue_history_sync'),
  });

  const listHeader = useMemo(
    () => (
      <View style={styles.headerSection}>
        {showMembershipBanner ? (
          <QueueHistoryMembershipBanner testID="library-queue-membership-banner" />
        ) : null}
        <OptionChipGroup
          onChange={handleMediumChange}
          options={mediumOptions}
          testID="library-queue-medium-chips"
          value={selectedMedium}
        />
        {showNowPlayingSection ? (
          <View>
            <SectionHeading style={styles.nowPlayingHeading} testID="library-queue-now-playing">
              {t('features.queue.now_playing')}
            </SectionHeading>
            {nowPlayingHomeRow !== null && nowPlayingQueueResource !== null ? (
              <LibraryNowPlayingQueueRow
                onPlayToggle={handleNowPlayingPlayToggle}
                onSwipeRemove={handleSwipeRemove}
                removeLabel={removeLabel}
                resource={nowPlayingQueueResource}
                row={nowPlayingHomeRow}
              />
            ) : playerOnlyNowPlayingRow !== null ? (
              <LibraryNowPlayingQueueRow
                onPlayToggle={handleNowPlayingPlayToggle}
                removeLabel={removeLabel}
                resource={null}
                row={playerOnlyNowPlayingRow}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    ),
    [
      handleMediumChange,
      handleNowPlayingPlayToggle,
      handleSwipeRemove,
      mediumOptions,
      showMembershipBanner,
      nowPlayingHomeRow,
      nowPlayingQueueResource,
      playerOnlyNowPlayingRow,
      removeLabel,
      selectedMedium,
      showNowPlayingSection,
      styles.headerSection,
      styles.nowPlayingHeading,
      t,
    ]
  );

  const renderQueueRow = useCallback(
    (row: QueueRow) => {
      const resource = queueResourcesById.get(row.queueResourceId);
      if (resource === undefined) {
        return null;
      }

      return (
        <LibraryQueueRow
          onPlayAndRemove={handlePlayAndRemove}
          onSwipeRemove={handleSwipeRemove}
          removeLabel={removeLabel}
          resource={resource}
          row={row}
        />
      );
    },
    [handlePlayAndRemove, handleSwipeRemove, queueResourcesById, removeLabel]
  );

  const renderReorderableQueue = useCallback(
    () => (
      <ReorderableSections
        dragActivation="row-long-press"
        keyExtractor={queueRowKeyExtractor}
        onDragActiveChange={handleDragActiveChange}
        onDrop={handleDrop}
        renderItem={renderQueueRow}
        renderSection={(_sectionId, children) => <View>{children}</View>}
        rowAccessibility={
          queueRows.length > 1
            ? (row, context) => {
                const actions = [
                  ...(context.index > 0
                    ? [{ label: t('misc.move_up'), name: ACTION_MOVE_UP }]
                    : []),
                  ...(context.index < queueRows.length - 1
                    ? [{ label: t('misc.move_down'), name: ACTION_MOVE_DOWN }]
                    : []),
                ];

                return {
                  actions,
                  label: row.title,
                  onAction: (name) => {
                    if (name === ACTION_MOVE_UP) {
                      void handleReorder(context.index, context.index - 1);
                      return;
                    }
                    if (name === ACTION_MOVE_DOWN) {
                      void handleReorder(context.index, context.index + 1);
                    }
                  },
                };
              }
            : undefined
        }
        rowContainerVariant="plain"
        sections={[{ id: REORDER_DROP_SECTION_ID, items: queueRows }]}
        showHandle={false}
      />
    ),
    [handleDragActiveChange, handleDrop, handleReorder, queueRows, renderQueueRow, t]
  );

  const showQueueRows = queueFill === 'ready';

  return (
    <SlideUpDismissContent>
      <View style={styles.container} testID="library-queue-screen">
        <AuthAwareLoadState
          emptyTestID="library-queue-auth-required"
          errorKey={null}
          isLoading={!isMediumReady}
          loadingTestID="library-queue-loading"
          onRetry={handleRetry}
          showAuthRequired={status !== 'authenticated'}
        >
          <GestureDetector gesture={dismissScroll.gesture}>
            <FillList
              ListEmptyComponent={listEmpty}
              ListFooterComponent={listFooter}
              ListHeaderComponent={listHeader}
              collapsable={false}
              contentContainerStyle={styles.listContent}
              data={showQueueRows ? reorderData : []}
              keyExtractor={queueListKeyExtractor}
              onRefresh={handleRefresh}
              onScroll={dismissScroll.onScroll}
              refreshing={isRefreshing}
              renderItem={renderReorderableQueue}
              scrollEventThrottle={16}
              testID="library-queue-list"
            />
          </GestureDetector>
        </AuthAwareLoadState>
      </View>
    </SlideUpDismissContent>
  );
}

export function LibraryQueueScreen(_props: LibraryQueueScreenProps) {
  return <QueueScreenBody />;
}
