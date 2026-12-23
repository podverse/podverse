import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FlatList } from 'react-native';
import { StyleSheet, Text, View } from 'react-native';

import { hasDescriptionProse } from '@podverse/helpers';
import type { TranscriptRow } from '@podverse/helpers/dto';
import { buildAddByRssBoostChannel } from '@podverse/parser-mapping';
import { getBoostEligibilityForContent } from '@podverse/v4v-metaboost';

import { useAuthPrompt } from '../../auth/AuthPromptContext';
import { useAuth } from '../../auth/AuthProvider';
import { BoostHeaderAction } from '../../components/boost/BoostHeaderAction';
import { ReceivedBoostsSection } from '../../components/boost/ReceivedBoostsSection';
import { useBoostSheet } from '../../components/boost/useBoostSheet';
import { usePublicBoostMessagesFetchState } from '../../components/boost/useMbrssPublicMessagesCapability';
import { ChannelHeader } from '../../components/channel';
import {
  ArtistChooserSheet,
  DescriptionText,
  FundingLinksSection,
  PeoplePane,
  TRANSCRIPT_FOLLOW_BAR_STICKY_INDEX,
  TranscriptFollowBar,
  TranscriptListRow,
} from '../../components/content';
import type { SectionChipItem } from '../../components/form';
import { SectionChipRow } from '../../components/form';
import { FillList } from '../../components/primitives';
import { HeaderBarActions } from '../../components/screen/HeaderBarActions';
import { KeyboardAwareView } from '../../components/screen/KeyboardAwareView';
import { CallToActionSection } from '../../components/state/CallToActionSection';
import { ListEmpty } from '../../components/state/ListEmpty';
import { ListError } from '../../components/state/ListError';
import { LoadingSection } from '../../components/state/LoadingSection';
import { useAddByRssArtistIndexVersion } from '../../hooks/useAddByRssArtistIndexVersion';
import { useAddByRssArtworkHeaders } from '../../hooks/useAddByRssArtworkHeaders';
import { useAddByRssPlayback } from '../../hooks/useAddByRssPlayback';
import { useTranscriptFollowControls } from '../../hooks/useTranscriptFollowControls';
import { useTranscriptListAutoscroll } from '../../hooks/useTranscriptListAutoscroll';
import { addByRssAlbumArtists } from '../../lib/addByRss/addByRssArtistIndex';
import { boostTargetFromMappedFeed } from '../../lib/addByRss/boostTarget';
import { toAddByRssItemPlaybackResourceData } from '../../lib/addByRss/domain';
import { buildAddByRssFundings } from '../../lib/addByRss/funding';
import { addByRssItemSectionUrls } from '../../lib/addByRss/itemSections';
import { addByRssPlaybackMediaId } from '../../lib/addByRss/resourceData';
import { insertBoostsChip } from '../../lib/boost/insertBoostsChip';
import { OFFLINE_UNAVAILABLE_MESSAGE_KEY } from '../../lib/offlineModeViews';
import type { LineArtist } from '../../lib/playback/lineArtist';
import { joinLineArtistTitles } from '../../lib/playback/lineArtist';
import type { ChannelBrowseStackParamList } from '../../navigation';
import { buildArtistDetailParams, CHANNEL_BROWSE_STACK_ROUTES } from '../../navigation';
import { usePlayingTranscriptIndex } from '../../playback/usePlayingTranscriptIndex';
import { useOfflineMode } from '../../prefs/offlineMode';
import { listHeaderStackGap, screenBodyInsets } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';
import { TRACK_TAB_LABEL_KEYS } from '../track/trackTabs';
import {
  isAddByRssMusicFeed,
  resolveAddByRssBoostItemNavigation,
} from './addByRss/addByRssDetailSections';
import type { AddByRssDetailStackParamList } from './addByRss/addByRssStackParams';
import { AddByRssTrackHeader } from './addByRss/AddByRssTrackHeader';
import type { AddByRssTrackTab } from './addByRss/addByRssTrackTabs';
import { resolveAddByRssTrackTabs } from './addByRss/addByRssTrackTabs';
import { useAddByRssItemActions } from './addByRss/useAddByRssItemActions';
import { useAddByRssItemDetail } from './addByRss/useAddByRssItemDetail';
import { useAddByRssItemSections } from './addByRss/useAddByRssItemSections';
import { addByRssFeedHeaderArtwork, toAddByRssAboutPeople } from './addByRssHomeDetailData';
import type { QueueActionPosition } from './useHomeRowPlayback';

type AddByRssTrackDetailTab = AddByRssTrackTab | 'boosts';

type AddByRssTrackDetailScreenProps = NativeStackScreenProps<
  AddByRssDetailStackParamList & ChannelBrowseStackParamList,
  'AddByRssTrackDetail'
>;

type AddByRssTrackPaneRow =
  | { id: string; type: 'follow-bar' }
  | { id: string; index: number; row: TranscriptRow; type: 'transcript' };

const EMPTY_ADD_BY_RSS_TRACK_ROWS: AddByRssTrackPaneRow[] = [];
const TRANSCRIPT_FOLLOW_BAR_ID = 'transcript-follow-bar';
const addByRssTrackPaneKeyExtractor = (row: AddByRssTrackPaneRow): string => row.id;

/**
 * The Add by RSS counterpart of `TrackDetailScreen`, built from the parsed feed on the device.
 *
 * Funding uses channel funding parsed from the feed bundle; a parsed item bundle carries no item
 * funding. Share is absent because Add by RSS pages are not shareable. Lyrics shows when the
 * parsed item links a transcript. The API fetches it once per visit, it needs a signed-in
 * account, and Offline Mode shows its message until it has loaded.
 */
export function AddByRssTrackDetailScreen({ navigation, route }: AddByRssTrackDetailScreenProps) {
  const {
    errorKey,
    feed,
    isLoading,
    item: track,
    mappedFeed,
    reload,
  } = useAddByRssItemDetail(route.params);
  const { t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const { boostSheet, openBoost } = useBoostSheet();
  const [tab, setTab] = useState<AddByRssTrackDetailTab>('summary');
  const [playbackNoticeKey, setPlaybackNoticeKey] = useState<string | null>(null);
  const listRef = useRef<FlatList<AddByRssTrackPaneRow>>(null);
  const routeKey = `${route.params.feedIdText}\n${route.params.itemKey}`;
  const [loadedKey, setLoadedKey] = useState(routeKey);
  if (loadedKey !== routeKey) {
    setLoadedKey(routeKey);
    setTab('summary');
    setPlaybackNoticeKey(null);
  }
  const { playItem } = useAddByRssPlayback({ onNotice: setPlaybackNoticeKey });
  const { actionNoticeKey, addToPlaylist, addToPlaylistSheet, markAsPlayed, queue } =
    useAddByRssItemActions();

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

  const albumTitle =
    feed === null ? '' : (mappedFeed?.channel.channel.title ?? feed.title ?? feed.feedUrl);
  const headerArtwork = useMemo(
    () =>
      feed === null
        ? { listUrl: null, viewerUrl: null }
        : addByRssFeedHeaderArtwork(feed, mappedFeed),
    [feed, mappedFeed]
  );
  const headerArtworkHeaders = useAddByRssArtworkHeaders(
    feed?.feedUrl ?? null,
    headerArtwork.listUrl
  );
  const people = useMemo(() => toAddByRssAboutPeople(track?.itemBundle.people ?? []), [track]);
  const fundings = useMemo(() => buildAddByRssFundings(mappedFeed), [mappedFeed]);
  const sectionUrls = useMemo(
    () => (track === null ? null : addByRssItemSectionUrls(track.itemBundle)),
    [track]
  );
  const boostChannel = useMemo(() => {
    if (feed === null) {
      return null;
    }
    return buildAddByRssBoostChannel({
      ...feed,
      mappedFeed: mappedFeed ?? undefined,
    });
  }, [feed, mappedFeed]);
  const boostTarget = useMemo(() => {
    if (feed === null || mappedFeed === null || track === null) {
      return null;
    }
    return boostTargetFromMappedFeed({
      feed,
      item: track.itemBundle,
      itemKey: route.params.itemKey,
      liveItem: null,
      mappedFeed,
    });
  }, [feed, mappedFeed, route.params.itemKey, track]);
  const canShowBoost =
    boostTarget !== null &&
    getBoostEligibilityForContent({
      channel: boostTarget.channel,
      item: boostTarget.item,
      itemValues: boostTarget.item?.item_values,
    }).canShowBoostAction;

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => {
        if (boostTarget === null || !canShowBoost) {
          return null;
        }
        const target = boostTarget;
        return (
          <HeaderBarActions>
            <BoostHeaderAction
              onPress={() => {
                openBoost(target);
              }}
              testID="add-by-rss-track-detail-boost"
            />
          </HeaderBarActions>
        );
      },
    });
  }, [boostTarget, canShowBoost, navigation, openBoost]);
  const itemGuid = track?.itemBundle.item.guid ?? null;
  const boostMessages = usePublicBoostMessagesFetchState({
    channel: boostChannel,
    fetchAllowed: feed !== null && track !== null,
    itemGuid,
    scopeType: 'track',
  });
  const musicFeed = feed !== null && isAddByRssMusicFeed(feed.resourceType);
  const tabs = useMemo(
    () =>
      insertBoostsChip(
        resolveAddByRssTrackTabs({
          hasFunding: fundings.length > 0,
          hasPeople: people.length > 0,
          hasSummary: track === null || hasDescriptionProse(track.itemBundle.description),
          hasTranscript: sectionUrls?.transcriptUrl !== undefined,
        }),
        boostMessages.fetcher !== null,
        fundings.length > 0 ? 'funding' : 'people'
      ),
    [boostMessages.fetcher, fundings.length, people.length, sectionUrls, track]
  );
  const sectionChips = useMemo(
    (): SectionChipItem<AddByRssTrackDetailTab>[] =>
      tabs.map((key) => ({
        key,
        label: t(TRACK_TAB_LABEL_KEYS[key]),
        testID: `add-by-rss-track-detail-tab-${key}`,
      })),
    [t, tabs]
  );
  const activeTab: AddByRssTrackDetailTab = tabs.includes(tab) ? tab : (tabs[0] ?? tab);
  const { status } = useAuth();
  const { onRequestLogin } = useAuthPrompt();
  const { enabled: offlineModeEnabled } = useOfflineMode();
  const {
    errorKey: lyricsErrorKey,
    retry: retryLyrics,
    sections,
  } = useAddByRssItemSections({
    enabled: activeTab === 'transcript' && status === 'authenticated' && !offlineModeEnabled,
    feedUrl: feed?.feedUrl ?? null,
    itemBundle: track?.itemBundle ?? null,
    itemIdText: track?.id ?? null,
  });

  const transcriptRows = sections?.transcriptRows ?? [];
  const itemMediaId = useMemo(() => {
    if (feed === null || mappedFeed === null || track === null) {
      return null;
    }
    return addByRssPlaybackMediaId(
      toAddByRssItemPlaybackResourceData(feed, mappedFeed, track.itemBundle, track.itemIndex)
    );
  }, [feed, mappedFeed, track]);
  const {
    autoScrollOn,
    filteredRows: filteredTranscriptRows,
    filterTerm,
    setFilterTerm,
    toggleAutoScroll,
  } = useTranscriptFollowControls({
    itemMediaId,
    rows: transcriptRows,
  });
  const playingTranscriptIndex = usePlayingTranscriptIndex({
    itemMediaId,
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
    anchorKey: `${feed?.feedUrl ?? 'none'}:${track?.id ?? 'none'}:${filterTerm}`,
    autoScrollOn: autoScrollOn && activeTab === 'transcript',
    dataIndexOffset: transcriptStickyOffset,
    enabled: activeTab === 'transcript',
    listRef,
    rowCount: filteredTranscriptRows.length,
  });

  const listRows = useMemo((): AddByRssTrackPaneRow[] => {
    if (activeTab !== 'transcript' || sections === null || transcriptRows.length === 0) {
      return EMPTY_ADD_BY_RSS_TRACK_ROWS;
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
    sections,
    transcriptRows.length,
    transcriptWindowEnd,
    transcriptWindowStart,
  ]);

  const renderPaneRow = useCallback(
    ({ item }: { item: AddByRssTrackPaneRow }) => {
      if (item.type === 'follow-bar') {
        return (
          <TranscriptFollowBar
            autoScrollOn={autoScrollOn}
            filterTestID="add-by-rss-track-detail-transcript-search"
            onChangeFilterTerm={setFilterTerm}
            onToggleAutoScroll={toggleAutoScroll}
            term={filterTerm}
            toggleTestID="add-by-rss-track-detail-transcript-autoscroll"
          />
        );
      }
      return (
        <TranscriptListRow
          body={item.row.body}
          highlighted={item.index === playingTranscriptIndex}
          speaker={item.row.speaker}
          startTimeFormatted={item.row.startTimeFormatted}
          testID={
            item.index === 0
              ? 'add-by-rss-track-detail-tab-transcript-content'
              : `add-by-rss-track-detail-transcript-row-${item.index}`
          }
        />
      );
    },
    [autoScrollOn, filterTerm, playingTranscriptIndex, setFilterTerm, toggleAutoScroll]
  );

  useEffect(() => {
    // The transcript list remounts at its anchored cue; scrolling it to the top would undo that.
    if (activeTab === 'transcript') {
      return;
    }
    listRef.current?.scrollToOffset({ animated: false, offset: 0 });
  }, [activeTab]);

  const actionTarget = useMemo(() => {
    if (feed === null || mappedFeed === null || track === null) {
      return null;
    }
    return {
      feed,
      itemBundle: track.itemBundle,
      itemIndex: track.itemIndex,
      mappedFeed,
    };
  }, [feed, mappedFeed, track]);

  const handleQueue = useCallback(
    (position: QueueActionPosition) => {
      if (actionTarget === null) {
        return;
      }
      queue(actionTarget, position);
    },
    [actionTarget, queue]
  );

  const handleAddToPlaylist = useCallback(() => {
    if (actionTarget === null) {
      return;
    }
    addToPlaylist(actionTarget);
  }, [actionTarget, addToPlaylist]);

  const handleMarkAsPlayed = useCallback(() => {
    if (actionTarget === null) {
      return;
    }
    markAsPlayed(actionTarget);
  }, [actionTarget, markAsPlayed]);

  const handlePlay = useCallback(() => {
    if (feed === null || mappedFeed === null || track === null) {
      return;
    }
    void playItem(feed, mappedFeed, track.itemBundle, track.itemIndex);
  }, [feed, mappedFeed, playItem, track]);

  const openFeed = useCallback(() => {
    navigation.navigate('AddByRssPodcastDetail', { feedIdText: route.params.feedIdText });
  }, [navigation, route.params.feedIdText]);

  const openBoostTarget = useCallback(
    (guid: string) => {
      if (feed === null || mappedFeed === null) {
        return null;
      }
      return resolveAddByRssBoostItemNavigation({
        feedIdText: route.params.feedIdText,
        feedUrl: feed.feedUrl,
        isMusicFeed: musicFeed,
        itemGuid: guid,
        mappedFeed,
      });
    },
    [feed, mappedFeed, musicFeed, route.params.feedIdText]
  );
  const openBoostItem = useCallback(
    (guid: string) => {
      const target = openBoostTarget(guid);
      if (target === null) {
        return;
      }
      if (target.screen === 'AddByRssLivestreamDetail') {
        navigation.navigate(target.screen, target.params);
        return;
      }
      if (target.screen === 'AddByRssTrackDetail') {
        navigation.navigate(target.screen, target.params);
        return;
      }
      navigation.navigate(target.screen, target.params);
    },
    [navigation, openBoostTarget]
  );

  const artistIndexVersion = useAddByRssArtistIndexVersion();
  const albumArtists = useMemo(
    () => (feed === null ? [] : addByRssAlbumArtists(feed.feedUrl)),
    [artistIndexVersion, feed]
  );
  const artistByline = joinLineArtistTitles(albumArtists);
  const [isArtistChooserOpen, setIsArtistChooserOpen] = useState(false);

  const openArtist = useCallback(
    (artist: LineArtist) => {
      if (artist.kind === 'add-by-rss') {
        navigation.navigate('AddByRssPodcastDetail', { feedIdText: artist.feedIdText });
        return;
      }
      navigation.navigate(
        CHANNEL_BROWSE_STACK_ROUTES.ArtistDetail,
        buildArtistDetailParams({
          artistId: artist.publisher.id_text,
          previewTitle: artist.publisher.title,
        })
      );
    },
    [navigation]
  );

  const onArtistBylinePress = useCallback(() => {
    const [only] = albumArtists;
    if (albumArtists.length === 1 && only !== undefined) {
      openArtist(only);
      return;
    }
    if (albumArtists.length > 1) {
      setIsArtistChooserOpen(true);
    }
  }, [albumArtists, openArtist]);

  const handleTabPress = useCallback((nextTab: AddByRssTrackDetailTab) => {
    setTab(nextTab);
  }, []);

  const noticeKey = actionNoticeKey ?? playbackNoticeKey;
  const description = track?.itemBundle.description ?? null;
  const descriptionHtml =
    description !== null && description.value.length > 0
      ? description.value
      : description !== null && description.preview.length > 0
        ? description.preview
        : null;
  const isReady =
    !isLoading && errorKey === null && feed !== null && mappedFeed !== null && track !== null;

  const detailHeader =
    feed === null || mappedFeed === null || track === null ? null : (
      <View>
        <ChannelHeader
          artworkAddByRssFeedUrl={feed.feedUrl}
          artworkHeaders={headerArtworkHeaders}
          artworkUri={headerArtwork.listUrl}
          onTitlePress={openFeed}
          subtitle={
            artistByline.length > 0 ? artistByline : (mappedFeed.channel.about?.author ?? null)
          }
          subtitleLink={
            artistByline.length > 0
              ? {
                  accessibilityLabel: t('media_player.open_named_screen', {
                    name: artistByline,
                    screen: t(
                      albumArtists.length > 1 ? 'media.music.artists' : 'media.music.artist'
                    ),
                  }),
                  onPress: onArtistBylinePress,
                  testID: 'add-by-rss-track-detail-artist-link',
                }
              : undefined
          }
          testID="add-by-rss-track-detail-album-header"
          title={albumTitle}
        />
        <AddByRssTrackHeader
          albumTitle={albumTitle}
          feedUrl={feed.feedUrl}
          onAddToPlaylistPress={handleAddToPlaylist}
          onAlbumPress={openFeed}
          onMarkAsPlayedPress={handleMarkAsPlayed}
          onPlayPress={handlePlay}
          onQueuePress={handleQueue}
          track={track}
        />
        {noticeKey !== null ? (
          <Text accessibilityLiveRegion="polite" style={styles.notice}>
            {t(noticeKey)}
          </Text>
        ) : null}
        {sectionChips.length > 0 ? (
          <View style={styles.chipRow}>
            <SectionChipRow
              items={sectionChips}
              onSelect={handleTabPress}
              selectedKey={activeTab}
              testID="add-by-rss-track-detail-sections"
            />
          </View>
        ) : null}
      </View>
    );

  let listFooter: ReactNode = null;
  if (activeTab === 'boosts') {
    listFooter = (
      <ReceivedBoostsSection
        channel={boostChannel}
        fetchAllowed={feed !== null && track !== null}
        isItemLink={(guid) => openBoostTarget(guid) !== null}
        itemGuid={itemGuid}
        listHeader={detailHeader}
        onOpenChannel={openFeed}
        onOpenItem={openBoostItem}
        scopeType="track"
        testIDPrefix="add-by-rss-track-detail-boosts"
      />
    );
  } else if (activeTab === 'transcript' && offlineModeEnabled && sections === null) {
    listFooter = (
      <ListEmpty
        messageKey={OFFLINE_UNAVAILABLE_MESSAGE_KEY}
        testID="add-by-rss-track-detail-offline-unavailable"
      />
    );
  } else if (activeTab === 'transcript' && status === 'anonymous') {
    listFooter = (
      <CallToActionSection
        actionLabelKey="authentication.login"
        messageKey="authentication.login_required"
        onAction={onRequestLogin}
        testID="add-by-rss-track-detail-auth-required"
      />
    );
  } else if (activeTab === 'transcript' && lyricsErrorKey !== null) {
    listFooter = (
      <ListError
        messageKey={lyricsErrorKey}
        onRetry={retryLyrics}
        testID="add-by-rss-track-detail-tab-error-transcript"
      />
    );
  } else if (activeTab === 'transcript' && sections === null) {
    listFooter = <LoadingSection testID="add-by-rss-track-detail-tab-loading-transcript" />;
  } else if (activeTab === 'transcript' && sections !== null) {
    listFooter =
      sections.transcriptRows.length === 0 ? (
        <ListEmpty
          messageKey="info.transcript.no_transcript"
          testID="add-by-rss-track-detail-tab-empty-transcript"
        />
      ) : null;
  } else if (activeTab === 'people') {
    listFooter = (
      <PeoplePane
        isLoading={false}
        layout="inline"
        people={people}
        testIDPrefix="add-by-rss-track-detail"
      />
    );
  } else if (activeTab === 'funding') {
    listFooter = (
      <FundingLinksSection
        fundings={fundings}
        isLoading={false}
        layout="inline"
        testIDPrefix="add-by-rss-track-detail"
      />
    );
  } else if (track !== null && tabs.includes('summary')) {
    listFooter = (
      <View testID="add-by-rss-track-detail-summary">
        <DescriptionText
          emptyLabel={t('info.summary.no_summary')}
          html={descriptionHtml}
          linkStyle={styles.showMore}
          resetKey={track.id}
          showMoreStyle={styles.showMore}
          testID="add-by-rss-track-detail-description"
          textStyle={styles.description}
          toggleTestID="add-by-rss-track-detail-description-toggle"
          truncation={
            description?.is_truncated === true
              ? {
                  kind: 'item',
                  linkUrl: track.itemBundle.about?.website_link_url ?? null,
                }
              : undefined
          }
        />
      </View>
    );
  }

  return (
    <>
      <KeyboardAwareView style={styles.container} testID="add-by-rss-track-detail-screen">
        {isLoading ? <LoadingSection testID="add-by-rss-track-detail-loading" /> : null}
        {!isLoading && errorKey !== null ? (
          <ListError
            messageKey={errorKey}
            onRetry={reload}
            testID="add-by-rss-track-detail-error"
          />
        ) : null}
        {isReady && feed !== null && mappedFeed !== null && track !== null ? (
          activeTab === 'boosts' ? (
            <View style={styles.container}>{listFooter}</View>
          ) : (
            <FillList
              ListEmptyComponent={null}
              ListFooterComponent={
                activeTab === 'transcript' && transcriptBottomSpacerHeight > 0 ? (
                  <>
                    <View style={{ height: transcriptBottomSpacerHeight }} />
                    {listFooter}
                  </>
                ) : (
                  listFooter
                )
              }
              ListHeaderComponent={
                activeTab === 'transcript' && transcriptRows.length > 0 ? (
                  <View>
                    {detailHeader}
                    <View style={{ height: transcriptTopSpacerHeight }} />
                  </View>
                ) : (
                  detailHeader
                )
              }
              contentContainerStyle={styles.content}
              data={listRows}
              extraData={`${activeTab}:${sections === null ? 'none' : 'loaded'}:${playingTranscriptIndex}:${autoScrollOn}:${filterTerm}`}
              initialScrollIndex={
                activeTab === 'transcript' ? transcriptInitialScrollIndex : undefined
              }
              key={activeTab === 'transcript' ? transcriptListKey : 'add-by-rss-track-detail-list'}
              keyExtractor={addByRssTrackPaneKeyExtractor}
              maintainVisibleContentPosition={
                activeTab === 'transcript' ? transcriptMaintainVisibleContentPosition : undefined
              }
              onScrollToIndexFailed={
                activeTab === 'transcript' ? onTranscriptScrollToIndexFailed : undefined
              }
              onViewableItemsChanged={onTranscriptViewableItemsChanged}
              ref={listRef}
              renderItem={renderPaneRow}
              stickyHeaderIndices={
                transcriptStickyOffset > 0 ? [TRANSCRIPT_FOLLOW_BAR_STICKY_INDEX] : undefined
              }
              testID={
                activeTab === 'transcript'
                  ? 'add-by-rss-track-detail-transcript-list'
                  : 'add-by-rss-track-detail-list'
              }
              viewabilityConfig={transcriptViewabilityConfig}
            />
          )
        ) : null}
        {addToPlaylistSheet}
        <ArtistChooserSheet
          artists={albumArtists}
          onCancel={() => {
            setIsArtistChooserOpen(false);
          }}
          onSelect={(artist) => {
            setIsArtistChooserOpen(false);
            openArtist(artist);
          }}
          testID="add-by-rss-track-detail-artist-chooser"
          visible={isArtistChooserOpen}
        />
      </KeyboardAwareView>
      {boostSheet}
    </>
  );
}
