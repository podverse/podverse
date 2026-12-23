import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FlatList } from 'react-native';
import { StyleSheet, Text, View } from 'react-native';

import type {
  DTOChannel,
  DTOClip,
  DTOItem,
  DTOItemChapter,
  DTOItemSoundbite,
  TranscriptRow,
} from '@podverse/helpers';
import {
  chapterSectionHasImages,
  primaryChannelListArtworkUrl,
  resolveFundingLinks,
} from '@podverse/helpers';
import { toNonEmptyTrimmedString } from '@podverse/helpers/guards';
import { formatHHMMSS } from '@podverse/helpers/time';
import { getBoostEligibilityForContent } from '@podverse/v4v-metaboost';

import { requestWithoutMobileAuth } from '../../auth';
import { BoostHeaderAction } from '../../components/boost/BoostHeaderAction';
import {
  directoryBoostItemRoute,
  ReceivedBoostsSection,
} from '../../components/boost/ReceivedBoostsSection';
import { useBoostSheet } from '../../components/boost/useBoostSheet';
import {
  DescriptionText,
  FundingLinksSection,
  ItemChapterRow,
  PeoplePane,
  toAboutPersonFromItem,
  TRANSCRIPT_FOLLOW_BAR_STICKY_INDEX,
  TranscriptFollowBar,
  TranscriptListRow,
} from '../../components/content';
import type { MenuSelectChipOption, SectionChipItem } from '../../components/form';
import { MenuSelectChip, SectionChipRow } from '../../components/form';
import { FillList } from '../../components/primitives';
import { HeaderBarAction } from '../../components/screen/HeaderBarAction';
import { HeaderBarActions } from '../../components/screen/HeaderBarActions';
import { KeyboardAwareView } from '../../components/screen/KeyboardAwareView';
import { ListEmpty } from '../../components/state/ListEmpty';
import { ListError } from '../../components/state/ListError';
import { ListLoading } from '../../components/state/ListLoading';
import { LoadingSection } from '../../components/state/LoadingSection';
import { persistRememberedChannelBoostAction } from '../../data/repositories/channelActionChromeRepository';
import { channelItemsRepository } from '../../data/repositories/channelItemsRepository';
import { getItemPrimaryImageUrl } from '../../data/repositories/channelItemWindow';
import { downloadsRepository } from '../../data/repositories/downloadsRepository';
import { playableItemRepository } from '../../data/repositories/playableItemRepository';
import { playbackContentRepository } from '../../data/repositories/playbackContentRepository';
import { sectionChromeFlagsRepository } from '../../data/repositories/sectionChromeFlagsRepository';
import { subscriptionsRepository } from '../../data/repositories/subscriptionsRepository';
import { useItemBoostHeader } from '../../hooks/useItemBoostHeader';
import { useItemDescriptionView } from '../../hooks/useItemDescription';
import { useLoadMoreOnEndReached } from '../../hooks/useLoadMoreOnEndReached';
import { useTranscriptFollowControls } from '../../hooks/useTranscriptFollowControls';
import { useTranscriptListAutoscroll } from '../../hooks/useTranscriptListAutoscroll';
import { shouldReplaceCachedValue } from '../../lib/cachedValue';
import { cacheItemDescriptionFromDetail } from '../../lib/content/itemDescriptionAccess';
import {
  descriptionViewHasProse,
  summaryChipVisibility,
} from '../../lib/content/summaryChipVisibility';
import { replaceScreenIfMerged } from '../../lib/mergeRedirectNavigation';
import {
  isEpisodeTabNetworkBody,
  OFFLINE_UNAVAILABLE_MESSAGE_KEY,
} from '../../lib/offlineModeViews';
import { canLoadNextPage, LIST_END_REACHED_THRESHOLD } from '../../lib/pagination/pagedList';
import { clipToHomeRow } from '../../lib/rows/homeRowMappers';
import type { ItemSectionChromeFlags } from '../../lib/sectionChromeFlags';
import { getCachedItemSectionFlags } from '../../lib/sectionChromeFlags';
import { SHARE_HEADER_ICON } from '../../lib/share/shareHeaderIcon';
import { buildPublicShareUrl, shareResolvedUrl } from '../../lib/share/shareNowPlaying';
import type { ChannelBrowseStackParamList } from '../../navigation';
import {
  buildClipDetailParams,
  buildPodcastDetailParams,
  CHANNEL_BROWSE_STACK_ROUTES,
} from '../../navigation';
import { usePlaybackSession } from '../../playback/PlaybackProvider';
import { useItemDescriptionClock } from '../../playback/useItemDescriptionClock';
import { usePlayingChapterIdText } from '../../playback/usePlayingChapterIdText';
import { usePlayingTranscriptIndex } from '../../playback/usePlayingTranscriptIndex';
import type { EpisodeClipSort } from '../../prefs/detailListPrefs';
import { EPISODE_CLIP_SORT_OPTIONS } from '../../prefs/detailListPrefs';
import { useOfflineMode } from '../../prefs/offlineMode';
import { listHeaderStackGap, screenBodyInsets } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';
import type { HomeFeedRowData } from '../home/homeFeedData';
import { mapItemToHomeFeedRow } from '../home/homeFeedData';
import { HomeFeedRow } from '../home/HomeFeedRow';
import type { QueueActionPosition } from '../home/useHomeRowPlayback';
import { useHomeRowPlayback } from '../home/useHomeRowPlayback';
import { useAddToPlaylist } from '../library/useAddToPlaylist';
import type { EpisodeDetailTab } from './episodeDetailTabs';
import { resolveEpisodeDetailTabs } from './episodeDetailTabs';
import { EpisodePlayChrome } from './EpisodePlayChrome';
import { EPISODE_TAB_LABEL_KEYS, itemSectionFlagsFromDto } from './episodeTabs';
import { useEpisodeSectionPanes } from './useEpisodeSectionPanes';

type EpisodeDetailScreenProps = NativeStackScreenProps<
  ChannelBrowseStackParamList,
  'EpisodeDetail'
>;

type EpisodePaneRow =
  | { type: 'chapter'; id: string; chapter: DTOItemChapter }
  | { type: 'clip'; id: string; clip: DTOClip }
  | { type: 'follow-bar'; id: string }
  | { type: 'soundbite'; id: string; index: number; soundbite: DTOItemSoundbite }
  | { type: 'transcript'; id: string; index: number; row: TranscriptRow };

const TRANSCRIPT_FOLLOW_BAR_ID = 'transcript-follow-bar';

const CLIP_SORT_LABEL_KEYS: Record<EpisodeClipSort, string> = {
  oldest: 'filters.sort.oldest',
  recent: 'filters.sort.recent',
};

const toSoundbiteRow = (
  soundbite: DTOItemSoundbite,
  index: number,
  fallbackTitle: string
): HomeFeedRowData => {
  return {
    id: soundbite.id_text,
    imageUrl:
      soundbite.item !== undefined && soundbite.item !== null
        ? getItemPrimaryImageUrl(soundbite.item)
        : null,
    subtitle: formatHHMMSS(Number(soundbite.start_time)),
    title: soundbite.title ?? `${fallbackTitle} ${index + 1}`,
  };
};

const episodePaneRowKeyExtractor = (row: EpisodePaneRow): string => row.id;

function EpisodeSoundbiteRow({
  onPlay,
  onQueue,
  soundbite,
  soundbiteIndex,
}: {
  onPlay: (soundbite: DTOItemSoundbite) => void;
  onQueue: (row: HomeFeedRowData, position: QueueActionPosition) => void;
  soundbite: DTOItemSoundbite;
  soundbiteIndex: number;
}) {
  const { t } = useTranslation();
  const row = useMemo(
    () => toSoundbiteRow(soundbite, soundbiteIndex, t('info.soundbite.official_clip')),
    [soundbite, soundbiteIndex, t]
  );
  const handlePlay = useCallback(() => {
    onPlay(soundbite);
  }, [onPlay, soundbite]);

  return (
    <HomeFeedRow
      mediaType="clips"
      onPlayPress={handlePlay}
      onPress={handlePlay}
      onQueuePress={onQueue}
      row={row}
    />
  );
}

function EpisodeClipRow({
  clip,
  onPlay,
  onPress,
  onQueue,
}: {
  clip: DTOClip;
  onPlay: (row: HomeFeedRowData) => void;
  onPress: (clipId: string) => void;
  onQueue: (row: HomeFeedRowData, position: QueueActionPosition) => void;
}) {
  const row = useMemo(() => clipToHomeRow(clip), [clip]);
  const handlePress = useCallback(() => {
    onPress(clip.id_text);
  }, [clip.id_text, onPress]);

  return (
    <HomeFeedRow
      mediaType="clips"
      onPlayPress={onPlay}
      onPress={handlePress}
      onQueuePress={onQueue}
      row={row}
      showChannelContext={false}
    />
  );
}

/**
 * An episode as one scrolling column.
 *
 * Artwork, titles, the play bar, and the section chips live in the list header so a long episode
 * title grows the page instead of covering the chips. The active pane owns the rows (or the
 * footer, for prose). Switching chips resets scroll to the top.
 */
export function EpisodeDetailScreen({ navigation, route }: EpisodeDetailScreenProps) {
  const { t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const { enabled: offlineModeEnabled } = useOfflineMode();
  const { addToPlaylistSheet, requestAddToPlaylist } = useAddToPlaylist();
  const { boostSheet, openBoost } = useBoostSheet();
  const { episodeId, previewCanShowBoostAction } = route.params;
  const previewImageUrl = route.params.previewImageUrl;
  const listRef = useRef<FlatList<EpisodePaneRow>>(null);
  const [previewFlags, setPreviewFlags] = useState<ItemSectionChromeFlags | null>(() =>
    getCachedItemSectionFlags(episodeId)
  );
  const [boostsSelected, setBoostsSelected] = useState(false);
  const [episode, setEpisode] = useState<DTOItem | null>(null);
  const [channel, setChannel] = useState<DTOChannel | null>(null);
  const [channelTitle, setChannelTitle] = useState<string | null>(null);
  const [knownListArtworkUri, setKnownListArtworkUri] = useState<string | null>(() =>
    toNonEmptyTrimmedString(route.params.previewImageUrl)
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [artworkLookupSettled, setArtworkLookupSettled] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const episodeRef = useRef<DTOItem | null>(episode);
  const [loadedEpisodeId, setLoadedEpisodeId] = useState(episodeId);
  if (loadedEpisodeId !== episodeId) {
    episodeRef.current = null;
    setLoadedEpisodeId(episodeId);
    setEpisode(null);
    setChannel(null);
    setChannelTitle(null);
    setKnownListArtworkUri(toNonEmptyTrimmedString(route.params.previewImageUrl));
    setErrorKey(null);
    setIsLoading(true);
    setArtworkLookupSettled(false);
  } else {
    episodeRef.current = episode;
  }
  const { playbackNoticeKey, runMarkAsPlayedAction, runPlayAction, runQueueAction } =
    useHomeRowPlayback();
  const { playSoundbite } = usePlaybackSession();
  const onDescriptionClock = useItemDescriptionClock(episode, channel);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        chipRow: {
          marginTop: listHeaderStackGap(tokens.spacing),
        },
        container: {
          backgroundColor: themeStyles.screen.backgroundColor,
          flex: 1,
        },
        description: {
          ...typography.prose,
          color: themeStyles.textPrimary.color,
        },
        list: {
          backgroundColor: themeStyles.screen.backgroundColor,
          flex: 1,
        },
        listContent: {
          paddingBottom: tokens.spacing['2xl'],
          paddingHorizontal: screenBodyInsets(tokens.spacing).paddingHorizontal,
          paddingTop: screenBodyInsets(tokens.spacing).paddingTop,
        },
        notice: {
          ...typography.caption,
          color: themeStyles.textSecondary.color,
          marginTop: tokens.spacing.sm,
        },
        showMore: {
          ...typography.caption,
          color: tokens.text.link,
          marginTop: tokens.spacing.sm,
        },
      }),
    [themeStyles, tokens]
  );

  const applyEpisode = useCallback(
    (item: DTOItem, nextChannel: DTOChannel | null, nextTitle: string | null) => {
      setEpisode((current) => (shouldReplaceCachedValue(current, item) ? item : current));
      const nextFlags = itemSectionFlagsFromDto(item);
      if (nextChannel === null) {
        setPreviewFlags((current) => ({
          ...nextFlags,
          hasBoosts: current?.hasBoosts === true,
        }));
        void sectionChromeFlagsRepository.mergeItem(episodeId, nextFlags);
      } else {
        const nextHasBoosts = getBoostEligibilityForContent({
          channel: nextChannel,
          itemGuid: item.guid ?? null,
        }).canShowBoostMessagesTab;
        const flags = { ...nextFlags, hasBoosts: nextHasBoosts };
        setPreviewFlags(flags);
        void sectionChromeFlagsRepository.mergeItem(episodeId, flags);
        persistRememberedChannelBoostAction({
          can_show_boost_action:
            nextChannel.can_show_boost_action ??
            getBoostEligibilityForContent({ channel: nextChannel }).canShowBoostAction,
          id_text: nextChannel.id_text,
        });
        setChannel((current) =>
          shouldReplaceCachedValue(current, nextChannel) ? nextChannel : current
        );
        setChannelTitle((current) => (current === nextChannel.title ? current : nextChannel.title));
        return;
      }

      if (nextTitle !== null) {
        setChannelTitle((current) => (current === nextTitle ? current : nextTitle));
      }
    },
    [episodeId]
  );

  /**
   * The stored item has no show image. Read the local follow before the header paints so the
   * first frame uses that image. The route preview, when present, is already in state.
   */
  const rememberListArtwork = useCallback(
    async (item: DTOItem) => {
      if (toNonEmptyTrimmedString(previewImageUrl) !== null) {
        return;
      }
      if (getItemPrimaryImageUrl(item) !== null) {
        return;
      }
      const nestedChannelId = item.channel?.id_text?.trim() ?? '';
      const channelId =
        nestedChannelId.length > 0
          ? nestedChannelId
          : await channelItemsRepository.getChannelIdForItem(item.id_text);
      if (channelId === null || channelId.length === 0) {
        return;
      }
      const local = await subscriptionsRepository.getByIdText(channelId);
      const imageUrl = toNonEmptyTrimmedString(local?.imageUrl ?? null);
      if (imageUrl === null) {
        return;
      }
      setKnownListArtworkUri((current) => (current === null ? imageUrl : current));
    },
    [previewImageUrl]
  );

  /**
   * Paint the stored item immediately when this device already has it, then correct it from the
   * server without a second render when the payloads match. Search / unfollowed episodes have
   * nothing stored and wait on the fetch. A download with no channel row paints from the stored
   * playable item. Offline Mode stays on the stored item (and download chrome for the channel
   * title).
   */
  const loadEpisode = useCallback(async () => {
    const keepVisible = episodeRef.current !== null;
    if (!keepVisible) {
      setIsLoading(true);
      setArtworkLookupSettled(false);
    }
    setErrorKey(null);
    const stored = await channelItemsRepository.getByIdText(episodeId);
    let paintedFromPlayable = false;

    if (stored !== null) {
      await rememberListArtwork(stored);
      applyEpisode(stored, stored.channel ?? null, stored.channel?.title ?? null);
      if (stored.channel === undefined || stored.channel === null) {
        const localChannel = await playbackContentRepository.getLocalChannelForItem(episodeId);
        if (localChannel !== null) {
          applyEpisode(stored, localChannel, localChannel.title);
        }
      }
      setIsLoading(false);
    } else {
      const playable = await playableItemRepository.getByIdText(episodeId);
      if (playable !== null) {
        const download = await downloadsRepository.getByItemIdText(episodeId);
        await rememberListArtwork(playable);
        applyEpisode(playable, null, download?.channelTitle ?? null);
        paintedFromPlayable = true;
        setIsLoading(false);
      }
    }

    if (offlineModeEnabled) {
      if (stored === null && !paintedFromPlayable) {
        const download = await downloadsRepository.getByItemIdText(episodeId);
        setEpisode(null);
        setChannel(null);
        setChannelTitle(download?.channelTitle ?? null);
        setErrorKey(null);
        setIsLoading(false);
      }
      setArtworkLookupSettled(true);
      return;
    }

    try {
      const fresh = await requestWithoutMobileAuth(async (api) =>
        api.reqItemGetByIdOrIdText(episodeId)
      );
      void channelItemsRepository.updateStoredItem(fresh);
      void cacheItemDescriptionFromDetail(fresh);

      let nextChannel = fresh.channel ?? null;
      if (nextChannel === null) {
        try {
          nextChannel = await requestWithoutMobileAuth(async (api) =>
            api.reqChannelGetByIdOrIdText(fresh.channel_id)
          );
        } catch {
          nextChannel = null;
        }
      }

      await rememberListArtwork(fresh);
      applyEpisode(fresh, nextChannel, nextChannel?.title ?? null);
    } catch (error) {
      const replaced = await replaceScreenIfMerged({
        currentIdText: episodeId,
        error,
        loadChannel: (idText) =>
          requestWithoutMobileAuth(async (api) => api.reqChannelGetByIdOrIdText(idText)),
        loadItem: (idText) =>
          requestWithoutMobileAuth(async (api) => api.reqItemGetByIdOrIdText(idText)),
        navigation,
      });
      if (replaced) {
        return;
      }
      if (!keepVisible && stored === null && !paintedFromPlayable) {
        setErrorKey('errors.generic');
        setEpisode(null);
        setChannel(null);
        setChannelTitle(null);
      }
    } finally {
      setIsLoading(false);
      setArtworkLookupSettled(true);
    }
  }, [applyEpisode, episodeId, navigation, offlineModeEnabled, rememberListArtwork]);

  useEffect(() => {
    void loadEpisode();
  }, [loadEpisode]);

  useEffect(() => {
    setPreviewFlags(getCachedItemSectionFlags(episodeId));
    setBoostsSelected(false);
  }, [episodeId]);

  const handleShare = useCallback(() => {
    shareResolvedUrl(buildPublicShareUrl('episode', episodeId));
  }, [episodeId]);

  const { canShowBoost, onBoostPress } = useItemBoostHeader(
    channel,
    episode,
    episodeId,
    openBoost,
    previewCanShowBoostAction
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <HeaderBarActions>
          {canShowBoost ? (
            <BoostHeaderAction onPress={onBoostPress} testID="episode-detail-boost" />
          ) : null}
          <HeaderBarAction
            accessibilityLabel={t('features.share')}
            icon={SHARE_HEADER_ICON}
            onPress={handleShare}
            testID="episode-detail-share"
          />
        </HeaderBarActions>
      ),
    });
  }, [canShowBoost, handleShare, navigation, onBoostPress, t]);

  const descriptionView = useItemDescriptionView(episode);
  const description = descriptionView.resolved;
  const descriptionHasProse = descriptionViewHasProse(
    episode?.item_description ?? null,
    description
  );
  const summaryVisibility = summaryChipVisibility({
    itemLoaded: episode !== null,
    learned: previewFlags?.hasSummary,
    prose: descriptionHasProse,
    settled: descriptionView.settled,
  });
  useEffect(() => {
    if (episode === null || !descriptionView.settled) {
      return;
    }
    const hasSummary = descriptionViewHasProse(episode.item_description ?? null, description);
    void sectionChromeFlagsRepository.mergeItem(episodeId, { hasSummary });
    setPreviewFlags((current) => (current === null ? current : { ...current, hasSummary }));
  }, [description, descriptionView.settled, episode, episodeId]);

  const {
    activeTab,
    chapterRows,
    clipHasMore,
    clipLoadMoreErrorKey,
    clipRows,
    clipSort,
    isLoadingMoreClips,
    isPrefsHydrated,
    isTabLoading,
    loadMoreClips: handleLoadMoreClips,
    loadTab,
    selectClipSort: handleClipSortSelect,
    selectTab: handleTabPress,
    soundbiteRows,
    tabErrorKey,
    transcriptRows,
  } = useEpisodeSectionPanes({
    channelFundings: channel?.channel_fundings,
    episode,
    itemIdText: episodeId,
    offlineModeEnabled,
    previewFlags,
    summary: summaryVisibility,
  });
  const chapterListShowsImages = chapterSectionHasImages(chapterRows);
  const chapterFallbackImageUrl = episode !== null ? getItemPrimaryImageUrl(episode) : null;
  const playingChapterIdText = usePlayingChapterIdText({
    chapters: chapterRows,
    itemMediaId: episode?.id_text ?? null,
  });
  const {
    autoScrollOn,
    filteredRows: filteredTranscriptRows,
    filterTerm,
    setFilterTerm,
    toggleAutoScroll,
  } = useTranscriptFollowControls({
    itemMediaId: episode?.id_text ?? null,
    rows: transcriptRows,
  });
  const playingTranscriptIndex = usePlayingTranscriptIndex({
    itemMediaId: episode?.id_text ?? null,
    rows: filteredTranscriptRows,
  });
  const transcriptStickyOffset = activeTab === 'transcript' && transcriptRows.length > 0 ? 1 : 0;
  const {
    bottomSpacerHeight: transcriptBottomSpacerHeight,
    initialScrollIndex: transcriptInitialScrollIndex,
    listKey: transcriptListKey,
    maintainVisibleContentPosition: transcriptMaintainVisibleContentPosition,
    onScrollToIndexFailed: onTranscriptScrollToIndexFailed,
    onViewableItemsChanged: onTranscriptViewableItemsChanged,
    topSpacerHeight: transcriptTopSpacerHeight,
    viewabilityConfig: transcriptViewabilityConfig,
    windowEnd: transcriptWindowEnd,
    windowStart: transcriptWindowStart,
  } = useTranscriptListAutoscroll({
    activeIndex: playingTranscriptIndex,
    anchorKey: `${episodeId}:${filterTerm}`,
    autoScrollOn: autoScrollOn && activeTab === 'transcript',
    dataIndexOffset: transcriptStickyOffset,
    enabled: activeTab === 'transcript',
    listRef,
    rowCount: filteredTranscriptRows.length,
  });
  const listExtraData = `${activeTab}:${clipSort}:${clipHasMore}:${isTabLoading}:${
    playingChapterIdText ?? 'none'
  }:${playingTranscriptIndex}:${autoScrollOn}:${filterTerm}`;

  useEffect(() => {
    // The transcript list remounts at its anchored cue; scrolling it to the top would undo that.
    if (activeTab === 'transcript') {
      return;
    }
    listRef.current?.scrollToOffset({ animated: false, offset: 0 });
  }, [activeTab]);

  const clipSortOptions = useMemo<MenuSelectChipOption<EpisodeClipSort>[]>(() => {
    return EPISODE_CLIP_SORT_OPTIONS.map((option) => ({
      label: t(CLIP_SORT_LABEL_KEYS[option]),
      testID: `episode-detail-clip-sort-${option}`,
      value: option,
    }));
  }, [t]);

  const hasBoosts =
    channel !== null && episode !== null
      ? getBoostEligibilityForContent({
          channel,
          itemGuid: episode.guid ?? null,
        }).canShowBoostMessagesTab
      : previewFlags?.hasBoosts === true;
  const detailTabs = useMemo(
    () =>
      resolveEpisodeDetailTabs({
        channelFundings: channel?.channel_fundings,
        episode,
        hasBoosts,
        previewFlags,
        summary: summaryVisibility,
      }),
    [channel?.channel_fundings, episode, hasBoosts, previewFlags, summaryVisibility]
  );
  const detailTab: EpisodeDetailTab =
    boostsSelected && detailTabs.includes('boosts') ? 'boosts' : activeTab;
  const handleDetailTabPress = useCallback(
    (tab: EpisodeDetailTab) => {
      if (tab === 'boosts') {
        setBoostsSelected(true);
        return;
      }
      setBoostsSelected(false);
      handleTabPress(tab);
    },
    [handleTabPress]
  );

  const sectionChips = useMemo<SectionChipItem<EpisodeDetailTab>[]>(
    () =>
      detailTabs.map((tab) => ({
        key: tab,
        label: tab === 'boosts' ? t('value.boost') : t(EPISODE_TAB_LABEL_KEYS[tab]),
        testID: `episode-detail-tab-${tab}`,
      })),
    [detailTabs, t]
  );

  const descriptionHtml = description?.html ?? (description?.preview || null);

  const downloadableEpisode = useMemo((): DTOItem | null => {
    if (episode === null) {
      return null;
    }
    if (episode.channel !== undefined || channel === null) {
      return episode;
    }
    return { ...episode, channel };
  }, [channel, episode]);

  const episodeRow = useMemo((): HomeFeedRowData | null => {
    if (downloadableEpisode === null) {
      return null;
    }

    const row = mapItemToHomeFeedRow(downloadableEpisode);
    return {
      ...row,
      subtitle: channelTitle ?? row.subtitle,
    };
  }, [channelTitle, downloadableEpisode]);

  const handleAddToPlaylist = useCallback(
    (row: HomeFeedRowData) => {
      requestAddToPlaylist({ idText: row.id, kind: 'item', medium: 'av' });
    },
    [requestAddToPlaylist]
  );

  const handleMarkAsPlayed = useCallback(
    (row: HomeFeedRowData) => {
      runMarkAsPlayedAction(row, 'episodes');
    },
    [runMarkAsPlayedAction]
  );

  const handleEpisodeShare = useCallback((row: HomeFeedRowData) => {
    shareResolvedUrl(buildPublicShareUrl('episode', row.id));
  }, []);

  const handleOpenPodcast = useCallback(() => {
    if (channel === null) {
      return;
    }
    const podcastId = channel.id_text;
    if (podcastId.length === 0) {
      return;
    }
    navigation.navigate(
      CHANNEL_BROWSE_STACK_ROUTES.PodcastDetail,
      buildPodcastDetailParams({
        podcastId,
        previewImageUrl: primaryChannelListArtworkUrl(channel.channel_images),
        previewTitle: channel.title,
      })
    );
  }, [channel, navigation]);

  const openBoostDirectoryItem = useCallback(
    (item: DTOItem) => {
      const destination = directoryBoostItemRoute(item, channel?.medium_id);
      if (destination.kind === 'track') {
        navigation.navigate(CHANNEL_BROWSE_STACK_ROUTES.TrackDetail, destination.params);
        return;
      }
      navigation.navigate(CHANNEL_BROWSE_STACK_ROUTES.EpisodeDetail, destination.params);
    },
    [channel?.medium_id, navigation]
  );

  const listRows = useMemo((): EpisodePaneRow[] => {
    if (isTabLoading) {
      return [];
    }
    if (activeTab === 'clips') {
      return clipRows.map((clip) => ({ clip, id: clip.id_text, type: 'clip' }));
    }
    if (activeTab === 'chapters') {
      return chapterRows.map((chapter) => ({ chapter, id: chapter.id_text, type: 'chapter' }));
    }
    if (activeTab === 'soundbites') {
      return soundbiteRows.map((soundbite, index) => ({
        id: soundbite.id_text,
        index,
        soundbite,
        type: 'soundbite',
      }));
    }
    if (activeTab === 'transcript') {
      if (transcriptRows.length === 0) {
        return [];
      }
      return [
        { id: TRANSCRIPT_FOLLOW_BAR_ID, type: 'follow-bar' as const },
        ...filteredTranscriptRows
          .slice(transcriptWindowStart, transcriptWindowEnd)
          .map((row, offset) => {
            const index = transcriptWindowStart + offset;
            return {
              id: `transcript-${index}`,
              index,
              row,
              type: 'transcript' as const,
            };
          }),
      ];
    }
    return [];
  }, [
    activeTab,
    chapterRows,
    clipRows,
    filteredTranscriptRows,
    isTabLoading,
    soundbiteRows,
    transcriptRows.length,
    transcriptWindowEnd,
    transcriptWindowStart,
  ]);

  const podcastTitle = channel?.title ?? channelTitle ?? t('media.podcast.podcast');
  const canOpenPodcast = channel !== null && channel.id_text.length > 0;

  const handleEpisodePlay = useCallback(
    (row: HomeFeedRowData) => {
      runPlayAction(row, 'episodes');
    },
    [runPlayAction]
  );

  const handleEpisodeQueue = useCallback(
    (row: HomeFeedRowData, position: QueueActionPosition) => {
      runQueueAction(row, 'episodes', position);
    },
    [runQueueAction]
  );

  const handleClipPlay = useCallback(
    (row: HomeFeedRowData) => {
      runPlayAction(row, 'clips');
    },
    [runPlayAction]
  );

  const handleClipQueue = useCallback(
    (row: HomeFeedRowData, position: QueueActionPosition) => {
      runQueueAction(row, 'clips', position);
    },
    [runQueueAction]
  );

  const handleSoundbitePlay = useCallback(
    (soundbite: DTOItemSoundbite) => {
      if (episode !== null && channel !== null) {
        void playSoundbite(soundbite, episode, channel);
      }
    },
    [channel, episode, playSoundbite]
  );

  const handleClipRowPress = useCallback(
    (clipId: string) => {
      navigation.navigate(
        CHANNEL_BROWSE_STACK_ROUTES.ClipDetail,
        buildClipDetailParams({ clipId, episodeId })
      );
    },
    [navigation]
  );

  const handleRetryEpisode = useCallback(() => {
    void loadEpisode();
  }, [loadEpisode]);

  const handleRetryTab = useCallback(() => {
    void loadTab(activeTab);
  }, [activeTab, loadTab]);

  const handleClipsEndReached = useLoadMoreOnEndReached({
    canLoadMore:
      activeTab === 'clips' &&
      !offlineModeEnabled &&
      canLoadNextPage({
        hasError: tabErrorKey !== null || clipLoadMoreErrorKey !== null,
        hasMore: clipHasMore,
        isLoading: isTabLoading,
        isLoadingMore: isLoadingMoreClips,
      }),
    loadMore: handleLoadMoreClips,
  });
  const handleRetryClipsPage = useCallback(() => {
    void handleLoadMoreClips();
  }, [handleLoadMoreClips]);

  const listHeader = useMemo(
    () =>
      downloadableEpisode !== null && episodeRow !== null ? (
        <View>
          <EpisodePlayChrome
            artworkPending={!artworkLookupSettled}
            episode={downloadableEpisode}
            episodeRow={episodeRow}
            fallbackArtworkUri={knownListArtworkUri}
            onAddToPlaylistPress={handleAddToPlaylist}
            onMarkAsPlayedPress={handleMarkAsPlayed}
            onPlayPress={handleEpisodePlay}
            onPodcastPress={canOpenPodcast ? handleOpenPodcast : undefined}
            onQueuePress={handleEpisodeQueue}
            onSharePress={handleEpisodeShare}
            podcastTitle={podcastTitle}
          />
          {playbackNoticeKey !== null ? (
            <Text style={styles.notice}>{t(playbackNoticeKey)}</Text>
          ) : null}
          <View style={styles.chipRow}>
            <SectionChipRow
              items={sectionChips}
              trailing={
                activeTab === 'clips' ? (
                  <MenuSelectChip
                    heading={t('filters.screen.sort_heading')}
                    onSelect={handleClipSortSelect}
                    options={clipSortOptions}
                    testID="episode-detail-clip-sort"
                    value={clipSort}
                  />
                ) : undefined
              }
              onSelect={handleDetailTabPress}
              selectedKey={detailTab}
              testID="episode-detail-sections"
            />
          </View>
        </View>
      ) : null,
    [
      artworkLookupSettled,
      activeTab,
      canOpenPodcast,
      clipSort,
      clipSortOptions,
      downloadableEpisode,
      episodeRow,
      knownListArtworkUri,
      handleAddToPlaylist,
      handleClipSortSelect,
      handleEpisodePlay,
      handleEpisodeQueue,
      handleEpisodeShare,
      handleMarkAsPlayed,
      handleOpenPodcast,
      handleDetailTabPress,
      playbackNoticeKey,
      podcastTitle,
      sectionChips,
      styles.chipRow,
      styles.notice,
      t,
    ]
  );

  const paneFooter = useMemo(() => {
    if (detailTab === 'boosts') {
      return (
        <ReceivedBoostsSection
          channel={channel}
          directoryChannelIdText={channel?.id_text}
          fetchAllowed={channel !== null && episode !== null}
          itemGuid={episode?.guid ?? null}
          listHeader={listHeader}
          onOpenChannel={handleOpenPodcast}
          onOpenDirectoryItem={openBoostDirectoryItem}
          scopeType="item"
          testIDPrefix="episode-detail-boosts"
        />
      );
    }

    if (isTabLoading) {
      return <LoadingSection testID={`episode-detail-tab-loading-${activeTab}`} />;
    }

    if (tabErrorKey !== null) {
      return (
        <ListError
          messageKey={tabErrorKey}
          onRetry={handleRetryTab}
          testID={`episode-detail-tab-error-${activeTab}`}
        />
      );
    }

    if (offlineModeEnabled && isEpisodeTabNetworkBody(activeTab)) {
      const hasCachedBody =
        (activeTab === 'chapters' && chapterRows.length > 0) ||
        (activeTab === 'soundbites' && soundbiteRows.length > 0) ||
        (activeTab === 'clips' && clipRows.length > 0) ||
        (activeTab === 'transcript' && transcriptRows.length > 0);
      if (!hasCachedBody) {
        return (
          <ListEmpty
            messageKey={OFFLINE_UNAVAILABLE_MESSAGE_KEY}
            testID="episode-detail-offline-unavailable"
          />
        );
      }
    }

    if (activeTab === 'summary') {
      if (summaryVisibility === 'hide') {
        return null;
      }
      if (summaryVisibility === 'pending' && !descriptionHasProse) {
        return <LoadingSection testID="episode-detail-summary-loading" />;
      }
      return (
        <View testID="episode-detail-summary">
          <DescriptionText
            emptyLabel={descriptionView.settled ? t('info.summary.no_summary') : undefined}
            html={descriptionHtml}
            linkStyle={styles.showMore}
            onDescriptionClock={onDescriptionClock}
            resetKey={episodeId}
            showMoreStyle={styles.showMore}
            testID="episode-detail-description"
            textStyle={styles.description}
            toggleTestID="episode-detail-description-toggle"
            truncation={
              description?.isTruncated === true
                ? { kind: 'item', linkUrl: description.linkUrl }
                : undefined
            }
          />
        </View>
      );
    }

    if (activeTab === 'people') {
      return (
        <PeoplePane
          isLoading={episode === null}
          layout="inline"
          onOpenPerson={(personId) => {
            navigation.navigate('PersonDetail', { personId });
          }}
          people={(episode?.item_persons ?? []).map(toAboutPersonFromItem)}
          testIDPrefix="episode-detail"
        />
      );
    }

    if (activeTab === 'funding') {
      return (
        <FundingLinksSection
          fundings={resolveFundingLinks({
            channelFundings: channel?.channel_fundings,
            itemFundings: episode?.item_fundings,
          })}
          isLoading={episode === null}
          layout="inline"
          testIDPrefix="episode-detail"
        />
      );
    }

    if (activeTab === 'transcript') {
      return transcriptRows.length === 0 ? (
        <ListEmpty
          messageKey="info.transcript.no_transcript"
          testID="episode-detail-tab-empty-transcript"
        />
      ) : null;
    }

    if (activeTab === 'chapters' && chapterRows.length === 0) {
      return (
        <ListEmpty
          messageKey="info.chapter.no_chapters"
          testID="episode-detail-tab-empty-chapters"
        />
      );
    }

    if (activeTab === 'soundbites' && soundbiteRows.length === 0) {
      return (
        <ListEmpty
          messageKey="info.soundbite.no_official_clips_found"
          testID="episode-detail-tab-empty-soundbites"
        />
      );
    }

    if (activeTab === 'clips' && clipRows.length === 0) {
      return (
        <ListEmpty
          messageKey="features.clip.no_clips_found"
          testID="episode-detail-tab-empty-clips"
        />
      );
    }

    if (activeTab === 'clips' && isLoadingMoreClips) {
      return <ListLoading testID="episode-detail-clip-loading-more" />;
    }

    if (activeTab === 'clips' && clipLoadMoreErrorKey !== null) {
      return (
        <ListError
          messageKey={clipLoadMoreErrorKey}
          onRetry={handleRetryClipsPage}
          testID="episode-detail-clip-load-more-error"
        />
      );
    }

    return null;
  }, [
    activeTab,
    channel,
    chapterRows.length,
    clipLoadMoreErrorKey,
    clipRows.length,
    description,
    descriptionHasProse,
    descriptionHtml,
    detailTab,
    episode,
    episodeId,
    handleOpenPodcast,
    handleRetryClipsPage,
    handleRetryTab,
    isLoadingMoreClips,
    isTabLoading,
    listHeader,
    offlineModeEnabled,
    onDescriptionClock,
    openBoostDirectoryItem,
    soundbiteRows.length,
    styles.description,
    styles.showMore,
    summaryVisibility,
    t,
    tabErrorKey,
    transcriptRows.length,
  ]);

  const renderItem = useCallback(
    ({ item: row }: { item: EpisodePaneRow }) => {
      if (row.type === 'follow-bar') {
        return (
          <TranscriptFollowBar
            autoScrollOn={autoScrollOn}
            filterTestID="episode-detail-transcript-search"
            onChangeFilterTerm={setFilterTerm}
            onToggleAutoScroll={toggleAutoScroll}
            term={filterTerm}
            toggleTestID="episode-detail-transcript-autoscroll"
          />
        );
      }

      if (row.type === 'chapter') {
        return (
          <ItemChapterRow
            chapter={row.chapter}
            fallbackImageUrl={chapterFallbackImageUrl}
            isPlaying={row.chapter.id_text === playingChapterIdText}
            showImages={chapterListShowsImages}
            testID="episode-detail-chapter-row"
          />
        );
      }

      if (row.type === 'soundbite') {
        return (
          <EpisodeSoundbiteRow
            onPlay={handleSoundbitePlay}
            onQueue={handleClipQueue}
            soundbite={row.soundbite}
            soundbiteIndex={row.index}
          />
        );
      }

      if (row.type === 'transcript') {
        return (
          <TranscriptListRow
            body={row.row.body}
            highlighted={row.index === playingTranscriptIndex}
            speaker={row.row.speaker}
            startTimeFormatted={row.row.startTimeFormatted}
            testID={
              row.index === 0
                ? 'episode-detail-tab-transcript-content'
                : `episode-detail-transcript-row-${row.index}`
            }
          />
        );
      }

      return (
        <EpisodeClipRow
          clip={row.clip}
          onPlay={handleClipPlay}
          onPress={handleClipRowPress}
          onQueue={handleClipQueue}
        />
      );
    },
    [
      autoScrollOn,
      chapterFallbackImageUrl,
      chapterListShowsImages,
      filterTerm,
      handleClipPlay,
      handleClipQueue,
      handleClipRowPress,
      handleSoundbitePlay,
      playingChapterIdText,
      playingTranscriptIndex,
      setFilterTerm,
      toggleAutoScroll,
    ]
  );

  return (
    <>
      <KeyboardAwareView style={styles.container} testID="episode-detail-screen">
        {isLoading ? <LoadingSection testID="episode-detail-loading" /> : null}
        {!isLoading && offlineModeEnabled && episode === null ? (
          <ListEmpty
            messageKey={OFFLINE_UNAVAILABLE_MESSAGE_KEY}
            testID="episode-detail-offline-unavailable"
          />
        ) : null}
        {!isLoading && errorKey !== null ? (
          <ListError
            messageKey={errorKey}
            onRetry={handleRetryEpisode}
            testID="episode-detail-error"
          />
        ) : null}
        {!isLoading && errorKey === null && episode !== null && !isPrefsHydrated ? (
          <LoadingSection testID="episode-detail-tab-prefs-loading" />
        ) : null}
        {!isLoading && errorKey === null && episode !== null && isPrefsHydrated ? (
          detailTab === 'boosts' ? (
            <View style={styles.list}>{paneFooter}</View>
          ) : (
            <FillList
              ListEmptyComponent={null}
              ListFooterComponent={
                activeTab === 'transcript' && transcriptBottomSpacerHeight > 0 ? (
                  <>
                    <View style={{ height: transcriptBottomSpacerHeight }} />
                    {paneFooter}
                  </>
                ) : (
                  paneFooter
                )
              }
              ListHeaderComponent={
                activeTab === 'transcript' && transcriptRows.length > 0 ? (
                  <View>
                    {listHeader}
                    <View style={{ height: transcriptTopSpacerHeight }} />
                  </View>
                ) : (
                  listHeader
                )
              }
              contentContainerStyle={styles.listContent}
              data={listRows}
              extraData={listExtraData}
              initialScrollIndex={
                activeTab === 'transcript' ? transcriptInitialScrollIndex : undefined
              }
              key={activeTab === 'transcript' ? transcriptListKey : 'episode-detail-list'}
              keyExtractor={episodePaneRowKeyExtractor}
              maintainVisibleContentPosition={
                activeTab === 'transcript' ? transcriptMaintainVisibleContentPosition : undefined
              }
              onEndReached={activeTab === 'clips' ? handleClipsEndReached : undefined}
              onEndReachedThreshold={LIST_END_REACHED_THRESHOLD}
              onScrollToIndexFailed={
                activeTab === 'transcript' ? onTranscriptScrollToIndexFailed : undefined
              }
              onViewableItemsChanged={onTranscriptViewableItemsChanged}
              ref={listRef}
              renderItem={renderItem}
              stickyHeaderIndices={
                transcriptStickyOffset > 0 ? [TRANSCRIPT_FOLLOW_BAR_STICKY_INDEX] : undefined
              }
              style={styles.list}
              testID={
                activeTab === 'clips'
                  ? 'episode-detail-clip-list'
                  : activeTab === 'chapters'
                    ? 'episode-detail-chapter-list'
                    : activeTab === 'soundbites'
                      ? 'episode-detail-soundbite-list'
                      : activeTab === 'transcript'
                        ? 'episode-detail-transcript-list'
                        : 'episode-detail-list'
              }
              viewabilityConfig={transcriptViewabilityConfig}
            />
          )
        ) : null}
        {addToPlaylistSheet}
      </KeyboardAwareView>
      {boostSheet}
    </>
  );
}
