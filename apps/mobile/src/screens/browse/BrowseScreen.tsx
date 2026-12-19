import type { RouteProp } from '@react-navigation/native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { StyleProp, ViewStyle } from 'react-native';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';

import type { DTOAccount, DTOPerson, DTOPlaylist } from '@podverse/helpers';
import {
  ACTIVE_FEED_DIRECTORY_ID,
  categoryChipPressAction,
  commaSeparatedLine,
  feedDirectoryGlobalSearchMedium,
} from '@podverse/helpers';
import {
  BROWSE_DIRECTORY_SEARCH_LABEL_KEY,
  browseDirectorySearchForChip,
  browseDirectorySearchTerm,
  isBrowseDirectorySearchVisible,
} from '@podverse/helpers/browseDirectorySearch';

import { useAuth } from '../../auth/AuthProvider';
import { PlaylistListRow, ProfileListRow } from '../../components/content';
import { ListSearchHeader, SectionChip } from '../../components/form';
import { PersonListRow } from '../../components/person/PersonListRow';
import { FillList } from '../../components/primitives';
import { KeyboardAwareView } from '../../components/screen/KeyboardAwareView';
import { DirectoryGlobalSearchPrompt } from '../../components/state/DirectoryGlobalSearchPrompt';
import { ListEmpty } from '../../components/state/ListEmpty';
import { ListError } from '../../components/state/ListError';
import { ListLoading } from '../../components/state/ListLoading';
import { LoadingSection } from '../../components/state/LoadingSection';
import { usePublicClientConfig } from '../../config/publicClientConfig';
import { useLoadMoreOnEndReached } from '../../hooks/useLoadMoreOnEndReached';
import { getApiErrorStatus } from '../../lib/apiErrorStatus';
import { OFFLINE_UNAVAILABLE_MESSAGE_KEY } from '../../lib/offlineModeViews';
import { canLoadNextPage, LIST_END_REACHED_THRESHOLD } from '../../lib/pagination/pagedList';
import { stampPerfFrame } from '../../lib/perf/perfFrames';
import { perfMark } from '../../lib/perf/perfSpans';
import { buildPublicShareUrl, shareResolvedUrl } from '../../lib/share/shareNowPlaying';
import type { BrowseStackParamList } from '../../navigation';
import {
  BROWSE_STACK_ROUTES,
  buildAlbumDetailParams,
  buildArtistDetailParams,
  buildClipDetailParams,
  buildEpisodeDetailParams,
  buildPodcastDetailParams,
  buildTrackDetailParams,
} from '../../navigation';
import type { HomeViewMode } from '../../prefs/homeListPrefs';
import { useOfflineMode } from '../../prefs/offlineMode';
import { listSearchFieldBottomMargin, screenBodyInsets } from '../../theme/screenLayout';
import { useFeedListColumns } from '../../theme/useFeedListColumns';
import { useTheme } from '../../theme/useTheme';
import type { HomeFeedRowData } from '../home/homeFeedData';
import { HomeFeedGridCell } from '../home/HomeFeedGridCell';
import { HomeFeedRow } from '../home/HomeFeedRow';
import { MediaTypeSelector } from '../home/MediaTypeSelector';
import type { QueueActionPosition } from '../home/useHomeRowPlayback';
import { useHomeRowPlayback } from '../home/useHomeRowPlayback';
import { useAddToPlaylist } from '../library/useAddToPlaylist';
import type { BrowseCategoryOption } from './browseCategories';
import {
  ALL_BROWSE_CATEGORIES,
  fetchBrowseCategories,
  visibleBrowseCategories,
} from './browseCategories';
import { BrowseCategoryRow } from './BrowseCategoryRow';
import { BrowseDirectorySearchField } from './BrowseDirectorySearchField';
import type { BrowseFeedResult } from './browseFeedData';
import { emptyBrowseFeed, fetchBrowseFeedRows, searchBrowsePlaylistTags } from './browseFeedData';
import { appendBrowseFeedPage } from './browseFeedPages';
import type { BrowseListPrefs } from './browseListPrefs';
import {
  isBrowseViewModeMediaType,
  readBrowseListPrefs,
  subscribeBrowseListPrefs,
  writeBrowseCategory,
  writeBrowseMediaType,
  writeBrowsePlaylistTag,
  writeBrowseRange,
  writeBrowseSort,
  writeBrowseViewMode,
} from './browseListPrefs';
import { BrowseOverflowMenu } from './BrowseOverflowMenu';
import { BrowsePlaylistTagChip } from './BrowsePlaylistTagChip';
import { BrowseSortChip } from './BrowseSortChip';
import type { BrowseMediaType, BrowseRangeOption, BrowseSortOption } from './browseTypes';
import {
  BROWSE_MEDIA_TYPE_ORDER,
  browseEmptyMessageKey,
  DEFAULT_BROWSE_RANGE,
  defaultBrowseMediaType,
  defaultBrowseSort,
  defaultBrowseViewMode,
  isBrowseMediaType,
  MEDIA_TYPE_LABEL_KEYS,
  shouldShowBrowseCategoryChip,
  shouldShowBrowseSortChip,
} from './browseTypes';

type CategoryListRow = {
  expanded: boolean;
  hasChildren: boolean;
  id: string;
  indentDepth: number;
  mappingKey: string | null;
  title: string;
};

type BrowseListRow =
  | { id: string; kind: 'category'; row: CategoryListRow }
  | { id: string; kind: 'feed'; row: HomeFeedRowData }
  | { id: string; kind: 'person'; person: DTOPerson }
  | { id: string; kind: 'playlist'; playlist: DTOPlaylist }
  | { id: string; kind: 'user'; account: DTOAccount };

type BrowsePlayMediaType = 'clips' | 'episodes' | 'tracks';

const browseListRowKeyExtractor = (item: BrowseListRow): string => `${item.kind}:${item.id}`;
const EMPTY_BROWSE_LIST_ROWS: readonly BrowseListRow[] = [];
const BROWSE_DIRECTORY_FILTER_DEBOUNCE_MS = 450;

const shareLivestreamRow = (row: HomeFeedRowData): void => {
  shareResolvedUrl(buildPublicShareUrl('episode', row.id));
};

function browsePlayMediaType(mediaType: BrowseMediaType): BrowsePlayMediaType {
  if (mediaType === 'clips') {
    return 'clips';
  }
  if (mediaType === 'tracks') {
    return 'tracks';
  }
  return 'episodes';
}

function BrowseCategoryItem({
  isSelected,
  onSelect,
  onToggleExpand,
  row,
  styles,
}: {
  isSelected: boolean;
  onSelect: (mappingKey: string | null) => void;
  onToggleExpand: (rootMappingKey: string) => void;
  row: CategoryListRow;
  styles: { categoryRow: ViewStyle };
}) {
  const handleSelect = useCallback(() => {
    onSelect(row.mappingKey);
  }, [onSelect, row.mappingKey]);
  const handleToggle = useCallback(() => {
    if (row.mappingKey !== null) {
      onToggleExpand(row.mappingKey);
    }
  }, [onToggleExpand, row.mappingKey]);

  return (
    <View style={styles.categoryRow}>
      <BrowseCategoryRow
        expanded={row.expanded}
        hasChildren={row.hasChildren}
        indentDepth={row.indentDepth}
        onSelect={handleSelect}
        onToggleExpand={handleToggle}
        selected={isSelected}
        testID={
          row.mappingKey === null ? 'browse-category-all' : `browse-category-${row.mappingKey}`
        }
        title={row.title}
      />
    </View>
  );
}

function BrowsePlaylistItem({
  cellStyle,
  onPress,
  playlist,
}: {
  cellStyle: StyleProp<ViewStyle>;
  onPress: (playlistId: string) => void;
  playlist: DTOPlaylist;
}) {
  const handlePress = useCallback(() => {
    onPress(playlist.id_text);
  }, [onPress, playlist.id_text]);

  return (
    <View style={cellStyle}>
      <PlaylistListRow
        onPress={handlePress}
        playlist={playlist}
        showCreator
        testID={`browse-playlist-row-${playlist.id_text}`}
      />
    </View>
  );
}

function BrowseUserItem({
  account,
  cellStyle,
  onPress,
}: {
  account: DTOAccount;
  cellStyle: StyleProp<ViewStyle>;
  onPress: (accountId: string) => void;
}) {
  const handlePress = useCallback(() => {
    onPress(account.id_text);
  }, [account.id_text, onPress]);

  return (
    <View style={cellStyle}>
      <ProfileListRow
        account={account}
        onPress={handlePress}
        testID={`browse-user-row-${account.id_text}`}
      />
    </View>
  );
}

function BrowseFeedItem({
  addToPlaylistPress,
  artworkEdge,
  cellStyle,
  goToChannel,
  goToTrack,
  isGridView,
  mediaType,
  onPlay,
  onPress,
  onQueue,
  row,
  share,
}: {
  addToPlaylistPress?: (row: HomeFeedRowData) => void;
  artworkEdge: number;
  cellStyle: StyleProp<ViewStyle>;
  goToChannel?: (row: HomeFeedRowData) => void;
  goToTrack?: (row: HomeFeedRowData) => void;
  isGridView: boolean;
  mediaType: BrowseMediaType;
  onPlay: (row: HomeFeedRowData) => void;
  onPress: (row: HomeFeedRowData) => void;
  onQueue?: (row: HomeFeedRowData, position: QueueActionPosition) => void;
  row: HomeFeedRowData;
  share?: (row: HomeFeedRowData) => void;
}) {
  if (isGridView) {
    return (
      <View style={cellStyle}>
        <HomeFeedGridCell artworkEdge={artworkEdge} onPress={onPress} row={row} />
      </View>
    );
  }

  return (
    <View style={cellStyle}>
      <HomeFeedRow
        mediaType={mediaType}
        onAddToPlaylistPress={addToPlaylistPress}
        onGoToChannelPress={goToChannel}
        onGoToTrackPress={goToTrack}
        onPlayPress={onPlay}
        onPress={onPress}
        onQueuePress={onQueue}
        onSharePress={share}
        row={row}
      />
    </View>
  );
}

export function BrowseScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<BrowseStackParamList>>();
  const route = useRoute<RouteProp<BrowseStackParamList, typeof BROWSE_STACK_ROUTES.BrowseRoot>>();
  const { accessToken, clearSession, refreshToken, setTokens, status } = useAuth();
  const publicClientConfig = usePublicClientConfig();
  const directoryFilterMode = publicClientConfig?.directoryFilter ?? 'column';
  const { enabled: offlineModeEnabled } = useOfflineMode();
  const { styles: themeStyles, tokens } = useTheme();
  const [selectedMediaType, setSelectedMediaType] =
    useState<BrowseMediaType>(defaultBrowseMediaType());
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  // The chip the user just tapped, before the list switches. Drives the active chip and a spinner
  // over the still-mounted old list for one small commit; the switch itself runs a frame later.
  const [pendingMediaType, setPendingMediaType] = useState<BrowseMediaType | null>(null);
  const [directorySearchTerm, setDirectorySearchTerm] = useState('');
  const [appliedDirectoryTerm, setAppliedDirectoryTerm] = useState<string | null>(null);
  const [directorySearchMediaType, setDirectorySearchMediaType] =
    useState<BrowseMediaType>(defaultBrowseMediaType());
  const pendingSwitchFrameRef = useRef<number | null>(null);
  const [listPrefs, setListPrefs] = useState<BrowseListPrefs | null>(null);
  const [isCategoryView, setIsCategoryView] = useState<boolean>(false);
  const [categoryOptions, setCategoryOptions] = useState<BrowseCategoryOption[]>([]);
  const [isCategoryLoading, setIsCategoryLoading] = useState<boolean>(false);
  const [isCategoryRefreshing, setIsCategoryRefreshing] = useState<boolean>(false);
  const [categoryErrorKey, setCategoryErrorKey] = useState<string | null>(null);
  const [expandedCategoryRoots, setExpandedCategoryRoots] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const [directoryFeed, setDirectoryFeed] = useState<BrowseFeedResult>({
    kind: 'media',
    rows: [],
  });
  const [isFeedLoading, setIsFeedLoading] = useState<boolean>(true);
  const [isFeedRefreshing, setIsFeedRefreshing] = useState<boolean>(false);
  const [feedErrorKey, setFeedErrorKey] = useState<string | null>(null);
  const [feedHasMore, setFeedHasMore] = useState<boolean>(false);
  const [isFeedLoadingMore, setIsFeedLoadingMore] = useState<boolean>(false);
  const [feedLoadMoreErrorKey, setFeedLoadMoreErrorKey] = useState<string | null>(null);
  // The last page merged into `directoryFeed`.
  const feedPageRef = useRef<number>(1);
  const feedRequestIdRef = useRef<number>(0);
  const categoryRequestIdRef = useRef<number>(0);
  const isFeedRefreshingRef = useRef(false);
  const { playbackNoticeKey, runPlayAction, runQueueAction } = useHomeRowPlayback();
  const { addToPlaylistSheet, requestAddToPlaylist } = useAddToPlaylist();

  // Sort, window, and list or grid belong to one media type. Nothing loads until the read for the
  // selected chip lands, so a switch never fetches with the previous type's sort.
  const activePrefs =
    isHydrated && listPrefs !== null && listPrefs.mediaType === selectedMediaType
      ? listPrefs
      : null;
  const selectedCategory = isHydrated ? (listPrefs?.category ?? null) : null;
  const viewMode = activePrefs?.viewMode ?? defaultBrowseViewMode();
  const viewModeEligible = !isCategoryView && isBrowseViewModeMediaType(selectedMediaType);
  const isGridView = viewModeEligible && viewMode === 'grid';
  const { cellWidth, columns, onListLayout } = useFeedListColumns({
    gap: tokens.spacing.md,
    horizontalInset: tokens.spacing.lg,
    isGridView,
  });
  // The category tree is always one column.
  const listColumns = isCategoryView ? 1 : columns;

  const addToPlaylistTarget = useMemo<{
    kind: 'clip' | 'item';
    medium: 'av' | 'music';
  } | null>(() => {
    if (selectedMediaType === 'clips') {
      return { kind: 'clip', medium: 'av' };
    }
    if (selectedMediaType === 'episodes' || selectedMediaType === 'tracks') {
      return { kind: 'item', medium: selectedMediaType === 'tracks' ? 'music' : 'av' };
    }
    return null;
  }, [selectedMediaType]);

  useEffect(() => {
    let isMounted = true;

    let hasMarkedInitialChip = false;
    const readPrefs = async () => {
      const stored = await readBrowseListPrefs();
      if (!isMounted) {
        return;
      }
      if (!hasMarkedInitialChip) {
        hasMarkedInitialChip = true;
        perfMark('browse.chip.initial', stored.mediaType);
      }
      setSelectedMediaType(stored.mediaType);
      setListPrefs(stored);
      setIsHydrated(true);
    };

    void readPrefs();
    const unsubscribe = subscribeBrowseListPrefs(() => {
      void readPrefs();
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  // Home's empty Browse button can ask for a specific chip. Apply once, persist, then clear the
  // param so returning to Browse later keeps whatever the user last chose here.
  const requestedMediaType = route.params?.mediaType;
  const selectedMediaTypeRef = useRef(selectedMediaType);
  selectedMediaTypeRef.current = selectedMediaType;
  useFocusEffect(
    useCallback(() => {
      if (requestedMediaType === undefined || !isBrowseMediaType(requestedMediaType)) {
        return;
      }

      navigation.setParams({ mediaType: undefined });
      if (requestedMediaType !== selectedMediaTypeRef.current) {
        setDirectorySearchTerm('');
        setAppliedDirectoryTerm(null);
      }
      setIsCategoryView(false);
      setDirectoryFeed(emptyBrowseFeed(requestedMediaType));
      setFeedErrorKey(null);
      setIsFeedLoading(true);
      if (pendingSwitchFrameRef.current !== null) {
        cancelAnimationFrame(pendingSwitchFrameRef.current);
        pendingSwitchFrameRef.current = null;
      }
      setPendingMediaType(null);
      setSelectedMediaType(requestedMediaType);
      void writeBrowseMediaType(requestedMediaType);
    }, [navigation, requestedMediaType])
  );

  const commitMediaTypeChange = useCallback(
    (mediaType: BrowseMediaType) => {
      pendingSwitchFrameRef.current = null;

      // Advancing here invalidates the in-flight read for the chip the user just left, rather than
      // waiting for the next loadFeed to do it.
      feedRequestIdRef.current += 1;

      // Tearing down the old rows is the expensive part of a switch; it runs under the pending
      // spinner, and the pending state hands off to the loading state in this same commit.
      setPendingMediaType(null);
      setSelectedMediaType(mediaType);
      if (mediaType !== selectedMediaType) {
        setDirectorySearchTerm('');
        setAppliedDirectoryTerm(null);
      }
      setIsCategoryView(false);
      setDirectoryFeed(emptyBrowseFeed(mediaType));
      setFeedHasMore(false);
      setIsFeedLoadingMore(false);
      setFeedLoadMoreErrorKey(null);
      feedPageRef.current = 1;
      setFeedErrorKey(null);
      setIsFeedLoading(true);
      void (async () => {
        await writeBrowseMediaType(mediaType);
        perfMark('browse.prefs.end', mediaType);
      })();
    },
    [selectedMediaType]
  );

  const handleMediaTypeChange = useCallback(
    (mediaType: BrowseMediaType) => {
      perfMark('browse.chip.tap', mediaType);
      if (pendingSwitchFrameRef.current !== null) {
        cancelAnimationFrame(pendingSwitchFrameRef.current);
        pendingSwitchFrameRef.current = null;
      }
      if (mediaType === selectedMediaType && !isCategoryView) {
        setPendingMediaType(null);
        return;
      }

      // This commit only touches the chip row and the spinner overlay, so it paints on the next
      // frame; the switch that clears the list waits for that frame.
      setPendingMediaType(mediaType);
      pendingSwitchFrameRef.current = requestAnimationFrame(() => {
        commitMediaTypeChange(mediaType);
      });
    },
    [commitMediaTypeChange, isCategoryView, selectedMediaType]
  );

  const handleCategoriesPress = useCallback(() => {
    const action = categoryChipPressAction({
      category: selectedCategory,
      isListOpen: isCategoryView,
    });
    if (action === 'clear') {
      setListPrefs((current) => (current === null ? current : { ...current, category: null }));
      setDirectorySearchTerm('');
      setAppliedDirectoryTerm(null);
      void writeBrowseCategory(null);
      return;
    }
    setIsCategoryView(action === 'open');
  }, [isCategoryView, selectedCategory]);

  const handleCategorySelect = useCallback(
    (mappingKey: string | null) => {
      const choosingCategory = mappingKey !== null && mappingKey !== '';
      const clearingCategory =
        mappingKey === null && selectedCategory !== null && selectedCategory !== '';
      if (choosingCategory || clearingCategory) {
        setDirectorySearchTerm('');
        setAppliedDirectoryTerm(null);
        setListPrefs((current) => {
          if (current === null) {
            return current;
          }
          return { ...current, category: choosingCategory ? mappingKey : null };
        });
      }
      setIsCategoryView(false);
      void writeBrowseCategory(mappingKey);
    },
    [selectedCategory]
  );

  const handleCategoryExpandToggle = useCallback((rootMappingKey: string) => {
    setExpandedCategoryRoots((current) => {
      const next = new Set(current);
      if (next.has(rootMappingKey)) {
        next.delete(rootMappingKey);
      } else {
        next.add(rootMappingKey);
      }
      return next;
    });
  }, []);

  const handleRangeChange = useCallback(
    (range: BrowseRangeOption) => {
      void writeBrowseRange(selectedMediaType, range);
    },
    [selectedMediaType]
  );

  const handleSortChange = useCallback(
    (sort: BrowseSortOption) => {
      void writeBrowseSort(selectedMediaType, sort);
    },
    [selectedMediaType]
  );

  const handlePlaylistTagChange = useCallback(
    (tag: string | null) => {
      void writeBrowsePlaylistTag(selectedMediaType, tag);
    },
    [selectedMediaType]
  );

  const searchPlaylistTags = useCallback((query: string) => {
    return searchBrowsePlaylistTags(query);
  }, []);

  const handleViewModeChange = useCallback(
    (nextViewMode: HomeViewMode) => {
      setListPrefs((current) =>
        current === null ? current : { ...current, viewMode: nextViewMode }
      );
      void writeBrowseViewMode(selectedMediaType, nextViewMode);
    },
    [selectedMediaType]
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <BrowseOverflowMenu onViewModeChange={handleViewModeChange} viewMode={viewMode} />
      ),
    });
  }, [handleViewModeChange, navigation, viewMode]);

  const loadCategories = useCallback(
    async (source: 'initial' | 'refresh') => {
      if (offlineModeEnabled) {
        return;
      }
      const requestId = categoryRequestIdRef.current + 1;
      categoryRequestIdRef.current = requestId;

      if (source === 'refresh') {
        if (isCategoryRefreshing) {
          return;
        }
        setIsCategoryRefreshing(true);
      } else {
        setIsCategoryLoading(true);
        setIsCategoryRefreshing(false);
      }

      if (requestId === categoryRequestIdRef.current) {
        setCategoryErrorKey(null);
      }
      try {
        const rows = await fetchBrowseCategories();
        if (requestId !== categoryRequestIdRef.current) {
          return;
        }
        setCategoryOptions(rows);
      } catch {
        if (requestId !== categoryRequestIdRef.current) {
          return;
        }
        if (source === 'initial') {
          setCategoryOptions([]);
        }
        setCategoryErrorKey('errors.generic');
      } finally {
        if (requestId === categoryRequestIdRef.current) {
          if (source === 'refresh') {
            setIsCategoryRefreshing(false);
          } else {
            setIsCategoryLoading(false);
          }
        }
      }
    },
    [isCategoryRefreshing, offlineModeEnabled]
  );

  const loadFeed = useCallback(
    async (source: 'initial' | 'refresh' | 'retry') => {
      if (offlineModeEnabled || activePrefs === null) {
        return;
      }
      perfMark('browse.load.start', source);
      const requestId = feedRequestIdRef.current + 1;
      feedRequestIdRef.current = requestId;
      // A next page still in flight is now stale and skips its own cleanup.
      setIsFeedLoadingMore(false);
      setFeedLoadMoreErrorKey(null);

      if (source === 'refresh') {
        if (isFeedRefreshingRef.current) {
          return;
        }
        isFeedRefreshingRef.current = true;
        setIsFeedRefreshing(true);
      } else {
        setIsFeedLoading(true);
        isFeedRefreshingRef.current = false;
        setIsFeedRefreshing(false);
      }

      if (requestId === feedRequestIdRef.current) {
        setFeedErrorKey(null);
      }
      try {
        const result = await fetchBrowseFeedRows(
          selectedMediaType,
          {
            accessToken,
            clearSession,
            refreshToken,
            setTokens,
          },
          {
            category: activePrefs.category,
            page: 1,
            q: appliedDirectoryTerm ?? undefined,
            range: activePrefs.range,
            sort: activePrefs.sort,
            tag: activePrefs.mediaType === 'playlists' ? activePrefs.tag : null,
          }
        );
        perfMark('browse.repo.end', selectedMediaType);
        if (requestId !== feedRequestIdRef.current) {
          return;
        }
        perfMark('browse.rows.set', selectedMediaType);
        setDirectoryFeed(result.feed);
        setFeedHasMore(result.hasMore);
        feedPageRef.current = 1;
      } catch (error) {
        if (requestId !== feedRequestIdRef.current) {
          return;
        }
        if (source === 'initial' || source === 'retry') {
          setDirectoryFeed(emptyBrowseFeed(selectedMediaType));
          setFeedHasMore(false);
        }
        const statusCode = getApiErrorStatus(error);
        if (appliedDirectoryTerm !== null && (statusCode === 400 || statusCode === 503)) {
          setFeedErrorKey('features.browse.search_unavailable');
        } else {
          setFeedErrorKey('errors.generic');
        }
      } finally {
        if (source === 'refresh') {
          isFeedRefreshingRef.current = false;
          if (requestId === feedRequestIdRef.current) {
            setIsFeedRefreshing(false);
          }
        } else if (requestId === feedRequestIdRef.current) {
          setIsFeedLoading(false);
        }
      }
    },
    [
      accessToken,
      activePrefs,
      appliedDirectoryTerm,
      clearSession,
      offlineModeEnabled,
      refreshToken,
      selectedMediaType,
      setTokens,
    ]
  );

  const loadNextFeedPage = useCallback(async () => {
    if (offlineModeEnabled || activePrefs === null || isCategoryView) {
      return;
    }
    // A next page belongs to the current list generation, so it does not advance the request id.
    const requestId = feedRequestIdRef.current;
    const nextPage = feedPageRef.current + 1;

    setIsFeedLoadingMore(true);
    setFeedLoadMoreErrorKey(null);
    try {
      const result = await fetchBrowseFeedRows(
        selectedMediaType,
        {
          accessToken,
          clearSession,
          refreshToken,
          setTokens,
        },
        {
          category: activePrefs.category,
          page: nextPage,
          q: appliedDirectoryTerm ?? undefined,
          range: activePrefs.range,
          sort: activePrefs.sort,
          tag: activePrefs.mediaType === 'playlists' ? activePrefs.tag : null,
        }
      );
      if (requestId !== feedRequestIdRef.current) {
        return;
      }
      setDirectoryFeed((current) => appendBrowseFeedPage(current, result.feed));
      feedPageRef.current = nextPage;
      setFeedHasMore(result.hasMore);
    } catch {
      if (requestId !== feedRequestIdRef.current) {
        return;
      }
      setFeedLoadMoreErrorKey('errors.generic');
    } finally {
      if (requestId === feedRequestIdRef.current) {
        setIsFeedLoadingMore(false);
      }
    }
  }, [
    accessToken,
    activePrefs,
    appliedDirectoryTerm,
    clearSession,
    isCategoryView,
    offlineModeEnabled,
    refreshToken,
    selectedMediaType,
    setTokens,
  ]);

  const handleFeedEndReached = useLoadMoreOnEndReached({
    canLoadMore:
      !isCategoryView &&
      !offlineModeEnabled &&
      canLoadNextPage({
        hasError: feedErrorKey !== null || feedLoadMoreErrorKey !== null,
        hasMore: feedHasMore,
        isLoading: isFeedLoading || isFeedRefreshing,
        isLoadingMore: isFeedLoadingMore,
      }),
    loadMore: loadNextFeedPage,
  });

  const loadCategoriesRef = useRef(loadCategories);
  loadCategoriesRef.current = loadCategories;
  const loadFeedRef = useRef(loadFeed);
  loadFeedRef.current = loadFeed;

  // One animation frame after the pending chip and spinner commit.
  useEffect(() => {
    if (pendingMediaType === null) {
      return;
    }
    const handle = requestAnimationFrame(() => {
      perfMark('browse.chip.pending', pendingMediaType);
    });
    return () => cancelAnimationFrame(handle);
  }, [pendingMediaType]);

  // One animation frame after the selected chip and cleared list commit.
  useEffect(() => {
    if (!isHydrated) {
      return;
    }
    const mediaType = selectedMediaType;
    const handle = requestAnimationFrame(() => {
      perfMark('browse.chip.frame', mediaType);
    });
    return () => cancelAnimationFrame(handle);
  }, [isHydrated, selectedMediaType]);

  useEffect(() => {
    return () => {
      if (pendingSwitchFrameRef.current !== null) {
        cancelAnimationFrame(pendingSwitchFrameRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isCategoryView) {
      return;
    }
    void loadCategoriesRef.current('initial');
  }, [isCategoryView, loadCategories]);

  useEffect(() => {
    if (!isCategoryView || selectedCategory === null) {
      return;
    }
    const selected = categoryOptions.find((option) => option.mappingKey === selectedCategory);
    if (selected === undefined || selected.depth === 0) {
      return;
    }
    setExpandedCategoryRoots((current) => {
      if (current.has(selected.rootMappingKey)) {
        return current;
      }
      const next = new Set(current);
      next.add(selected.rootMappingKey);
      return next;
    });
  }, [categoryOptions, isCategoryView, selectedCategory]);

  useEffect(() => {
    if (directoryFilterMode === 'off') {
      setDirectorySearchTerm('');
      setAppliedDirectoryTerm(null);
      return;
    }
    if (directorySearchMediaType !== selectedMediaType) {
      return;
    }
    const term = browseDirectorySearchTerm(directorySearchTerm);
    if (term === null) {
      setAppliedDirectoryTerm((current) => {
        if (current === null) {
          return current;
        }
        return null;
      });
      return;
    }
    const timer = setTimeout(() => {
      setAppliedDirectoryTerm(term);
    }, BROWSE_DIRECTORY_FILTER_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [directoryFilterMode, directorySearchMediaType, directorySearchTerm, selectedMediaType]);

  useEffect(() => {
    if (isCategoryView) {
      return;
    }
    void loadFeedRef.current('initial');
  }, [
    activePrefs?.category,
    activePrefs?.mediaType,
    activePrefs?.range,
    activePrefs?.sort,
    activePrefs?.tag,
    appliedDirectoryTerm,
    isCategoryView,
    offlineModeEnabled,
    selectedMediaType,
  ]);

  useEffect(() => {
    if (isCategoryView) {
      return;
    }
    const rowCount =
      directoryFeed.kind === 'media'
        ? directoryFeed.rows.length
        : directoryFeed.kind === 'playlists'
          ? directoryFeed.playlists.length
          : directoryFeed.kind === 'users'
            ? directoryFeed.accounts.length
            : directoryFeed.people.length;
    if (rowCount === 0) {
      return;
    }
    const handle = requestAnimationFrame(() => {
      perfMark('browse.paint', selectedMediaType);
    });
    return () => cancelAnimationFrame(handle);
  }, [directoryFeed, isCategoryView, selectedMediaType]);

  const handleRowPress = useCallback(
    (row: HomeFeedRowData) => {
      if (selectedMediaType === 'podcasts') {
        navigation.navigate(
          BROWSE_STACK_ROUTES.PodcastDetail,
          buildPodcastDetailParams({
            podcastId: row.id,
            previewImageUrl: row.imageUrl,
            previewTitle: row.title,
          })
        );
        return;
      }
      if (selectedMediaType === 'episodes') {
        navigation.navigate(
          BROWSE_STACK_ROUTES.EpisodeDetail,
          buildEpisodeDetailParams({
            episodeId: row.id,
            previewImageUrl: row.imageUrl,
          })
        );
        return;
      }
      if (selectedMediaType === 'livestreams') {
        navigation.navigate(
          BROWSE_STACK_ROUTES.EpisodeDetail,
          buildEpisodeDetailParams({
            episodeId: row.id,
            previewImageUrl: row.imageUrl,
          })
        );
        return;
      }
      if (selectedMediaType === 'clips') {
        navigation.navigate(
          BROWSE_STACK_ROUTES.ClipDetail,
          buildClipDetailParams({
            clipId: row.id,
            episodeId: row.parentItemIdText,
          })
        );
        return;
      }
      if (selectedMediaType === 'artists') {
        navigation.navigate(
          BROWSE_STACK_ROUTES.ArtistDetail,
          buildArtistDetailParams({
            artistId: row.id,
            previewImageUrl: row.imageUrl,
            previewTitle: row.title,
          })
        );
        return;
      }
      if (selectedMediaType === 'albums') {
        navigation.navigate(
          BROWSE_STACK_ROUTES.AlbumDetail,
          buildAlbumDetailParams({
            albumId: row.id,
            previewImageUrl: row.imageUrl,
            previewTitle: row.title,
          })
        );
        return;
      }
      if (selectedMediaType === 'tracks') {
        runPlayAction(row, 'tracks');
      }
    },
    [navigation, runPlayAction, selectedMediaType]
  );

  const handleGoToTrack = useCallback(
    (row: HomeFeedRowData) => {
      navigation.navigate(
        BROWSE_STACK_ROUTES.TrackDetail,
        buildTrackDetailParams({
          previewImageUrl: row.imageUrl,
          previewTitle: row.title,
          trackId: row.id,
        })
      );
    },
    [navigation]
  );

  const handleGoToChannel = useCallback(
    (row: HomeFeedRowData) => {
      if (row.channelId === undefined) {
        return;
      }
      if (row.channelKind === 'artists') {
        navigation.navigate(
          BROWSE_STACK_ROUTES.ArtistDetail,
          buildArtistDetailParams({
            artistId: row.channelId,
            previewTitle: row.subtitle,
          })
        );
        return;
      }
      navigation.navigate(
        BROWSE_STACK_ROUTES.AlbumDetail,
        buildAlbumDetailParams({
          albumId: row.channelId,
          previewTitle: row.subtitle,
        })
      );
    },
    [navigation]
  );

  const handlePlaylistPress = useCallback(
    (playlistId: string) => {
      navigation.navigate(BROWSE_STACK_ROUTES.PlaylistDetail, { playlistId });
    },
    [navigation]
  );

  const handleUserPress = useCallback(
    (accountIdText: string) => {
      navigation.navigate(BROWSE_STACK_ROUTES.Profile, { accountIdText });
    },
    [navigation]
  );

  const categoryRows = useMemo<CategoryListRow[]>(() => {
    const allRow: CategoryListRow = {
      expanded: false,
      hasChildren: false,
      id: ALL_BROWSE_CATEGORIES,
      indentDepth: 0,
      mappingKey: null,
      title: t('features.browse.category_all'),
    };
    const mapped = visibleBrowseCategories(categoryOptions, expandedCategoryRoots).map(
      (option) => ({
        expanded: expandedCategoryRoots.has(option.rootMappingKey),
        hasChildren: option.hasChildren,
        id: option.mappingKey,
        indentDepth: option.depth,
        mappingKey: option.mappingKey,
        title: t(`categories.${option.mappingKey}`),
      })
    );
    return [allRow, ...mapped];
  }, [categoryOptions, expandedCategoryRoots, t]);

  const directoryCount =
    directoryFeed.kind === 'playlists'
      ? directoryFeed.playlists.length
      : directoryFeed.kind === 'users'
        ? directoryFeed.accounts.length
        : directoryFeed.kind === 'people'
          ? directoryFeed.people.length
          : directoryFeed.rows.length;

  const listRows = useMemo<BrowseListRow[]>(() => {
    if (isCategoryView) {
      return categoryRows.map((row) => ({ id: row.id, kind: 'category', row }));
    }
    if (directoryFeed.kind === 'playlists') {
      return directoryFeed.playlists.map((playlist) => ({
        id: playlist.id_text,
        kind: 'playlist',
        playlist,
      }));
    }
    if (directoryFeed.kind === 'users') {
      return directoryFeed.accounts.map((account) => ({
        account,
        id: account.id_text,
        kind: 'user',
      }));
    }
    if (directoryFeed.kind === 'people') {
      return directoryFeed.people.map((person) => ({
        id: person.id_text,
        kind: 'person' as const,
        person,
      }));
    }
    return directoryFeed.rows.map((row) => ({ id: row.id, kind: 'feed', row }));
  }, [categoryRows, directoryFeed, isCategoryView]);

  const styles = useMemo(() => {
    const bodyInsets = screenBodyInsets(tokens.spacing);

    return StyleSheet.create({
      categoryRow: {
        borderTopColor: themeStyles.border.borderColor,
        borderTopWidth: StyleSheet.hairlineWidth,
      },
      columnCell: {
        width: cellWidth,
      },
      columnWrapper: {
        gap: tokens.spacing.md,
      },
      container: {
        backgroundColor: themeStyles.screen.backgroundColor,
        flex: 1,
      },
      content: {
        flexGrow: 1,
        paddingBottom: tokens.spacing.lg,
        paddingHorizontal: bodyInsets.paddingHorizontal,
      },
      feedNotice: {
        color: themeStyles.textSecondary.color,
        fontSize: 13,
        marginTop: tokens.spacing.sm,
      },
      listArea: {
        flex: 1,
      },
      listAreaHidden: {
        opacity: 0,
      },
      pendingOverlay: {
        ...StyleSheet.absoluteFill,
        backgroundColor: themeStyles.screen.backgroundColor,
      },
      searchRow: {
        marginBottom: listSearchFieldBottomMargin(
          tokens.spacing,
          isGridView ? 0 : tokens.spacing.base
        ),
      },
      selectorSection: {
        ...bodyInsets,
      },
    });
  }, [cellWidth, isGridView, themeStyles, tokens]);

  const showFeedRows = !isCategoryView && !isFeedLoading && feedErrorKey === null;
  const isFeedBusy = isFeedLoading;
  const showEmptyDirectory = showFeedRows && directoryCount === 0;
  const showCategoryLoading = isCategoryView && isCategoryLoading && categoryOptions.length === 0;

  const categoriesChipLabel =
    selectedCategory !== null ? t(`categories.${selectedCategory}`) : t('categories.categories');

  const handlePlayPress = useCallback(
    (nextRow: HomeFeedRowData) => {
      runPlayAction(nextRow, browsePlayMediaType(selectedMediaType));
    },
    [runPlayAction, selectedMediaType]
  );

  const handleQueuePress = useCallback(
    (nextRow: HomeFeedRowData, position: QueueActionPosition) => {
      runQueueAction(nextRow, browsePlayMediaType(selectedMediaType), position);
    },
    [runQueueAction, selectedMediaType]
  );

  const handleAddToPlaylistPress = useCallback(
    (nextRow: HomeFeedRowData) => {
      if (addToPlaylistTarget === null) {
        return;
      }
      requestAddToPlaylist({
        idText: nextRow.id,
        kind: addToPlaylistTarget.kind,
        medium: addToPlaylistTarget.medium,
      });
    },
    [addToPlaylistTarget, requestAddToPlaylist]
  );

  const handleRetryFeed = useCallback(() => {
    void loadFeed('retry');
  }, [loadFeed]);

  const handleRetryFeedPage = useCallback(() => {
    setFeedLoadMoreErrorKey(null);
    void loadNextFeedPage();
  }, [loadNextFeedPage]);

  const handleRetryCategories = useCallback(() => {
    void loadCategories('initial');
  }, [loadCategories]);

  const handleRefreshList = useCallback(() => {
    if (isCategoryView) {
      void loadCategories('refresh');
      return;
    }
    void loadFeed('refresh');
  }, [isCategoryView, loadCategories, loadFeed]);

  const listHeader = useMemo(
    () => (
      <>
        {!isCategoryView && !isFeedBusy && feedErrorKey !== null ? (
          <ListError
            messageKey={feedErrorKey}
            onRetry={handleRetryFeed}
            testID="browse-list-error"
          />
        ) : null}
        {isCategoryView && categoryErrorKey !== null ? (
          <ListError
            messageKey={categoryErrorKey}
            onRetry={handleRetryCategories}
            testID="browse-category-error"
          />
        ) : null}
      </>
    ),
    [
      categoryErrorKey,
      feedErrorKey,
      handleRetryCategories,
      handleRetryFeed,
      isCategoryView,
      isFeedBusy,
    ]
  );

  const showBrowseByRecent =
    showEmptyDirectory && (activePrefs?.sort ?? defaultBrowseSort()) === 'top';

  const handleBrowseByRecent = useCallback(() => {
    handleSortChange('recent');
  }, [handleSortChange]);

  const displayedMediaType = pendingMediaType ?? selectedMediaType;
  const globalSearchMedium = feedDirectoryGlobalSearchMedium(
    ACTIVE_FEED_DIRECTORY_ID,
    displayedMediaType
  );

  const listEmpty = useMemo(
    () =>
      // Feed loading lives in the list-area overlay for the whole showsLoading interval.
      showCategoryLoading ? (
        <LoadingSection testID="browse-category-loading" />
      ) : showEmptyDirectory && appliedDirectoryTerm !== null && globalSearchMedium !== null ? (
        <DirectoryGlobalSearchPrompt
          medium={globalSearchMedium}
          query={appliedDirectoryTerm}
          variant="empty"
        />
      ) : showEmptyDirectory ? (
        <ListEmpty
          actionLabelKey={showBrowseByRecent ? 'features.browse.browse_by_most_recent' : undefined}
          messageKey={browseEmptyMessageKey(selectedMediaType)}
          onAction={showBrowseByRecent ? handleBrowseByRecent : undefined}
          testID="browse-list-empty"
        />
      ) : null,
    [
      appliedDirectoryTerm,
      globalSearchMedium,
      handleBrowseByRecent,
      selectedMediaType,
      showBrowseByRecent,
      showCategoryLoading,
      showEmptyDirectory,
    ]
  );

  const listFooter = useMemo(
    () =>
      isCategoryView ? null : (
        <>
          {isFeedLoadingMore ? (
            <ListLoading testID="browse-list-loading-more" />
          ) : feedLoadMoreErrorKey !== null ? (
            <ListError
              messageKey={feedLoadMoreErrorKey}
              onRetry={handleRetryFeedPage}
              testID="browse-list-load-more-error"
            />
          ) : null}
          {playbackNoticeKey !== null ? (
            <Text style={styles.feedNotice}>{t(playbackNoticeKey)}</Text>
          ) : null}
          {showFeedRows &&
          directoryCount > 0 &&
          !feedHasMore &&
          !isFeedLoadingMore &&
          appliedDirectoryTerm !== null &&
          globalSearchMedium !== null ? (
            <DirectoryGlobalSearchPrompt
              medium={globalSearchMedium}
              query={appliedDirectoryTerm}
              variant="lastPage"
            />
          ) : null}
        </>
      ),
    [
      appliedDirectoryTerm,
      directoryCount,
      feedHasMore,
      feedLoadMoreErrorKey,
      globalSearchMedium,
      handleRetryFeedPage,
      isCategoryView,
      isFeedLoadingMore,
      playbackNoticeKey,
      showFeedRows,
      styles.feedNotice,
      t,
    ]
  );

  const refreshControl = useMemo(
    () => (
      <RefreshControl
        onRefresh={handleRefreshList}
        refreshing={isCategoryView ? isCategoryRefreshing : isFeedRefreshing}
        tintColor={themeStyles.buttonPrimary.backgroundColor}
      />
    ),
    [
      handleRefreshList,
      isCategoryRefreshing,
      isCategoryView,
      isFeedRefreshing,
      themeStyles.buttonPrimary.backgroundColor,
    ]
  );

  const rowAddToPlaylistPress =
    status === 'authenticated' && addToPlaylistTarget !== null
      ? handleAddToPlaylistPress
      : undefined;
  const rowGoToChannel = selectedMediaType === 'tracks' ? handleGoToChannel : undefined;
  const rowGoToTrack = selectedMediaType === 'tracks' ? handleGoToTrack : undefined;
  const feedCellStyle = listColumns > 1 ? styles.columnCell : undefined;
  const categoryRowStyles = useMemo(
    () => ({
      categoryRow: styles.categoryRow,
    }),
    [styles.categoryRow]
  );

  const renderItem = useCallback(
    ({ item }: { item: BrowseListRow }) => {
      if (item.kind === 'category') {
        const isSelected =
          item.row.mappingKey === null
            ? selectedCategory === null
            : item.row.mappingKey === selectedCategory;
        return (
          <BrowseCategoryItem
            isSelected={isSelected}
            onSelect={handleCategorySelect}
            onToggleExpand={handleCategoryExpandToggle}
            row={item.row}
            styles={categoryRowStyles}
          />
        );
      }

      if (item.kind === 'playlist') {
        return (
          <BrowsePlaylistItem
            cellStyle={feedCellStyle}
            onPress={handlePlaylistPress}
            playlist={item.playlist}
          />
        );
      }

      if (item.kind === 'user') {
        return (
          <BrowseUserItem
            account={item.account}
            cellStyle={feedCellStyle}
            onPress={handleUserPress}
          />
        );
      }

      if (item.kind === 'person') {
        return (
          <PersonListRow
            channels={commaSeparatedLine(item.person.top_channel_titles)}
            imageUrl={item.person.list_image_url}
            name={item.person.display_name}
            onPress={() => {
              navigation.navigate('PersonDetail', {
                personId: item.person.id_text,
                previewImageUrl: item.person.list_image_url,
                previewTitle: item.person.display_name,
              });
            }}
            testID={`browse-person-row-${item.person.id_text}`}
          />
        );
      }

      return (
        <BrowseFeedItem
          addToPlaylistPress={rowAddToPlaylistPress}
          artworkEdge={cellWidth}
          cellStyle={feedCellStyle}
          goToChannel={rowGoToChannel}
          goToTrack={rowGoToTrack}
          isGridView={isGridView}
          mediaType={selectedMediaType}
          onPlay={handlePlayPress}
          onPress={handleRowPress}
          onQueue={selectedMediaType === 'livestreams' ? undefined : handleQueuePress}
          row={item.row}
          share={selectedMediaType === 'livestreams' ? shareLivestreamRow : undefined}
        />
      );
    },
    [
      categoryRowStyles,
      cellWidth,
      feedCellStyle,
      handleCategoryExpandToggle,
      handleCategorySelect,
      handlePlayPress,
      handlePlaylistPress,
      handleQueuePress,
      handleRowPress,
      handleUserPress,
      navigation,
      isGridView,
      rowAddToPlaylistPress,
      rowGoToChannel,
      rowGoToTrack,
      selectedCategory,
      selectedMediaType,
    ]
  );

  const gridViewLabel = isGridView ? t('layouts.grid_view') : undefined;
  const listData = isCategoryView
    ? showCategoryLoading
      ? EMPTY_BROWSE_LIST_ROWS
      : listRows
    : showFeedRows
      ? listRows
      : EMPTY_BROWSE_LIST_ROWS;
  const listExtraData = `${isCategoryView}:${selectedCategory ?? ''}:${[...expandedCategoryRoots].join(',')}:${isGridView}`;

  // Memoized so a pending chip tap re-renders only the chip row and the overlay; the list props
  // do not depend on `pendingMediaType`, and FillList itself is not memoized.
  const feedList = useMemo(
    () => (
      <FillList
        ListEmptyComponent={listEmpty}
        ListFooterComponent={listFooter}
        ListHeaderComponent={listHeader}
        accessibilityLabel={gridViewLabel}
        accessibilityRole="list"
        columnWrapperStyle={listColumns > 1 ? styles.columnWrapper : undefined}
        contentContainerStyle={styles.content}
        data={listData}
        extraData={listExtraData}
        keyboardShouldPersistTaps="handled"
        key={`cols-${listColumns}-${isCategoryView ? 'cat' : 'feed'}`}
        keyExtractor={browseListRowKeyExtractor}
        numColumns={listColumns}
        onEndReached={isCategoryView ? undefined : handleFeedEndReached}
        onEndReachedThreshold={LIST_END_REACHED_THRESHOLD}
        onLayout={onListLayout}
        refreshControl={refreshControl}
        renderItem={renderItem}
        testID="browse-feed-list"
      />
    ),
    [
      gridViewLabel,
      handleFeedEndReached,
      isCategoryView,
      listColumns,
      listData,
      listEmpty,
      listExtraData,
      listFooter,
      listHeader,
      onListLayout,
      refreshControl,
      renderItem,
      styles.columnWrapper,
      styles.content,
    ]
  );

  if (directorySearchMediaType !== displayedMediaType) {
    setDirectorySearchMediaType(displayedMediaType);
    setDirectorySearchTerm('');
  }
  const sortChipPrefs =
    listPrefs !== null && listPrefs.mediaType === displayedMediaType ? listPrefs : null;
  const isSwitchPending = pendingMediaType !== null;
  const showSortChip = shouldShowBrowseSortChip(
    displayedMediaType,
    isCategoryView && !isSwitchPending
  );

  const showsLoading = isSwitchPending || (isFeedLoading && !isCategoryView);

  useLayoutEffect(() => {
    if (showsLoading) {
      stampPerfFrame('spinner.visible');
    }
  }, [showsLoading]);

  useLayoutEffect(() => {
    if (!isSwitchPending && !isFeedLoading && !isCategoryView) {
      stampPerfFrame('list.visible');
    }
  }, [directoryFeed, isCategoryView, isFeedLoading, isSwitchPending]);

  if (offlineModeEnabled) {
    return (
      <KeyboardAwareView style={styles.container} testID="browse-screen">
        <ListEmpty
          messageKey={OFFLINE_UNAVAILABLE_MESSAGE_KEY}
          testID="browse-offline-unavailable"
        />
      </KeyboardAwareView>
    );
  }

  const browseCategoryChip = shouldShowBrowseCategoryChip(displayedMediaType);
  const directoryFilter = browseDirectorySearchForChip(displayedMediaType);
  const directoryFilterLabel = t(BROWSE_DIRECTORY_SEARCH_LABEL_KEY);
  const directoryFilterPlaceholder = t(directoryFilter.placeholderKey);
  const showDirectoryFilter =
    directoryFilterMode !== 'off' &&
    isHydrated &&
    isBrowseDirectorySearchVisible({
      categoryListOpen: browseCategoryChip && isCategoryView,
      categoryChosen: browseCategoryChip && selectedCategory !== null && selectedCategory !== '',
    });

  return (
    <KeyboardAwareView style={styles.container} testID="browse-screen">
      <View style={styles.selectorSection}>
        {isHydrated ? (
          <MediaTypeSelector
            labelKeys={MEDIA_TYPE_LABEL_KEYS}
            trailing={
              <>
                {browseCategoryChip ? (
                  <SectionChip
                    label={categoriesChipLabel}
                    onPress={handleCategoriesPress}
                    selected={isCategoryView || selectedCategory !== null}
                    testID="browse-category-button"
                    variant="filter"
                  />
                ) : null}
                {displayedMediaType === 'playlists' ? (
                  <BrowsePlaylistTagChip
                    onChange={handlePlaylistTagChange}
                    onSearch={searchPlaylistTags}
                    tag={sortChipPrefs?.mediaType === 'playlists' ? sortChipPrefs.tag : null}
                  />
                ) : null}
                {showSortChip ? (
                  <BrowseSortChip
                    onRangeChange={handleRangeChange}
                    onSortChange={handleSortChange}
                    range={sortChipPrefs?.range ?? DEFAULT_BROWSE_RANGE}
                    sort={sortChipPrefs?.sort ?? defaultBrowseSort()}
                  />
                ) : null}
              </>
            }
            onChange={handleMediaTypeChange}
            selectedMediaType={displayedMediaType}
            testIDPrefix="browse"
            types={BROWSE_MEDIA_TYPE_ORDER}
          />
        ) : null}
        {showDirectoryFilter ? (
          <ListSearchHeader hasItemsBelow={!isGridView} style={styles.searchRow}>
            <BrowseDirectorySearchField
              label={directoryFilterLabel}
              onChangeText={setDirectorySearchTerm}
              placeholder={directoryFilterPlaceholder}
              value={directorySearchTerm}
            />
          </ListSearchHeader>
        ) : null}
      </View>
      <View style={styles.listArea}>
        <View
          importantForAccessibility={showsLoading ? 'no-hide-descendants' : 'auto'}
          pointerEvents={showsLoading ? 'none' : 'auto'}
          style={[styles.listArea, showsLoading ? styles.listAreaHidden : null]}
        >
          {feedList}
        </View>
        {showsLoading ? (
          <View style={styles.pendingOverlay}>
            <LoadingSection testID="browse-list-loading" />
          </View>
        ) : null}
      </View>
      {addToPlaylistSheet}
    </KeyboardAwareView>
  );
}
