import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ReactNode } from 'react';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FlatList } from 'react-native';
import { StyleSheet, Text, View } from 'react-native';

import type { DTOItemChapter, TranscriptRow } from '@podverse/helpers';
import { chapterSectionHasImages, hasDescriptionProse } from '@podverse/helpers';
import { buildAddByRssBoostChannel } from '@podverse/parser-mapping';
import { getBoostEligibilityForContent } from '@podverse/v4v-metaboost';

import { useAuthPrompt } from '../../auth/AuthPromptContext';
import { useAuth } from '../../auth/AuthProvider';
import { BoostHeaderAction } from '../../components/boost/BoostHeaderAction';
import { ReceivedBoostsSection } from '../../components/boost/ReceivedBoostsSection';
import { useBoostSheet } from '../../components/boost/useBoostSheet';
import { usePublicBoostMessagesFetchState } from '../../components/boost/useMbrssPublicMessagesCapability';
import {
  DescriptionText,
  FundingLinksSection,
  ItemChapterRow,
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
import { useAddByRssPlayback } from '../../hooks/useAddByRssPlayback';
import { useTranscriptFollowControls } from '../../hooks/useTranscriptFollowControls';
import { useTranscriptListAutoscroll } from '../../hooks/useTranscriptListAutoscroll';
import { boostTargetFromMappedFeed } from '../../lib/addByRss/boostTarget';
import { toAddByRssItemPlaybackResourceData } from '../../lib/addByRss/domain';
import { buildAddByRssFundings } from '../../lib/addByRss/funding';
import { addByRssItemSectionUrls } from '../../lib/addByRss/itemSections';
import { addByRssPlaybackMediaId } from '../../lib/addByRss/resourceData';
import { insertBoostsChip } from '../../lib/boost/insertBoostsChip';
import { OFFLINE_UNAVAILABLE_MESSAGE_KEY } from '../../lib/offlineModeViews';
import { usePlayingChapterIdText } from '../../playback/usePlayingChapterIdText';
import { usePlayingTranscriptIndex } from '../../playback/usePlayingTranscriptIndex';
import { useOfflineMode } from '../../prefs/offlineMode';
import { listHeaderStackGap, screenBodyInsets } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';
import { EPISODE_TAB_LABEL_KEYS } from '../episode/episodeTabs';
import {
  isAddByRssMusicFeed,
  resolveAddByRssBoostItemNavigation,
} from './addByRss/addByRssDetailSections';
import { AddByRssEpisodeHeader } from './addByRss/AddByRssEpisodeHeader';
import type { AddByRssEpisodeTab } from './addByRss/addByRssEpisodeTabs';
import { resolveAddByRssEpisodeTabs } from './addByRss/addByRssEpisodeTabs';
import type { AddByRssDetailStackParamList } from './addByRss/addByRssStackParams';
import { useAddByRssItemActions } from './addByRss/useAddByRssItemActions';
import { useAddByRssItemDetail } from './addByRss/useAddByRssItemDetail';
import { useAddByRssItemSections } from './addByRss/useAddByRssItemSections';
import { toAddByRssAboutPeople } from './addByRssHomeDetailData';
import type { QueueActionPosition } from './useHomeRowPlayback';

type AddByRssEpisodeDetailScreenProps = NativeStackScreenProps<
  AddByRssDetailStackParamList,
  'AddByRssEpisodeDetail'
>;

type AddByRssEpisodeDetailTab = AddByRssEpisodeTab | 'boosts';

type AddByRssEpisodePaneRow =
  | { type: 'chapter'; id: string; chapter: DTOItemChapter }
  | { type: 'follow-bar'; id: string }
  | { type: 'transcript'; id: string; index: number; row: TranscriptRow };

const TRANSCRIPT_FOLLOW_BAR_ID = 'transcript-follow-bar';
const addByRssEpisodePaneKeyExtractor = (row: AddByRssEpisodePaneRow): string => row.id;

/**
 * The Add by RSS counterpart of `EpisodeDetailScreen`, built from the parsed feed on the device.
 *
 * Funding uses channel funding parsed from the feed bundle; a parsed item bundle carries no item
 * funding. Clips and Official Clips are not offered: clips live on the server, and soundbite
 * playback takes catalog items. Share is absent because Add by RSS pages are not shareable.
 * Chapters and Transcript show when the parsed item links them; the API fetches them once per
 * visit, they need a signed-in account, and Offline Mode shows its message until they have
 * loaded.
 */
export function AddByRssEpisodeDetailScreen({
  navigation,
  route,
}: AddByRssEpisodeDetailScreenProps) {
  const { feedIdText } = route.params;
  const {
    errorKey,
    feed,
    isLoading,
    item: episode,
    mappedFeed,
    reload: load,
  } = useAddByRssItemDetail(route.params);
  const { t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const { boostSheet, openBoost } = useBoostSheet();
  const [tab, setTab] = useState<AddByRssEpisodeDetailTab>('summary');
  const [playbackNoticeKey, setPlaybackNoticeKey] = useState<string | null>(null);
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

  const people = useMemo(() => toAddByRssAboutPeople(episode?.itemBundle.people ?? []), [episode]);
  const fundings = useMemo(() => buildAddByRssFundings(mappedFeed), [mappedFeed]);
  const sectionUrls = useMemo(
    () => (episode === null ? null : addByRssItemSectionUrls(episode.itemBundle)),
    [episode]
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
    if (feed === null || mappedFeed === null || episode === null) {
      return null;
    }
    return boostTargetFromMappedFeed({
      feed,
      item: episode.itemBundle,
      itemKey: route.params.itemKey,
      liveItem: null,
      mappedFeed,
    });
  }, [episode, feed, mappedFeed, route.params.itemKey]);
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
              testID="add-by-rss-episode-detail-boost"
            />
          </HeaderBarActions>
        );
      },
    });
  }, [boostTarget, canShowBoost, navigation, openBoost]);
  const itemGuid = episode?.itemBundle.item.guid ?? null;
  const boostMessages = usePublicBoostMessagesFetchState({
    channel: boostChannel,
    fetchAllowed: feed !== null && episode !== null,
    itemGuid,
    scopeType: 'item',
  });
  const musicFeed = feed !== null && isAddByRssMusicFeed(feed.resourceType);
  const tabs = useMemo(
    () =>
      insertBoostsChip(
        resolveAddByRssEpisodeTabs({
          hasChapters: sectionUrls?.chaptersFeedUrl !== undefined,
          hasFunding: fundings.length > 0,
          hasPeople: people.length > 0,
          hasSummary: episode === null || hasDescriptionProse(episode.itemBundle.description),
          hasTranscript: sectionUrls?.transcriptUrl !== undefined,
        }),
        boostMessages.fetcher !== null,
        fundings.length > 0 ? 'funding' : 'people'
      ),
    [boostMessages.fetcher, episode, fundings.length, people.length, sectionUrls]
  );
  const sectionChips = useMemo(
    (): SectionChipItem<AddByRssEpisodeDetailTab>[] =>
      tabs.map((key) => ({
        key,
        label: key === 'boosts' ? t('value.boost') : t(EPISODE_TAB_LABEL_KEYS[key]),
        testID: `add-by-rss-episode-detail-tab-${key}`,
      })),
    [t, tabs]
  );
  const activeTab = tabs.includes(tab) ? tab : (tabs[0] ?? tab);
  const { status } = useAuth();
  const { onRequestLogin } = useAuthPrompt();
  const { enabled: offlineModeEnabled } = useOfflineMode();
  const isSectionTab = activeTab === 'chapters' || activeTab === 'transcript';
  const {
    errorKey: sectionsErrorKey,
    retry: retrySections,
    sections,
  } = useAddByRssItemSections({
    enabled: isSectionTab && status === 'authenticated' && !offlineModeEnabled,
    feedUrl: feed?.feedUrl ?? null,
    itemBundle: episode?.itemBundle ?? null,
    itemIdText: episode?.id ?? null,
  });
  const chapterRows = useMemo(
    () => (activeTab === 'chapters' && sections !== null ? sections.chapters : []),
    [activeTab, sections]
  );
  const transcriptRows = useMemo(
    () => (activeTab === 'transcript' && sections !== null ? sections.transcriptRows : []),
    [activeTab, sections]
  );
  const listRef = useRef<FlatList<AddByRssEpisodePaneRow>>(null);
  const chapterListShowsImages = chapterSectionHasImages(chapterRows);
  const chapterItemMediaId = useMemo(() => {
    if (feed === null || mappedFeed === null || episode === null) {
      return null;
    }
    return addByRssPlaybackMediaId(
      toAddByRssItemPlaybackResourceData(feed, mappedFeed, episode.itemBundle, episode.itemIndex)
    );
  }, [episode, feed, mappedFeed]);
  const {
    autoScrollOn,
    filteredRows: filteredTranscriptRows,
    filterTerm,
    setFilterTerm,
    toggleAutoScroll,
  } = useTranscriptFollowControls({
    itemMediaId: chapterItemMediaId,
    rows: transcriptRows,
  });
  const playingTranscriptIndex = usePlayingTranscriptIndex({
    itemMediaId: chapterItemMediaId,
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
    anchorKey: `${feed?.feedUrl ?? 'none'}:${episode?.id ?? 'none'}:${filterTerm}`,
    autoScrollOn: autoScrollOn && activeTab === 'transcript',
    dataIndexOffset: transcriptStickyOffset,
    enabled: activeTab === 'transcript',
    listRef,
    rowCount: filteredTranscriptRows.length,
  });
  const listRows = useMemo((): AddByRssEpisodePaneRow[] => {
    if (activeTab === 'chapters') {
      return chapterRows.map((chapter) => ({
        chapter,
        id: chapter.id_text,
        type: 'chapter' as const,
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
    filteredTranscriptRows,
    transcriptRows.length,
    transcriptWindowEnd,
    transcriptWindowStart,
  ]);
  const playingChapterIdText = usePlayingChapterIdText({
    chapters: chapterRows,
    itemMediaId: chapterItemMediaId,
  });
  const listExtraData = `${activeTab}:${sections === null ? 'none' : 'loaded'}:${
    playingChapterIdText ?? 'none'
  }:${playingTranscriptIndex}:${autoScrollOn}:${filterTerm}`;

  const actionTarget = useMemo(() => {
    if (feed === null || mappedFeed === null || episode === null) {
      return null;
    }
    return {
      feed,
      itemBundle: episode.itemBundle,
      itemIndex: episode.itemIndex,
      mappedFeed,
    };
  }, [episode, feed, mappedFeed]);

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
    if (feed === null || mappedFeed === null || episode === null) {
      return;
    }
    void playItem(feed, mappedFeed, episode.itemBundle, episode.itemIndex);
  }, [episode, feed, mappedFeed, playItem]);

  const handleChannelPress = useCallback(() => {
    navigation.navigate('AddByRssPodcastDetail', { feedIdText });
  }, [feedIdText, navigation]);

  const openBoostTarget = useCallback(
    (guid: string) => {
      if (feed === null || mappedFeed === null) {
        return null;
      }
      return resolveAddByRssBoostItemNavigation({
        feedIdText,
        feedUrl: feed.feedUrl,
        isMusicFeed: musicFeed,
        itemGuid: guid,
        mappedFeed,
      });
    },
    [feed, feedIdText, mappedFeed, musicFeed]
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

  const handleTabPress = useCallback((nextTab: AddByRssEpisodeDetailTab) => {
    setTab(nextTab);
  }, []);

  const renderPaneRow = useCallback(
    ({ item }: { item: AddByRssEpisodePaneRow }) => {
      if (item.type === 'follow-bar') {
        return (
          <TranscriptFollowBar
            autoScrollOn={autoScrollOn}
            filterTestID="add-by-rss-episode-detail-transcript-search"
            onChangeFilterTerm={setFilterTerm}
            onToggleAutoScroll={toggleAutoScroll}
            term={filterTerm}
            toggleTestID="add-by-rss-episode-detail-transcript-autoscroll"
          />
        );
      }
      if (item.type === 'transcript') {
        return (
          <TranscriptListRow
            body={item.row.body}
            highlighted={item.index === playingTranscriptIndex}
            speaker={item.row.speaker}
            startTimeFormatted={item.row.startTimeFormatted}
            testID={
              item.index === 0
                ? 'add-by-rss-episode-detail-tab-transcript-content'
                : `add-by-rss-episode-detail-transcript-row-${item.index}`
            }
          />
        );
      }
      return (
        <ItemChapterRow
          chapter={item.chapter}
          fallbackImageUrl={episode?.imageUrl ?? null}
          isPlaying={item.chapter.id_text === playingChapterIdText}
          showImages={chapterListShowsImages}
          testID="add-by-rss-episode-detail-chapter-row"
        />
      );
    },
    [
      autoScrollOn,
      chapterListShowsImages,
      episode,
      filterTerm,
      playingChapterIdText,
      playingTranscriptIndex,
      setFilterTerm,
      toggleAutoScroll,
    ]
  );

  const noticeKey = actionNoticeKey ?? playbackNoticeKey;
  const description = episode?.itemBundle.description ?? null;
  const descriptionHtml =
    description !== null && description.value.length > 0
      ? description.value
      : description !== null && description.preview.length > 0
        ? description.preview
        : null;
  const isReady =
    !isLoading && errorKey === null && feed !== null && mappedFeed !== null && episode !== null;

  const detailHeader =
    feed === null || episode === null ? null : (
      <View>
        <AddByRssEpisodeHeader
          channelTitle={episode.subtitle ?? feed.feedUrl}
          episode={episode}
          feedUrl={feed.feedUrl}
          onAddToPlaylistPress={handleAddToPlaylist}
          onChannelPress={handleChannelPress}
          onMarkAsPlayedPress={handleMarkAsPlayed}
          onPlayPress={handlePlay}
          onQueuePress={handleQueue}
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
              testID="add-by-rss-episode-detail-sections"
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
        fetchAllowed={feed !== null && episode !== null}
        isItemLink={(guid) => openBoostTarget(guid) !== null}
        itemGuid={itemGuid}
        listHeader={detailHeader}
        onOpenChannel={handleChannelPress}
        onOpenItem={openBoostItem}
        scopeType="item"
        testIDPrefix="add-by-rss-episode-detail-boosts"
      />
    );
  } else if (isSectionTab && offlineModeEnabled && sections === null) {
    listFooter = (
      <ListEmpty
        messageKey={OFFLINE_UNAVAILABLE_MESSAGE_KEY}
        testID="add-by-rss-episode-detail-offline-unavailable"
      />
    );
  } else if (isSectionTab && status === 'anonymous') {
    listFooter = (
      <CallToActionSection
        actionLabelKey="authentication.login"
        messageKey="authentication.login_required"
        onAction={onRequestLogin}
        testID="add-by-rss-episode-detail-auth-required"
      />
    );
  } else if (isSectionTab && sectionsErrorKey !== null) {
    listFooter = (
      <ListError
        messageKey={sectionsErrorKey}
        onRetry={retrySections}
        testID={`add-by-rss-episode-detail-tab-error-${activeTab}`}
      />
    );
  } else if (isSectionTab && sections === null) {
    listFooter = <LoadingSection testID={`add-by-rss-episode-detail-tab-loading-${activeTab}`} />;
  } else if (isSectionTab && activeTab === 'transcript' && sections !== null) {
    listFooter =
      sections.transcriptRows.length === 0 ? (
        <ListEmpty
          messageKey="info.transcript.no_transcript"
          testID="add-by-rss-episode-detail-tab-empty-transcript"
        />
      ) : null;
  } else if (isSectionTab && sections !== null) {
    listFooter =
      chapterRows.length === 0 ? (
        <ListEmpty
          messageKey="info.chapter.no_chapters"
          testID="add-by-rss-episode-detail-tab-empty-chapters"
        />
      ) : null;
  } else if (activeTab === 'funding') {
    listFooter = (
      <FundingLinksSection
        fundings={fundings}
        isLoading={false}
        layout="inline"
        testIDPrefix="add-by-rss-episode-detail"
      />
    );
  } else if (activeTab === 'people') {
    listFooter = (
      <PeoplePane
        isLoading={false}
        layout="inline"
        people={people}
        testIDPrefix="add-by-rss-episode-detail"
      />
    );
  } else if (episode !== null && tabs.includes('summary')) {
    listFooter = (
      <View testID="add-by-rss-episode-detail-summary">
        <DescriptionText
          emptyLabel={t('info.summary.no_summary')}
          html={descriptionHtml}
          linkStyle={styles.showMore}
          resetKey={episode.id}
          showMoreStyle={styles.showMore}
          testID="add-by-rss-episode-detail-description"
          textStyle={styles.description}
          toggleTestID="add-by-rss-episode-detail-description-toggle"
          truncation={
            description?.is_truncated === true
              ? {
                  kind: 'item',
                  linkUrl: episode.itemBundle.about?.website_link_url ?? null,
                }
              : undefined
          }
        />
      </View>
    );
  }

  return (
    <>
      <KeyboardAwareView style={styles.container} testID="add-by-rss-episode-detail-screen">
        {isLoading ? <LoadingSection testID="add-by-rss-episode-detail-loading" /> : null}
        {!isLoading && errorKey !== null ? (
          <ListError
            messageKey={errorKey}
            onRetry={load}
            testID="add-by-rss-episode-detail-error"
          />
        ) : null}
        {isReady && feed !== null && mappedFeed !== null && episode !== null ? (
          activeTab === 'boosts' ? (
            <View style={styles.list}>{listFooter}</View>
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
              contentContainerStyle={styles.listContent}
              data={listRows}
              extraData={listExtraData}
              initialScrollIndex={
                activeTab === 'transcript' ? transcriptInitialScrollIndex : undefined
              }
              key={
                activeTab === 'transcript' ? transcriptListKey : 'add-by-rss-episode-detail-list'
              }
              keyExtractor={addByRssEpisodePaneKeyExtractor}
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
              style={styles.list}
              testID={
                activeTab === 'chapters'
                  ? 'add-by-rss-episode-detail-chapter-list'
                  : activeTab === 'transcript'
                    ? 'add-by-rss-episode-detail-transcript-list'
                    : 'add-by-rss-episode-detail-list'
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
