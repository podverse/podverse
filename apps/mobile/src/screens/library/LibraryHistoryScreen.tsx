import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { AddByRSSResourceData, DTOQueueResource } from '@podverse/helpers/dto';
import type { QueueListMedium } from '@podverse/helpers/medium';
import { DEFAULT_QUEUE_LIST_MEDIUM, getQueueMediumIdFromType } from '@podverse/helpers/medium';

import { useAuth } from '../../auth/AuthProvider';
import { QueueHistoryMembershipBanner } from '../../components/feedback/QueueHistoryMembershipBanner';
import type { OptionChipOption } from '../../components/form/OptionChipGroup';
import { OptionChipGroup } from '../../components/form/OptionChipGroup';
import { FillList, SwipeActionRow } from '../../components/primitives';
import { AuthAwareLoadState } from '../../components/state/AuthAwareLoadState';
import { ListEmpty } from '../../components/state/ListEmpty';
import { ListError } from '../../components/state/ListError';
import { ListLoading } from '../../components/state/ListLoading';
import { LoadingSection } from '../../components/state/LoadingSection';
import type { MobileAuthRequestContext } from '../../data';
import { queueRepository } from '../../data';
import { useLoadMoreOnEndReached } from '../../hooks/useLoadMoreOnEndReached';
import { usePrimaryQueue } from '../../hooks/usePrimaryQueue';
import { useQueueDataRevision } from '../../hooks/useQueueDataRevision';
import { useQueueMutations } from '../../hooks/useQueueMutations';
import { useQueueResources } from '../../hooks/useQueueResources';
import { isAddByRssResourceData } from '../../lib/addByRss/playbackUrl';
import { isAddByRssLivestreamResourceData } from '../../lib/addByRss/resourceData';
import { resolveListFill } from '../../lib/listFill';
import {
  appendUniqueBy,
  canLoadNextPage,
  fullPageHasMore,
  LIST_END_REACHED_THRESHOLD,
} from '../../lib/pagination/pagedList';
import { showQueueHistoryMembershipBanner } from '../../lib/queue/queueHistoryMembershipBanner';
import type { QueueResourceHomeRow } from '../../lib/rows/homeRowMappers';
import { queueResourceToHomeRow } from '../../lib/rows/homeRowMappers';
import { useMembershipGate } from '../../membership/MembershipGateProvider';
import { useAccessTier } from '../../membership/useAccessTier';
import type { LibraryStackParamList } from '../../navigation';
import { usePlaybackRowDisplay } from '../../playback/crossDevice/useCrossDevicePlayerDisplay';
import { usePlaybackSession } from '../../playback/PlaybackProvider';
import { listChipRowBottomGap, screenBodyInsets } from '../../theme/screenLayout';
import { useTheme } from '../../theme/useTheme';
import type { HomeFeedRowData } from '../home/homeFeedData';
import { HomeFeedRow } from '../home/HomeFeedRow';
import type { QueueActionPosition } from '../home/useHomeRowPlayback';
import { useHomeRowPlayback, useQueueHistoryGate } from '../home/useHomeRowPlayback';
import { readHistoryPages } from './historyPages';

type LibraryHistoryScreenProps = NativeStackScreenProps<LibraryStackParamList, 'LibraryHistory'>;

type HistoryRow = QueueResourceHomeRow;

const FIRST_PAGE = 1;

const noopPress = (): void => undefined;

const historyRowKeyExtractor = (row: HistoryRow): string => row.id;

const historyResourceToRows = (
  resource: DTOQueueResource,
  addByRssPrivateTitle: string
): HistoryRow[] => {
  const row = queueResourceToHomeRow(resource, 'history', { addByRssPrivateTitle });
  return row === null ? [] : [row];
};

/** Episode or track payload a history row can play or put back on the queue. */
const playableHistoryAddByRssData = (
  resource: DTOQueueResource | undefined
): AddByRSSResourceData | null => {
  if (resource === undefined || resource.is_add_by_rss_redacted === true) {
    return null;
  }
  const resourceData = resource.add_by_rss_resource_data;
  if (!isAddByRssResourceData(resourceData) || isAddByRssLivestreamResourceData(resourceData)) {
    return null;
  }
  return resourceData;
};

const rememberHistoryResources = (
  store: Map<number, DTOQueueResource>,
  resources: readonly DTOQueueResource[],
  mode: 'append' | 'replace'
): void => {
  if (mode === 'replace') {
    store.clear();
  }
  for (const resource of resources) {
    store.set(resource.id, resource);
  }
};

type HistoryQueueNoticeKey = 'features.queue.added_to_queue' | 'features.queue.add_error';

const isHistoryRow = (row: HomeFeedRowData): row is HistoryRow => {
  return 'queueResourceId' in row && typeof row.queueResourceId === 'number';
};

/** The row already in the player, including a soundbite whose actions have no content target. */
const historyRowMatchesActiveMedia = (
  row: HomeFeedRowData,
  resource: DTOQueueResource,
  activeMediaId: string | null
): boolean => {
  if (activeMediaId === null) {
    return false;
  }
  if (row.playbackMediaId !== undefined && row.playbackMediaId === activeMediaId) {
    return true;
  }
  if (row.contentTarget !== undefined && row.contentTarget.idText === activeMediaId) {
    return true;
  }
  const soundbiteIdText = resource.item_soundbite?.id_text;
  return (
    typeof soundbiteIdText === 'string' &&
    soundbiteIdText.length > 0 &&
    soundbiteIdText === activeMediaId
  );
};

const removeHistoryQueueResource = async (
  context: MobileAuthRequestContext,
  queueIdText: string,
  resource: DTOQueueResource
): Promise<void> => {
  if (typeof resource.add_by_rss_hash_id === 'string' && resource.add_by_rss_hash_id.length > 0) {
    await queueRepository.removeAddByRss(context, queueIdText, resource.add_by_rss_hash_id);
    return;
  }

  const soundbiteIdText = resource.item_soundbite?.id_text;
  if (soundbiteIdText !== null && soundbiteIdText !== undefined && soundbiteIdText.length > 0) {
    await queueRepository.removeSoundbite(context, queueIdText, soundbiteIdText);
    return;
  }

  const clipIdText = resource.clip?.id_text;
  if (clipIdText !== null && clipIdText !== undefined && clipIdText.length > 0) {
    await queueRepository.removeClip(context, queueIdText, clipIdText);
    return;
  }

  const itemIdText = resource.item?.id_text;
  if (itemIdText !== null && itemIdText !== undefined && itemIdText.length > 0) {
    await queueRepository.removeItem(context, queueIdText, itemIdText);
    return;
  }

  throw new Error('History row is missing a removable resource id');
};

type HistoryRowSnapshot = {
  index: number;
  resource: DTOQueueResource;
  row: HistoryRow;
};

type HistoryFeedRowProps = {
  onPlay: (nextRow: HomeFeedRowData, mediaType: HistoryRow['mediaType']) => void;
  onQueue: (
    nextRow: HomeFeedRowData,
    mediaType: HistoryRow['mediaType'],
    position: QueueActionPosition
  ) => void;
  onRemove: (row: HistoryRow) => Promise<void>;
  removeLabel: string;
  row: HistoryRow;
};

function HistoryFeedRow({ onPlay, onQueue, onRemove, removeLabel, row }: HistoryFeedRowProps) {
  const handlePlayPress = useCallback(
    (nextRow: HomeFeedRowData) => {
      onPlay(nextRow, row.mediaType);
    },
    [onPlay, row.mediaType]
  );
  const handleQueuePress = useCallback(
    (nextRow: HomeFeedRowData, position: QueueActionPosition) => {
      onQueue(nextRow, row.mediaType, position);
    },
    [onQueue, row.mediaType]
  );
  const handleRemove = useCallback(() => onRemove(row), [onRemove, row]);

  const suppressActions = row.playable === false;

  return (
    <SwipeActionRow
      onRemove={handleRemove}
      removeLabel={removeLabel}
      testID={`history-row-${row.queueResourceId}-swipe`}
    >
      <HomeFeedRow
        mediaType={row.mediaType}
        onPlayPress={suppressActions ? noopPress : handlePlayPress}
        onPress={row.mediaType === 'tracks' && !suppressActions ? handlePlayPress : noopPress}
        onQueuePress={suppressActions ? undefined : handleQueuePress}
        row={row}
      />
    </SwipeActionRow>
  );
}

export function LibraryHistoryScreen(_props: LibraryHistoryScreenProps) {
  const { t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const { accessToken, clearSession, refreshToken, setTokens, status } = useAuth();
  const { fetchActiveQueueListMedium, fetchQueueForMedium } = usePrimaryQueue();
  const { fetchHistoryPage } = useQueueResources();
  const queueDataRevision = useQueueDataRevision();
  const [selectedMedium, setSelectedMedium] = useState<QueueListMedium>(DEFAULT_QUEUE_LIST_MEDIUM);
  /** Medium whose rows are already in `historyRows`. Stays stale across a chip tap until load settles. */
  const [settledMedium, setSettledMedium] = useState<QueueListMedium | null>(null);
  const [isMediumReady, setIsMediumReady] = useState<boolean>(false);
  const [historyRows, setHistoryRows] = useState<HistoryRow[]>([]);
  const historyRowsRef = useRef<HistoryRow[]>([]);
  historyRowsRef.current = historyRows;
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [loadMoreErrorKey, setLoadMoreErrorKey] = useState<string | null>(null);
  const historyRequestIdRef = useRef(0);
  /** Pages merged into `historyRows`. */
  const loadedPageCountRef = useRef<number>(0);
  /** Queue the merged pages came from. */
  const historyQueueIdTextRef = useRef<string | null>(null);
  const settledMediumRef = useRef<QueueListMedium | null>(null);
  const { playbackNoticeKey, runPlayAction, runQueueAction } = useHomeRowPlayback();
  const { handleGateError } = useMembershipGate();
  const { canUse, isTierKnown } = useAccessTier();
  const didOpenQueueHistoryGate = useQueueHistoryGate();
  const { addAddByRssToQueueLast, addAddByRssToQueueNext } = useQueueMutations();
  const { pause, playQueueResourceFromQueue, resume } = usePlaybackSession();
  const { activeMediaId, isPlaying } = usePlaybackRowDisplay();
  const [addByRssNoticeKey, setAddByRssNoticeKey] = useState<HistoryQueueNoticeKey | null>(null);
  const [removeNoticeKey, setRemoveNoticeKey] = useState<'features.queue.remove_error' | null>(
    null
  );
  /** Saved resources behind the visible rows, so play, queue, and remove use the stored payload. */
  const historyResourcesRef = useRef(new Map<number, DTOQueueResource>());
  const addByRssPrivateTitle = t('features.add_by_rss.private_item_placeholder');

  settledMediumRef.current = settledMedium;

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
            historyRequestIdRef.current += 1;
            loadedPageCountRef.current = 0;
            historyQueueIdTextRef.current = null;
            historyResourcesRef.current.clear();
            setHistoryRows([]);
            setIsInitialLoading(true);
            setErrorKey(null);
            setHasMore(false);
            setIsLoadingMore(false);
            setLoadMoreErrorKey(null);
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

  const mediumOptions = useMemo<readonly OptionChipOption<QueueListMedium>[]>(
    () => [
      { label: t('media.podcast.podcasts'), testID: 'library-history-medium-av', value: 'av' },
      { label: t('media.music.music'), testID: 'library-history-medium-music', value: 'music' },
    ],
    [t]
  );

  const loadHistory = useCallback(async () => {
    if (!isMediumReady) {
      return;
    }

    const requestId = historyRequestIdRef.current + 1;
    historyRequestIdRef.current = requestId;
    const isCurrent = () => historyRequestIdRef.current === requestId;
    const isSoftReload = settledMediumRef.current === selectedMedium;
    setIsLoadingMore(false);
    setLoadMoreErrorKey(null);

    const resetPaging = () => {
      loadedPageCountRef.current = 0;
      historyQueueIdTextRef.current = null;
      historyResourcesRef.current.clear();
      setHasMore(false);
    };

    if (status !== 'authenticated') {
      if (!isCurrent()) {
        return;
      }
      resetPaging();
      setHistoryRows([]);
      setErrorKey(null);
      setIsInitialLoading(false);
      setSettledMedium(selectedMedium);
      return;
    }

    if (!isSoftReload) {
      setIsInitialLoading(true);
      setErrorKey(null);
    }

    try {
      const mediumId = getQueueMediumIdFromType(selectedMedium);
      if (mediumId === null) {
        resetPaging();
        setHistoryRows([]);
        setSettledMedium(selectedMedium);
        setIsInitialLoading(false);
        return;
      }

      const selectedQueue = await fetchQueueForMedium(mediumId);
      if (!isCurrent()) {
        return;
      }
      if (selectedQueue === null) {
        resetPaging();
        setHistoryRows([]);
        setSettledMedium(selectedMedium);
        setIsInitialLoading(false);
        return;
      }

      // A soft reload re-reads every page already merged so a queue change keeps the reader's depth.
      const pageCount =
        isSoftReload && historyQueueIdTextRef.current === selectedQueue.id_text
          ? loadedPageCountRef.current
          : FIRST_PAGE;
      const read = await readHistoryPages(
        async (page) => fetchHistoryPage(selectedQueue.id_text, page),
        pageCount
      );
      if (!isCurrent()) {
        return;
      }

      rememberHistoryResources(historyResourcesRef.current, read.resources, 'replace');
      setHistoryRows(
        read.resources.flatMap((resource) => historyResourceToRows(resource, addByRssPrivateTitle))
      );
      loadedPageCountRef.current = read.pagesRead;
      historyQueueIdTextRef.current = selectedQueue.id_text;
      setHasMore(read.hasMore);
      setErrorKey(null);
      setSettledMedium(selectedMedium);
    } catch {
      if (!isCurrent()) {
        return;
      }
      if (!isSoftReload) {
        setErrorKey('errors.generic');
        setHistoryRows([]);
        historyResourcesRef.current.clear();
        setHasMore(false);
      }
      setSettledMedium(selectedMedium);
    } finally {
      if (isCurrent()) {
        setIsInitialLoading(false);
      }
    }
  }, [
    addByRssPrivateTitle,
    fetchHistoryPage,
    fetchQueueForMedium,
    isMediumReady,
    selectedMedium,
    status,
  ]);

  // The revision counter moves when queue data changes, including a history row moved back into
  // the queue and a listen that reaches the server after the network returns. A successful queue
  // action also drops its row before that refetch, and bumps the request id so an older response
  // cannot put it back.
  useEffect(() => {
    void loadHistory();
  }, [loadHistory, queueDataRevision]);

  // Shares the request id with loadHistory without advancing it: a reload, medium change, or queue
  // action supersedes this page, and whichever did so already cleared the footer state.
  const loadNextHistoryPage = useCallback(async () => {
    const queueIdText = historyQueueIdTextRef.current;
    if (status !== 'authenticated' || queueIdText === null) {
      return;
    }

    const requestId = historyRequestIdRef.current;
    const isCurrent = () => historyRequestIdRef.current === requestId;
    const nextPage = loadedPageCountRef.current + 1;
    setIsLoadingMore(true);
    setLoadMoreErrorKey(null);

    try {
      const resources = await fetchHistoryPage(queueIdText, nextPage);
      if (!isCurrent()) {
        return;
      }
      rememberHistoryResources(historyResourcesRef.current, resources, 'append');
      const mapped = resources.flatMap((resource) =>
        historyResourceToRows(resource, addByRssPrivateTitle)
      );
      setHistoryRows((rows) => appendUniqueBy(rows, mapped, historyRowKeyExtractor));
      loadedPageCountRef.current = nextPage;
      setHasMore(fullPageHasMore(resources.length));
    } catch {
      if (isCurrent()) {
        setLoadMoreErrorKey('errors.generic');
      }
    } finally {
      if (isCurrent()) {
        setIsLoadingMore(false);
      }
    }
  }, [addByRssPrivateTitle, fetchHistoryPage, status]);

  const handleMediumChange = useCallback(
    (nextMedium: QueueListMedium) => {
      if (nextMedium === selectedMedium) {
        return;
      }

      // Invalidate in-flight loads for the medium the user just left. Leave settledMedium stale so
      // ListEmpty cannot treat the cleared list as a settled empty for the new chip.
      historyRequestIdRef.current += 1;
      loadedPageCountRef.current = 0;
      historyQueueIdTextRef.current = null;
      historyResourcesRef.current.clear();
      setSelectedMedium(nextMedium);
      setHistoryRows([]);
      setIsInitialLoading(true);
      setErrorKey(null);
      setHasMore(false);
      setIsLoadingMore(false);
      setLoadMoreErrorKey(null);
      setRemoveNoticeKey(null);
    },
    [selectedMedium]
  );

  const dropHistoryRow = useCallback((nextRow: HistoryRow) => {
    historyResourcesRef.current.delete(nextRow.queueResourceId);
    historyRequestIdRef.current += 1;
    setIsLoadingMore(false);
    setHistoryRows((rows) => {
      const next = rows.filter((row) => row.id !== nextRow.id);
      historyRowsRef.current = next;
      return next;
    });
  }, []);

  const buildAuthContext = useCallback(
    (): MobileAuthRequestContext => ({
      accessToken,
      clearSession,
      refreshToken,
      setTokens,
    }),
    [accessToken, clearSession, refreshToken, setTokens]
  );

  const removeHistoryRowFromMemory = useCallback((row: HistoryRow): HistoryRowSnapshot | null => {
    const resource = historyResourcesRef.current.get(row.queueResourceId);
    if (resource === undefined) {
      return null;
    }
    const current = historyRowsRef.current;
    const index = current.findIndex((entry) => entry.id === row.id);
    const removedRow = index < 0 ? undefined : current[index];
    if (removedRow === undefined) {
      return null;
    }
    historyResourcesRef.current.delete(row.queueResourceId);
    const next = [...current.slice(0, index), ...current.slice(index + 1)];
    historyRowsRef.current = next;
    setHistoryRows(next);
    return { index, resource, row: removedRow };
  }, []);

  const restoreHistoryRow = useCallback((snapshot: HistoryRowSnapshot) => {
    if (!historyResourcesRef.current.has(snapshot.resource.id)) {
      historyResourcesRef.current.set(snapshot.resource.id, snapshot.resource);
    }
    const current = historyRowsRef.current;
    if (current.some((entry) => entry.id === snapshot.row.id)) {
      return;
    }
    const next = [...current];
    const insertionIndex = Math.max(0, Math.min(snapshot.index, next.length));
    next.splice(insertionIndex, 0, snapshot.row);
    historyRowsRef.current = next;
    setHistoryRows(next);
  }, []);

  const handleSwipeRemove = useCallback(
    (row: HistoryRow): Promise<void> => {
      const queueIdText = historyQueueIdTextRef.current;
      if (queueIdText === null) {
        setRemoveNoticeKey('features.queue.remove_error');
        return Promise.reject(new Error('Cannot remove history row without a queue'));
      }

      const removed = removeHistoryRowFromMemory(row);
      if (removed === null) {
        setRemoveNoticeKey('features.queue.remove_error');
        return Promise.reject(new Error('History row is missing a removable resource id'));
      }

      historyRequestIdRef.current += 1;
      setIsLoadingMore(false);
      setAddByRssNoticeKey(null);
      setRemoveNoticeKey(null);
      const context = buildAuthContext();
      return (async () => {
        try {
          await removeHistoryQueueResource(context, queueIdText, removed.resource);
        } catch (error) {
          restoreHistoryRow(removed);
          if (!handleGateError(error)) {
            setRemoveNoticeKey('features.queue.remove_error');
          }
          throw error;
        }
      })();
    },
    [buildAuthContext, handleGateError, removeHistoryRowFromMemory, restoreHistoryRow]
  );

  const handlePlayPress = useCallback(
    (nextRow: HomeFeedRowData, mediaType: HistoryRow['mediaType']) => {
      setAddByRssNoticeKey(null);
      setRemoveNoticeKey(null);
      if (isHistoryRow(nextRow)) {
        const resource = historyResourcesRef.current.get(nextRow.queueResourceId);
        if (resource !== undefined) {
          if (historyRowMatchesActiveMedia(nextRow, resource, activeMediaId)) {
            if (isPlaying) {
              pause();
            } else {
              void resume();
            }
            return;
          }
          void playQueueResourceFromQueue(resource);
          return;
        }
      }
      runPlayAction(nextRow, mediaType);
    },
    [activeMediaId, isPlaying, pause, playQueueResourceFromQueue, resume, runPlayAction]
  );
  const handleQueuePress = useCallback(
    (
      nextRow: HomeFeedRowData,
      mediaType: HistoryRow['mediaType'],
      position: QueueActionPosition
    ) => {
      setRemoveNoticeKey(null);
      if (isHistoryRow(nextRow)) {
        const resource = historyResourcesRef.current.get(nextRow.queueResourceId);
        const resourceData = playableHistoryAddByRssData(resource);
        if (resourceData !== null) {
          if (didOpenQueueHistoryGate()) {
            return;
          }
          const medium = nextRow.mediaType === 'tracks' ? 'music' : 'av';
          void (async () => {
            try {
              const added = await (position === 'next'
                ? addAddByRssToQueueNext(resourceData, medium)
                : addAddByRssToQueueLast(resourceData, medium));
              setAddByRssNoticeKey(
                added ? 'features.queue.added_to_queue' : 'features.queue.add_error'
              );
              if (added) {
                dropHistoryRow(nextRow);
              }
            } catch (error) {
              if (handleGateError(error)) {
                return;
              }
              setAddByRssNoticeKey('features.queue.add_error');
            }
          })();
          return;
        }
      }

      setAddByRssNoticeKey(null);
      void (async () => {
        const added = await runQueueAction(nextRow, mediaType, position);
        if (!added || !isHistoryRow(nextRow)) {
          return;
        }
        dropHistoryRow(nextRow);
      })();
    },
    [
      addAddByRssToQueueLast,
      addAddByRssToQueueNext,
      didOpenQueueHistoryGate,
      dropHistoryRow,
      handleGateError,
      runQueueAction,
    ]
  );
  const handleRetry = useCallback(() => {
    void loadHistory();
  }, [loadHistory]);

  const historyFill = resolveListFill({
    errorKey,
    isSettled: !isInitialLoading && settledMedium === selectedMedium,
    rowCount: historyRows.length,
  });
  const handleEndReached = useLoadMoreOnEndReached({
    canLoadMore:
      status === 'authenticated' &&
      historyFill === 'ready' &&
      canLoadNextPage({
        hasError: errorKey !== null || loadMoreErrorKey !== null,
        hasMore,
        isLoading: isInitialLoading,
        isLoadingMore,
      }),
    loadMore: loadNextHistoryPage,
  });
  const handleRetryNextPage = useCallback(() => {
    void loadNextHistoryPage();
  }, [loadNextHistoryPage]);
  const listEmpty = useMemo(() => {
    if (historyFill === 'loading') {
      return <LoadingSection testID="library-history-loading" />;
    }
    if (historyFill === 'error' && errorKey !== null) {
      return (
        <ListError messageKey={errorKey} onRetry={handleRetry} testID="library-history-error" />
      );
    }
    if (historyFill === 'empty') {
      return <ListEmpty messageKey="features.history.empty" testID="library-history-empty" />;
    }
    return null;
  }, [errorKey, handleRetry, historyFill]);

  const listFooter = useMemo(() => {
    const noticeKey = removeNoticeKey ?? addByRssNoticeKey ?? playbackNoticeKey;
    return (
      <>
        {isLoadingMore ? (
          <ListLoading testID="library-history-loading-more" />
        ) : loadMoreErrorKey !== null ? (
          <ListError
            messageKey={loadMoreErrorKey}
            onRetry={handleRetryNextPage}
            testID="library-history-load-more-error"
          />
        ) : null}
        {noticeKey !== null ? <Text style={styles.notice}>{t(noticeKey)}</Text> : null}
      </>
    );
  }, [
    addByRssNoticeKey,
    handleRetryNextPage,
    isLoadingMore,
    loadMoreErrorKey,
    playbackNoticeKey,
    removeNoticeKey,
    styles.notice,
    t,
  ]);

  const showMembershipBanner = showQueueHistoryMembershipBanner({
    isSignedIn: status === 'authenticated',
    isTierKnown,
    queueSyncAllowed: canUse('queue_history_sync'),
  });
  const removeLabel = t('features.history.remove_from_history');

  const listHeader = useMemo(
    () => (
      <View style={styles.headerSection}>
        {showMembershipBanner ? (
          <QueueHistoryMembershipBanner testID="library-history-membership-banner" />
        ) : null}
        <OptionChipGroup
          onChange={handleMediumChange}
          options={mediumOptions}
          testID="library-history-medium-chips"
          value={selectedMedium}
        />
      </View>
    ),
    [handleMediumChange, mediumOptions, selectedMedium, showMembershipBanner, styles.headerSection]
  );

  const renderItem = useCallback(
    ({ item: row }: { item: HistoryRow }) => (
      <HistoryFeedRow
        onPlay={handlePlayPress}
        onQueue={handleQueuePress}
        onRemove={handleSwipeRemove}
        removeLabel={removeLabel}
        row={row}
      />
    ),
    [handlePlayPress, handleQueuePress, handleSwipeRemove, removeLabel]
  );

  const showHistoryRows = historyFill === 'ready';

  return (
    <View style={styles.container} testID="library-history-screen">
      <AuthAwareLoadState
        emptyTestID="library-history-auth-required"
        errorKey={null}
        isLoading={!isMediumReady}
        loadingTestID="library-history-loading"
        onRetry={handleRetry}
        showAuthRequired={status !== 'authenticated'}
      >
        <FillList
          ListEmptyComponent={listEmpty}
          ListFooterComponent={listFooter}
          ListHeaderComponent={listHeader}
          contentContainerStyle={styles.listContent}
          data={showHistoryRows ? historyRows : []}
          keyExtractor={historyRowKeyExtractor}
          keyboardShouldPersistTaps="handled"
          onEndReached={handleEndReached}
          onEndReachedThreshold={LIST_END_REACHED_THRESHOLD}
          renderItem={renderItem}
          testID="library-history-list"
        />
      </AuthAwareLoadState>
    </View>
  );
}
