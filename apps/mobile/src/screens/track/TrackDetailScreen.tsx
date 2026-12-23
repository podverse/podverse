import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FlatList } from 'react-native';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';

import type { DTOChannel, DTOItem, DTOVerifiedPublisher, TranscriptRow } from '@podverse/helpers';
import {
  itemHeaderLightboxArtworkCandidates,
  joinVerifiedPublisherTitles,
  primaryChannelListArtworkUrl,
  resolveFundingLinks,
} from '@podverse/helpers';
import { getBoostEligibilityForContent } from '@podverse/v4v-metaboost';

import { requestWithoutMobileAuth } from '../../auth';
import { BoostHeaderAction } from '../../components/boost/BoostHeaderAction';
import {
  directoryBoostItemRoute,
  ReceivedBoostsSection,
} from '../../components/boost/ReceivedBoostsSection';
import { useBoostSheet } from '../../components/boost/useBoostSheet';
import { ChannelHeader } from '../../components/channel';
import {
  ArtistChooserSheet,
  DescriptionText,
  FundingLinksSection,
  itemDetailDateLabel,
  PeoplePane,
  toAboutPersonFromItem,
  TrackDetailHeader,
  TRANSCRIPT_FOLLOW_BAR_STICKY_INDEX,
  TranscriptFollowBar,
  TranscriptListRow,
} from '../../components/content';
import type { SectionChipItem } from '../../components/form';
import { SectionChipRow } from '../../components/form';
import { buildMediaRowMoreActions } from '../../components/player/MediaRowActions';
import { FillList } from '../../components/primitives';
import { HeaderBarAction } from '../../components/screen/HeaderBarAction';
import { HeaderBarActions } from '../../components/screen/HeaderBarActions';
import { KeyboardAwareView } from '../../components/screen/KeyboardAwareView';
import { ListEmpty } from '../../components/state/ListEmpty';
import { ListError } from '../../components/state/ListError';
import { LoadingSection } from '../../components/state/LoadingSection';
import { channelItemsRepository } from '../../data/repositories/channelItemsRepository';
import { getItemPrimaryImageUrl } from '../../data/repositories/channelItemWindow';
import { downloadsRepository } from '../../data/repositories/downloadsRepository';
import { playbackContentRepository } from '../../data/repositories/playbackContentRepository';
import { sectionChromeFlagsRepository } from '../../data/repositories/sectionChromeFlagsRepository';
import { downloadActionLabelKey, runDownloadAction } from '../../downloads/downloadAction';
import { useDownloadAction } from '../../downloads/useDownloads';
import { useActionError } from '../../feedback/ActionErrorProvider';
import { useItemBoostHeader } from '../../hooks/useItemBoostHeader';
import { useItemDescriptionView } from '../../hooks/useItemDescription';
import { useTranscriptFollowControls } from '../../hooks/useTranscriptFollowControls';
import { useTranscriptListAutoscroll } from '../../hooks/useTranscriptListAutoscroll';
import { bindTranslate } from '../../i18n/bindTranslate';
import { insertBoostsChip } from '../../lib/boost/insertBoostsChip';
import { shouldReplaceCachedValue } from '../../lib/cachedValue';
import { cacheItemDescriptionFromDetail } from '../../lib/content/itemDescriptionAccess';
import { itemDetailArtwork } from '../../lib/content/itemDetailArtworkUri';
import {
  descriptionViewHasProse,
  summaryChipVisibility,
} from '../../lib/content/summaryChipVisibility';
import {
  formatFinishedTimeRemainingLabel,
  formatPlaybackDurationLabel,
} from '../../lib/formatPlaybackDurationLabel';
import { replaceScreenIfMerged } from '../../lib/mergeRedirectNavigation';
import { OFFLINE_UNAVAILABLE_MESSAGE_KEY } from '../../lib/offlineModeViews';
import { directoryLineArtist } from '../../lib/playback/lineArtist';
import { resolveVerifiedArtists } from '../../lib/playback/verifiedArtists';
import { getCachedItemSectionFlags } from '../../lib/sectionChromeFlags';
import { SHARE_HEADER_ICON } from '../../lib/share/shareHeaderIcon';
import { buildPublicShareUrl, shareResolvedUrl } from '../../lib/share/shareNowPlaying';
import type { ChannelBrowseStackParamList } from '../../navigation';
import {
  buildAlbumDetailParams,
  buildArtistDetailParams,
  CHANNEL_BROWSE_STACK_ROUTES,
} from '../../navigation';
import { useItemDescriptionClock } from '../../playback/useItemDescriptionClock';
import { usePlayingTranscriptIndex } from '../../playback/usePlayingTranscriptIndex';
import type { TrackTab } from '../../prefs/detailListPrefs';
import { DEFAULT_TRACK_TAB } from '../../prefs/detailListPrefs';
import { useOfflineMode } from '../../prefs/offlineMode';
import {
  itemDetailArtworkEdge,
  listHeaderStackGap,
  screenBodyInsets,
} from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useResponsive } from '../../theme/useResponsive';
import { useTheme } from '../../theme/useTheme';
import type { EpisodePlaybackProgress } from '../episode/episodePlaybackProgress';
import { episodeProgressTimeKind, parsePlaybackSeconds } from '../episode/episodePlaybackProgress';
import { loadEpisodeTranscriptPane } from '../episode/episodeSectionPaneLoaders';
import { useEpisodeStoredProgress } from '../episode/useEpisodePlaybackProgress';
import type { HomeFeedRowData } from '../home/homeFeedData';
import { mapItemToHomeFeedRow } from '../home/homeFeedData';
import { useHomeRowPlayback } from '../home/useHomeRowPlayback';
import { useAddToPlaylist } from '../library/useAddToPlaylist';
import { TRACK_TAB_LABEL_KEYS } from './trackTabs';

type TrackDetailScreenProps = NativeStackScreenProps<ChannelBrowseStackParamList, 'TrackDetail'>;

type TrackTabRow =
  | { id: string; type: 'follow-bar' }
  | { id: string; type: 'placeholder' }
  | { id: string; index: number; row: TranscriptRow; type: 'transcript' };
const EMPTY_TRACK_TAB_ROWS: TrackTabRow[] = [];
const TRANSCRIPT_FOLLOW_BAR_ID = 'transcript-follow-bar';
const trackTabRowKeyExtractor = (row: TrackTabRow): string => row.id;

const formatProgressTimeLabel = (
  progress: EpisodePlaybackProgress,
  translate: (key: string, options?: { count?: number; timeRemaining?: string }) => string,
  fallbackDuration: string | null
): string | null => {
  const kind = episodeProgressTimeKind(progress);
  const formatSeconds = (seconds: number): string | null =>
    formatPlaybackDurationLabel(seconds, translate);

  if (kind === 'remaining') {
    const remaining = Math.max(0, progress.durationSeconds - progress.positionSeconds);
    if (remaining === 0) {
      return formatFinishedTimeRemainingLabel(translate);
    }
    const timeRemaining = formatSeconds(remaining);
    if (timeRemaining === null) {
      return null;
    }
    return translate('info.time.left', { timeRemaining });
  }

  if (kind === 'duration') {
    return formatSeconds(progress.durationSeconds);
  }

  if (fallbackDuration !== null && fallbackDuration.length > 0) {
    return formatSeconds(parsePlaybackSeconds(fallbackDuration));
  }

  return null;
};

function TrackPlayChrome({
  item,
  itemRow,
  channel,
  onAlbumPress,
  onPlayPress,
  onQueuePress,
  onAddToPlaylistPress,
  onMarkAsPlayedPress,
  onSharePress,
  artworkPending,
}: {
  item: DTOItem;
  itemRow: HomeFeedRowData;
  channel: DTOChannel | null;
  onAlbumPress?: () => void;
  onPlayPress: () => void;
  onQueuePress: (position: 'next' | 'last') => void;
  onAddToPlaylistPress: () => void;
  onMarkAsPlayedPress: () => void;
  onSharePress: () => void;
  artworkPending: boolean;
}) {
  const { t, i18n } = useTranslation();
  const { isTablet, width } = useResponsive();
  const { stored } = useEpisodeStoredProgress(item);

  const {
    errorReason,
    isDownloadable,
    remove: removeDownload,
    start: startDownload,
    status: downloadStatus,
  } = useDownloadAction(item, false);
  const { openDownloadError } = useActionError();

  const artworkEdge = itemDetailArtworkEdge(width, isTablet);
  const listArtworkUri = getItemPrimaryImageUrl(item);
  const artwork = itemDetailArtwork(
    item.item_images,
    item.channel?.channel_images ?? channel?.channel_images,
    artworkEdge,
    listArtworkUri
  );
  const artworkUris = artwork.urls;
  const viewerUri =
    itemHeaderLightboxArtworkCandidates(item.item_images)[0] ?? artworkUris[0] ?? null;
  const trackTitle = item.title ?? item.id_text;
  const dateLabel = useMemo(
    () => itemDetailDateLabel(item.pub_date, i18n.language),
    [i18n.language, item.pub_date]
  );

  const durationLabel = formatProgressTimeLabel(stored, bindTranslate(t), itemRow.duration ?? null);

  const moreActions = useMemo(
    () =>
      buildMediaRowMoreActions(
        t,
        {
          onAddToPlaylist: onAddToPlaylistPress,
          onDownload: isDownloadable
            ? () => {
                if (downloadStatus === 'failed') {
                  openDownloadError(errorReason, startDownload);
                  return;
                }
                runDownloadAction({
                  remove: removeDownload,
                  start: startDownload,
                  status: downloadStatus,
                });
              }
            : undefined,
          onMarkAsPlayed: onMarkAsPlayedPress,
          onQueueLast: () => {
            onQueuePress('last');
          },
          onQueueNext: () => {
            onQueuePress('next');
          },
          onShare: onSharePress,
        },
        {
          downloadLabelKey: isDownloadable ? downloadActionLabelKey(downloadStatus) : undefined,
          downloadTone: downloadStatus === 'complete' ? 'danger' : undefined,
          idSuffix: `-${item.id_text}`,
        }
      ),
    [
      downloadStatus,
      errorReason,
      item,
      item.id_text,
      isDownloadable,
      onAddToPlaylistPress,
      onMarkAsPlayedPress,
      onQueuePress,
      onSharePress,
      openDownloadError,
      removeDownload,
      startDownload,
      t,
    ]
  );

  return (
    <TrackDetailHeader
      albumTitle={channel !== null ? (channel.title ?? channel.id_text) : (itemRow.subtitle ?? '')}
      artworkPending={artworkPending}
      artworkSharpenCount={artwork.sharpenCount}
      artworkUri={artworkUris[0] ?? null}
      artworkUris={artworkUris}
      dateLabel={dateLabel}
      downloadItem={item}
      durationLabel={durationLabel}
      mediaIdText={item.id_text}
      moreActions={moreActions}
      onAlbumPress={channel !== null ? onAlbumPress : undefined}
      onPlayPress={onPlayPress}
      testIDPrefix="track-detail"
      title={trackTitle}
      viewerUri={viewerUri}
    />
  );
}

export function TrackDetailScreen({ navigation, route }: TrackDetailScreenProps) {
  const { t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const { enabled: offlineModeEnabled } = useOfflineMode();
  const { addToPlaylistSheet, requestAddToPlaylist } = useAddToPlaylist();
  const { boostSheet, openBoost } = useBoostSheet();
  const { previewCanShowBoostAction, previewImageUrl, previewTitle, trackId } = route.params;
  const cachedItemChrome = getCachedItemSectionFlags(trackId);
  const listRef = useRef<FlatList<TrackTabRow>>(null);
  const [track, setTrack] = useState<DTOItem | null>(null);
  const [channel, setChannel] = useState<DTOChannel | null>(null);
  const [channelTitle, setChannelTitle] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [artworkLookupSettled, setArtworkLookupSettled] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const trackRef = useRef<DTOItem | null>(track);
  const [loadedTrackId, setLoadedTrackId] = useState(trackId);
  if (loadedTrackId !== trackId) {
    trackRef.current = null;
    setLoadedTrackId(trackId);
    setTrack(null);
    setChannel(null);
    setChannelTitle(null);
    setErrorKey(null);
    setIsLoading(true);
    setArtworkLookupSettled(false);
  } else {
    trackRef.current = track;
  }
  const [previewHasFunding, setPreviewHasFunding] = useState<boolean>(
    cachedItemChrome?.hasFunding === true
  );
  const [previewHasPeople, setPreviewHasPeople] = useState<boolean>(
    cachedItemChrome?.hasPeople === true
  );
  const [previewHasBoosts, setPreviewHasBoosts] = useState<boolean>(
    cachedItemChrome?.hasBoosts === true
  );
  const [previewHasSummary, setPreviewHasSummary] = useState<boolean | undefined>(
    cachedItemChrome?.hasSummary
  );
  const [activeTab, setActiveTab] = useState<TrackTab>(DEFAULT_TRACK_TAB);
  const [transcriptRows, setTranscriptRows] = useState<TranscriptRow[]>([]);
  const [isTranscriptLoading, setIsTranscriptLoading] = useState(false);
  const [transcriptErrorKey, setTranscriptErrorKey] = useState<string | null>(null);
  const { playbackNoticeKey, runMarkAsPlayedAction, runPlayAction, runQueueAction } =
    useHomeRowPlayback();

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
        content: {
          paddingBottom: tokens.spacing['2xl'],
          paddingHorizontal: screenBodyInsets(tokens.spacing).paddingHorizontal,
          paddingTop: screenBodyInsets(tokens.spacing).paddingTop,
        },
        description: {
          ...typography.prose,
          color: themeStyles.textPrimary.color,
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

  const applyTrack = useCallback(
    (item: DTOItem, nextChannel: DTOChannel | null, nextTitle: string | null) => {
      setTrack((current) => (shouldReplaceCachedValue(current, item) ? item : current));
      if (nextChannel !== null) {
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
    []
  );

  const loadTrack = useCallback(async () => {
    const keepVisible = trackRef.current !== null;
    if (!keepVisible) {
      setIsLoading(true);
      setArtworkLookupSettled(false);
    }
    setErrorKey(null);
    const stored = await channelItemsRepository.getByIdText(trackId);

    if (stored !== null) {
      applyTrack(stored, stored.channel ?? null, stored.channel?.title ?? null);
      if (stored.channel === undefined || stored.channel === null) {
        const localChannel = await playbackContentRepository.getLocalChannelForItem(trackId);
        if (localChannel !== null) {
          applyTrack(stored, localChannel, localChannel.title);
        }
      }
      setIsLoading(false);
    }

    if (offlineModeEnabled) {
      if (stored === null) {
        const download = await downloadsRepository.getByItemIdText(trackId);
        setTrack(null);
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
        api.reqItemGetByIdOrIdText(trackId)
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
      applyTrack(fresh, nextChannel, nextChannel?.title ?? null);
    } catch (error) {
      const replaced = await replaceScreenIfMerged({
        currentIdText: trackId,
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
      if (!keepVisible && stored === null) {
        setErrorKey('errors.generic');
        setTrack(null);
        setChannel(null);
        setChannelTitle(null);
      }
    } finally {
      setIsLoading(false);
      setArtworkLookupSettled(true);
    }
  }, [applyTrack, navigation, offlineModeEnabled, trackId]);

  useEffect(() => {
    void loadTrack();
  }, [loadTrack]);

  useEffect(() => {
    setActiveTab(DEFAULT_TRACK_TAB);
    const nextChrome = getCachedItemSectionFlags(trackId);
    setPreviewHasBoosts(nextChrome?.hasBoosts === true);
    setPreviewHasSummary(nextChrome?.hasSummary);
    setTranscriptRows([]);
    setTranscriptErrorKey(null);
    setIsTranscriptLoading(false);
  }, [trackId]);

  useEffect(() => {
    if (track === null) {
      return;
    }
    const nextHasFunding = (track.item_fundings?.length ?? 0) > 0;
    const nextHasPeople = (track.item_persons?.length ?? 0) > 0;
    setPreviewHasFunding(nextHasFunding);
    setPreviewHasPeople(nextHasPeople);
    if (channel === null) {
      void sectionChromeFlagsRepository.mergeItem(trackId, {
        hasFunding: nextHasFunding,
        hasPeople: nextHasPeople,
      });
      return;
    }
    const nextHasBoosts = getBoostEligibilityForContent({
      channel,
      itemGuid: track.guid ?? null,
    }).canShowBoostMessagesTab;
    setPreviewHasBoosts(nextHasBoosts);
    void sectionChromeFlagsRepository.mergeItem(trackId, {
      hasBoosts: nextHasBoosts,
      hasFunding: nextHasFunding,
      hasPeople: nextHasPeople,
    });
  }, [channel, track, trackId]);

  const hasTranscript = (track?.item_transcripts?.length ?? 0) > 0;
  const hasFunding =
    (track !== null ? (track.item_fundings?.length ?? 0) > 0 : previewHasFunding) ||
    (channel?.channel_fundings?.length ?? 0) > 0;
  const hasPeople = track !== null ? (track.item_persons?.length ?? 0) > 0 : previewHasPeople;
  const hasBoosts =
    channel !== null && track !== null
      ? getBoostEligibilityForContent({
          channel,
          itemGuid: track.guid ?? null,
        }).canShowBoostMessagesTab
      : previewHasBoosts;
  const descriptionView = useItemDescriptionView(track);
  const description = descriptionView.resolved;
  const descriptionHasProse = descriptionViewHasProse(track?.item_description ?? null, description);
  const summaryVisibility = summaryChipVisibility({
    itemLoaded: track !== null,
    learned: previewHasSummary,
    prose: descriptionHasProse,
    settled: descriptionView.settled,
  });
  const supportedTabs = useMemo<TrackTab[]>(() => {
    const tabs: TrackTab[] = [];
    if (summaryVisibility !== 'hide') {
      tabs.push('summary');
    }
    if (hasTranscript || transcriptRows.length > 0) {
      tabs.push('transcript');
    }
    if (hasFunding) {
      tabs.push('funding');
    }
    if (hasPeople) {
      tabs.push('people');
    }
    return insertBoostsChip(tabs, hasBoosts, 'funding');
  }, [hasBoosts, hasFunding, hasPeople, hasTranscript, summaryVisibility, transcriptRows.length]);

  useEffect(() => {
    if (track === null || !descriptionView.settled) {
      return;
    }
    const hasSummary = descriptionViewHasProse(track.item_description ?? null, description);
    setPreviewHasSummary(hasSummary);
    void sectionChromeFlagsRepository.mergeItem(trackId, { hasSummary });
  }, [description, descriptionView.settled, track, trackId]);

  useEffect(() => {
    if (supportedTabs.length === 0 || supportedTabs.includes(activeTab)) {
      return;
    }
    const next = supportedTabs[0];
    if (next !== undefined) {
      setActiveTab(next);
    }
  }, [activeTab, supportedTabs]);

  const loadTranscript = useCallback(async (): Promise<void> => {
    if (offlineModeEnabled || trackId.length === 0) {
      return;
    }
    setIsTranscriptLoading(true);
    setTranscriptErrorKey(null);
    try {
      const rows = await loadEpisodeTranscriptPane(async () =>
        requestWithoutMobileAuth(async (api) => api.reqItemTranscriptGet(trackId))
      );
      setTranscriptRows(rows);
    } catch {
      setTranscriptErrorKey('errors.generic');
    } finally {
      setIsTranscriptLoading(false);
    }
  }, [offlineModeEnabled, trackId]);

  useEffect(() => {
    if (activeTab !== 'transcript' || transcriptRows.length > 0) {
      return;
    }
    void loadTranscript();
  }, [activeTab, loadTranscript, transcriptRows.length]);

  useEffect(() => {
    // The transcript list remounts at its anchored cue; scrolling it to the top would undo that.
    if (activeTab === 'transcript') {
      return;
    }
    listRef.current?.scrollToOffset({ animated: false, offset: 0 });
  }, [activeTab]);

  const sectionChips = useMemo<SectionChipItem<TrackTab>[]>(
    () =>
      supportedTabs.map((tab) => ({
        key: tab,
        label: t(TRACK_TAB_LABEL_KEYS[tab]),
        testID: `track-detail-tab-${tab}`,
      })),
    [supportedTabs, t]
  );

  const handleTabPress = useCallback((tab: TrackTab) => {
    setActiveTab(tab);
  }, []);

  const descriptionHtml = description?.html ?? (description?.preview || null);
  const onDescriptionClock = useItemDescriptionClock(track, channel);

  const playableTrack = useMemo((): DTOItem | null => {
    if (track === null) {
      return null;
    }
    if (track.channel !== undefined || channel === null) {
      return track;
    }
    return { ...track, channel };
  }, [channel, track]);

  const trackRow = useMemo((): HomeFeedRowData | null => {
    if (playableTrack === null) {
      return null;
    }
    const row = mapItemToHomeFeedRow(playableTrack);
    return {
      ...row,
      subtitle: channelTitle ?? row.subtitle,
    };
  }, [channelTitle, playableTrack]);

  const handleShare = useCallback(() => {
    shareResolvedUrl(buildPublicShareUrl('track', trackId));
  }, [trackId]);

  const { canShowBoost, onBoostPress } = useItemBoostHeader(
    channel,
    track,
    trackId,
    openBoost,
    previewCanShowBoostAction
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <HeaderBarActions>
          {canShowBoost ? (
            <BoostHeaderAction onPress={onBoostPress} testID="track-detail-boost" />
          ) : null}
          <HeaderBarAction
            accessibilityLabel={t('features.share')}
            icon={SHARE_HEADER_ICON}
            onPress={handleShare}
            testID="track-detail-share"
          />
        </HeaderBarActions>
      ),
    });
  }, [canShowBoost, handleShare, navigation, onBoostPress, t]);

  const handleAddToPlaylist = useCallback(() => {
    if (trackRow === null) {
      return;
    }
    requestAddToPlaylist({ idText: trackRow.id, kind: 'item', medium: 'music' });
  }, [requestAddToPlaylist, trackRow]);

  const handleMarkAsPlayed = useCallback(() => {
    if (trackRow === null) {
      return;
    }
    runMarkAsPlayedAction(trackRow, 'tracks');
  }, [runMarkAsPlayedAction, trackRow]);

  const handlePlay = useCallback(() => {
    if (trackRow === null) {
      return;
    }
    runPlayAction(trackRow, 'tracks');
  }, [runPlayAction, trackRow]);

  const handleQueue = useCallback(
    (position: 'next' | 'last') => {
      if (trackRow === null) {
        return;
      }
      runQueueAction(trackRow, 'tracks', position);
    },
    [runQueueAction, trackRow]
  );

  const openAlbum = useCallback(() => {
    if (channel === null) {
      return;
    }
    navigation.navigate(
      CHANNEL_BROWSE_STACK_ROUTES.AlbumDetail,
      buildAlbumDetailParams({
        albumId: channel.id_text,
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

  const trackArtists = useMemo(
    () => resolveVerifiedArtists({ channel, item: track }),
    [channel, track]
  );
  const trackLineArtists = useMemo(() => trackArtists.map(directoryLineArtist), [trackArtists]);
  const artistByline = joinVerifiedPublisherTitles(trackArtists);
  const [isArtistChooserOpen, setIsArtistChooserOpen] = useState(false);

  const openArtist = useCallback(
    (artist: DTOVerifiedPublisher) => {
      navigation.navigate(
        CHANNEL_BROWSE_STACK_ROUTES.ArtistDetail,
        buildArtistDetailParams({ artistId: artist.id_text, previewTitle: artist.title })
      );
    },
    [navigation]
  );

  const onArtistBylinePress = useCallback(() => {
    const [only] = trackArtists;
    if (trackArtists.length === 1 && only !== undefined) {
      openArtist(only);
      return;
    }
    if (trackArtists.length > 1) {
      setIsArtistChooserOpen(true);
    }
  }, [openArtist, trackArtists]);

  const handleRetryTrack = useCallback(() => {
    void loadTrack();
  }, [loadTrack]);

  const handleRetryTranscript = useCallback(() => {
    setTranscriptRows([]);
    void loadTranscript();
  }, [loadTranscript]);

  const {
    autoScrollOn,
    filteredRows: filteredTranscriptRows,
    filterTerm,
    setFilterTerm,
    toggleAutoScroll,
  } = useTranscriptFollowControls({
    itemMediaId: track?.id_text ?? trackId,
    rows: transcriptRows,
  });
  const playingTranscriptIndex = usePlayingTranscriptIndex({
    itemMediaId: track?.id_text ?? trackId,
    rows: filteredTranscriptRows,
  });
  const transcriptStickyOffset =
    activeTab === 'transcript' &&
    transcriptRows.length > 0 &&
    !isTranscriptLoading &&
    transcriptErrorKey === null
      ? 1
      : 0;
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
    anchorKey: `${track?.id_text ?? trackId}:${filterTerm}`,
    autoScrollOn: autoScrollOn && activeTab === 'transcript',
    dataIndexOffset: transcriptStickyOffset,
    enabled: activeTab === 'transcript',
    listRef,
    rowCount: filteredTranscriptRows.length,
  });
  const listExtraData = `${activeTab}:${playingTranscriptIndex}:${autoScrollOn}:${filterTerm}`;

  const listRows = useMemo((): TrackTabRow[] => {
    if (activeTab !== 'transcript' || isTranscriptLoading || transcriptErrorKey !== null) {
      return EMPTY_TRACK_TAB_ROWS;
    }
    if (transcriptRows.length === 0) {
      return EMPTY_TRACK_TAB_ROWS;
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
  }, [
    activeTab,
    filteredTranscriptRows,
    isTranscriptLoading,
    transcriptErrorKey,
    transcriptRows.length,
    transcriptWindowEnd,
    transcriptWindowStart,
  ]);

  const renderTrackTabItem = useCallback(
    ({ item }: { item: TrackTabRow }) => {
      if (item.type === 'follow-bar') {
        return (
          <TranscriptFollowBar
            autoScrollOn={autoScrollOn}
            filterTestID="track-detail-transcript-search"
            onChangeFilterTerm={setFilterTerm}
            onToggleAutoScroll={toggleAutoScroll}
            term={filterTerm}
            toggleTestID="track-detail-transcript-autoscroll"
          />
        );
      }
      if (item.type !== 'transcript') {
        return null;
      }
      return (
        <TranscriptListRow
          body={item.row.body}
          highlighted={item.index === playingTranscriptIndex}
          speaker={item.row.speaker}
          startTimeFormatted={item.row.startTimeFormatted}
          testID={
            item.index === 0
              ? 'track-detail-transcript-content'
              : `track-detail-transcript-row-${item.index}`
          }
        />
      );
    },
    [autoScrollOn, filterTerm, playingTranscriptIndex, setFilterTerm, toggleAutoScroll]
  );

  const channelListArtworkUri = primaryChannelListArtworkUrl(channel?.channel_images);
  const previewArtworkUri =
    previewImageUrl !== undefined && previewImageUrl !== null && previewImageUrl.length > 0
      ? previewImageUrl
      : null;
  const headerArtworkUris = [previewArtworkUri, channelListArtworkUri];
  const headerArtworkPending =
    !artworkLookupSettled && previewArtworkUri === null && channelListArtworkUri === null;

  const listHeader = useMemo(
    () =>
      track !== null && trackRow !== null ? (
        <View>
          <ChannelHeader
            artworkPending={headerArtworkPending}
            artworkUri={channelListArtworkUri ?? previewArtworkUri}
            artworkUris={headerArtworkUris}
            onTitlePress={channel !== null ? openAlbum : undefined}
            subtitle={
              artistByline.length > 0 ? artistByline : (channel?.channel_about?.author ?? null)
            }
            subtitleLink={
              artistByline.length > 0
                ? {
                    accessibilityLabel: t('media_player.open_named_screen', {
                      name: artistByline,
                      screen: t(
                        trackArtists.length > 1 ? 'media.music.artists' : 'media.music.artist'
                      ),
                    }),
                    onPress: onArtistBylinePress,
                    testID: 'track-detail-artist-link',
                  }
                : undefined
            }
            testID="track-detail-album-header"
            title={channel?.title ?? channelTitle ?? previewTitle ?? t('media.music.album')}
          />
          <TrackPlayChrome
            artworkPending={!artworkLookupSettled}
            channel={channel}
            item={track}
            itemRow={trackRow}
            onAddToPlaylistPress={handleAddToPlaylist}
            onAlbumPress={channel !== null ? openAlbum : undefined}
            onMarkAsPlayedPress={handleMarkAsPlayed}
            onPlayPress={handlePlay}
            onQueuePress={handleQueue}
            onSharePress={handleShare}
          />
          {playbackNoticeKey !== null ? (
            <Text style={styles.notice}>{t(playbackNoticeKey)}</Text>
          ) : null}
          {sectionChips.length > 0 ? (
            <View style={styles.chipRow}>
              <SectionChipRow
                items={sectionChips}
                onSelect={handleTabPress}
                selectedKey={activeTab}
                testID="track-detail-sections"
              />
            </View>
          ) : null}
        </View>
      ) : null,
    [
      activeTab,
      artistByline,
      channel,
      channelTitle,
      handleAddToPlaylist,
      handleMarkAsPlayed,
      handlePlay,
      handleQueue,
      handleShare,
      handleTabPress,
      artworkLookupSettled,
      channelListArtworkUri,
      previewArtworkUri,
      onArtistBylinePress,
      openAlbum,
      playbackNoticeKey,
      previewTitle,
      sectionChips,
      styles.chipRow,
      styles.notice,
      t,
      track,
      trackArtists,
      trackRow,
    ]
  );

  const paneFooter = useMemo(() => {
    if (sectionChips.length === 0) {
      return null;
    }
    if (activeTab === 'boosts') {
      return (
        <ReceivedBoostsSection
          channel={channel}
          directoryChannelIdText={channel?.id_text}
          fetchAllowed={channel !== null && track !== null}
          itemGuid={track?.guid ?? null}
          listHeader={listHeader}
          onOpenChannel={openAlbum}
          onOpenDirectoryItem={openBoostDirectoryItem}
          scopeType="track"
          testIDPrefix="track-detail-boosts"
        />
      );
    }

    if (activeTab === 'summary') {
      if (summaryVisibility === 'hide') {
        return null;
      }
      if (summaryVisibility === 'pending' && !descriptionHasProse) {
        return <LoadingSection testID="track-detail-summary-loading" />;
      }
      return (
        <View testID="track-detail-summary">
          <DescriptionText
            emptyLabel={descriptionView.settled ? t('info.summary.no_summary') : undefined}
            html={descriptionHtml}
            linkStyle={styles.showMore}
            onDescriptionClock={onDescriptionClock}
            resetKey={trackId}
            showMoreStyle={styles.showMore}
            testID="track-detail-description"
            textStyle={styles.description}
            toggleTestID="track-detail-description-toggle"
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
          isLoading={track === null}
          layout="inline"
          onOpenPerson={(personId) => {
            navigation.navigate('PersonDetail', { personId });
          }}
          people={(track?.item_persons ?? []).map(toAboutPersonFromItem)}
          testIDPrefix="track-detail"
        />
      );
    }

    if (activeTab === 'funding') {
      return (
        <FundingLinksSection
          fundings={resolveFundingLinks({
            channelFundings: channel?.channel_fundings,
            itemFundings: track?.item_fundings,
          })}
          isLoading={track === null}
          layout="inline"
          testIDPrefix="track-detail"
        />
      );
    }

    if (isTranscriptLoading) {
      return <LoadingSection testID="track-detail-transcript-loading" />;
    }
    if (transcriptErrorKey !== null) {
      return (
        <ListError
          messageKey={transcriptErrorKey}
          onRetry={handleRetryTranscript}
          testID="track-detail-transcript-error"
        />
      );
    }
    if (offlineModeEnabled && transcriptRows.length === 0) {
      return (
        <ListEmpty
          messageKey={OFFLINE_UNAVAILABLE_MESSAGE_KEY}
          testID="track-detail-transcript-offline-unavailable"
        />
      );
    }
    if (transcriptRows.length === 0) {
      return (
        <ListEmpty
          messageKey="info.transcript.no_transcript"
          testID="track-detail-transcript-empty"
        />
      );
    }
    return null;
  }, [
    activeTab,
    channel,
    description,
    descriptionHasProse,
    descriptionHtml,
    handleRetryTranscript,
    listHeader,
    onDescriptionClock,
    isTranscriptLoading,
    sectionChips.length,
    summaryVisibility,
    offlineModeEnabled,
    openAlbum,
    openBoostDirectoryItem,
    styles.description,
    styles.showMore,
    t,
    track,
    trackId,
    transcriptErrorKey,
    transcriptRows.length,
  ]);

  const refreshControl = useMemo(
    () => (
      <RefreshControl
        onRefresh={handleRetryTrack}
        refreshing={isLoading}
        tintColor={themeStyles.buttonPrimary.backgroundColor}
      />
    ),
    [handleRetryTrack, isLoading, themeStyles.buttonPrimary.backgroundColor]
  );

  return (
    <>
      <KeyboardAwareView style={styles.container} testID="track-detail-screen">
        {isLoading ? <LoadingSection testID="track-detail-loading" /> : null}
        {!isLoading && offlineModeEnabled && track === null ? (
          <ListEmpty
            messageKey={OFFLINE_UNAVAILABLE_MESSAGE_KEY}
            testID="track-detail-offline-unavailable"
          />
        ) : null}
        {!isLoading && errorKey !== null ? (
          <ListError messageKey={errorKey} onRetry={handleRetryTrack} testID="track-detail-error" />
        ) : null}
        {!isLoading && errorKey === null && track !== null ? (
          activeTab === 'boosts' ? (
            <View style={styles.container}>{paneFooter}</View>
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
              contentContainerStyle={styles.content}
              data={listRows}
              extraData={listExtraData}
              initialScrollIndex={
                activeTab === 'transcript' ? transcriptInitialScrollIndex : undefined
              }
              key={activeTab === 'transcript' ? transcriptListKey : 'track-detail-list'}
              keyExtractor={trackTabRowKeyExtractor}
              maintainVisibleContentPosition={
                activeTab === 'transcript' ? transcriptMaintainVisibleContentPosition : undefined
              }
              onScrollToIndexFailed={
                activeTab === 'transcript' ? onTranscriptScrollToIndexFailed : undefined
              }
              onViewableItemsChanged={onTranscriptViewableItemsChanged}
              ref={listRef}
              refreshControl={refreshControl}
              renderItem={renderTrackTabItem}
              stickyHeaderIndices={
                transcriptStickyOffset > 0 ? [TRANSCRIPT_FOLLOW_BAR_STICKY_INDEX] : undefined
              }
              testID={
                activeTab === 'transcript' ? 'track-detail-transcript-list' : 'track-detail-list'
              }
              viewabilityConfig={transcriptViewabilityConfig}
            />
          )
        ) : null}
        {addToPlaylistSheet}
        <ArtistChooserSheet
          artists={trackLineArtists}
          onCancel={() => {
            setIsArtistChooserOpen(false);
          }}
          onSelect={(artist) => {
            setIsArtistChooserOpen(false);
            if (artist.kind === 'directory') {
              openArtist(artist.publisher);
            }
          }}
          testID="track-detail-artist-chooser"
          visible={isArtistChooserOpen}
        />
      </KeyboardAwareView>
      {boostSheet}
    </>
  );
}
