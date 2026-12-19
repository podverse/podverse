import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ImageStyle, TextStyle, ViewStyle } from 'react-native';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';

import type { DTOItem } from '@podverse/helpers/dto';

import { ConfirmDialog } from '../../components/feedback/ConfirmDialog';
import { Button } from '../../components/primitives/Button';
import { CoverImage } from '../../components/primitives/CoverImage';
import { LIST_REMOVE_CLIPPED_SUBVIEWS } from '../../components/primitives/listVirtualization';
import { ProgressTrack } from '../../components/primitives/ProgressTrack';
import { SwipeActionRow } from '../../components/primitives/SwipeActionRow';
import { SectionHeading } from '../../components/section/SectionHeading';
import { ListEmpty } from '../../components/state/ListEmpty';
import { ListError } from '../../components/state/ListError';
import { ListLoading } from '../../components/state/ListLoading';
import { playableItemRepository } from '../../data/repositories/playableItemRepository';
import {
  COMPLETED_DOWNLOADS_CHIPS,
  COMPLETED_DOWNLOADS_PAGE_SIZE,
  type CompletedDownloadsChip,
  pageCompletedDownloads,
} from '../../downloads/completedDownloadsPage';
import { downloadManager } from '../../downloads/downloadManager';
import type { DownloadRowIdentity } from '../../downloads/downloadRowIdentity';
import { downloadRowIdentity } from '../../downloads/downloadRowIdentity';
import type { DownloadRecord } from '../../downloads/downloadTypes';
import { formatDownloadByteProgress } from '../../downloads/formatDownloadByteProgress';
import { useDownloadsList, useItemDownload } from '../../downloads/useDownloads';
import { useActionError } from '../../feedback/ActionErrorProvider';
import { useLoadMoreOnEndReached } from '../../hooks/useLoadMoreOnEndReached';
import { LIST_END_REACHED_THRESHOLD } from '../../lib/pagination/pagedList';
import type { LibraryStackParamList } from '../../navigation';
import { buildEpisodeDetailParams, LIBRARY_STACK_ROUTES } from '../../navigation';
import {
  DEFAULT_COMPLETED_DOWNLOADS_CHIP,
  readCompletedDownloadsChip,
  writeCompletedDownloadsChip,
} from '../../prefs/downloadsListPrefs';
import {
  BottomChromeScrollSpacer,
  useBottomChromeScrollIndicatorInsets,
} from '../../theme/bottomChromeOverlayInset';
import {
  LIST_ROW_ARTWORK_SIZE,
  listRowArtworkGap,
  listRowVerticalPadding,
  screenBodyInsets,
} from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';
import { MediaTypeSelector } from '../home/MediaTypeSelector';

type DownloadSectionKey = 'in_progress' | 'failed' | 'completed';

type DownloadSection = {
  key: DownloadSectionKey;
  title: string;
  data: DownloadRecord[];
};

const COMPLETED_CHIP_LABEL_KEYS: Record<CompletedDownloadsChip, string> = {
  all: 'filters.type.all',
  music: 'media.music.music',
  podcast: 'media.podcast.podcasts',
};

/** Title line box. Matches `HomeFeedRow` item titles so Downloads sits on the same ramp. */
const TITLE_LINE_HEIGHT = 26;

const statusLabelKey = (record: DownloadRecord): string | null => {
  switch (record.status) {
    case 'complete':
      return null;
    case 'failed':
      return 'features.download.episode_download_error';
    case 'queued':
      return 'features.download.queued';
    case 'paused':
      return 'features.download.paused';
    default:
      return 'features.download.downloading_episode';
  }
};

const isInProgressDownload = (record: DownloadRecord): boolean =>
  record.status === 'queued' || record.status === 'downloading' || record.status === 'paused';

const progressRatio = (record: DownloadRecord): number | null => {
  if (!isInProgressDownload(record) || record.byteSize === null || record.byteSize <= 0) {
    return null;
  }
  return Math.min(1, record.bytesDownloaded / record.byteSize);
};

type LibraryDownloadProgressTrackProps = {
  itemIdText: string;
  record: DownloadRecord;
  style: ViewStyle;
};

/**
 * Byte progress for one download row. The subscription lives here so a progress tick repaints the
 * track and does not re-render the swipeable.
 */
function LibraryDownloadProgressTrack({
  itemIdText,
  record,
  style,
}: LibraryDownloadProgressTrackProps) {
  const live = useItemDownload(itemIdText, true);
  const ratio = progressRatio(live ?? record);
  if (ratio === null) {
    return null;
  }
  return (
    <ProgressTrack
      fillTestID={`download-row-progress-${itemIdText}`}
      height={3}
      ratio={ratio}
      style={style}
    />
  );
}

type LibraryDownloadStatusLineProps = {
  itemIdText: string;
  record: DownloadRecord;
  statusText: string;
  style: TextStyle;
};

/**
 * Status words for one download row. While downloading, the progress subscription appends
 * transferred size on the same cadence as the progress track.
 */
function LibraryDownloadStatusLine({
  itemIdText,
  record,
  statusText,
  style,
}: LibraryDownloadStatusLineProps) {
  const live = useItemDownload(itemIdText, record.status === 'downloading');
  const progressRecord = live ?? record;
  const byteProgress =
    progressRecord.status === 'downloading'
      ? formatDownloadByteProgress(progressRecord.bytesDownloaded, progressRecord.byteSize)
      : null;
  const label = byteProgress !== null ? `${statusText} ${byteProgress}` : statusText;

  return (
    <Text numberOfLines={1} style={style} testID={`download-row-status-${itemIdText}`}>
      {label}
    </Text>
  );
}

const downloadKeyExtractor = (item: DownloadRecord): string => item.itemIdText;

type LibraryDownloadRowStyles = {
  contextTitle: TextStyle;
  dateLabel: TextStyle;
  identityRow: ViewStyle;
  identityText: ViewStyle;
  image: ImageStyle & ViewStyle;
  progress: ViewStyle;
  row: ViewStyle;
  rowStatus: TextStyle;
  rowTitle: TextStyle;
  secondaryTitle: TextStyle;
};

type LibraryDownloadRowProps = {
  identity: DownloadRowIdentity;
  onPress: (record: DownloadRecord) => void;
  onRemove: (itemIdText: string) => void;
  record: DownloadRecord;
  removeLabel: string;
  styles: LibraryDownloadRowStyles;
};

const LibraryDownloadRow = memo(function LibraryDownloadRow({
  identity,
  onPress,
  onRemove,
  record,
  removeLabel,
  styles,
}: LibraryDownloadRowProps) {
  const { t } = useTranslation();
  const statusKey = statusLabelKey(record);
  const statusText = statusKey !== null ? t(statusKey) : null;
  const accessibilityStatus = statusText ?? t('features.download.section_completed');
  const handlePress = useCallback(() => {
    onPress(record);
  }, [onPress, record]);
  const handleRemove = useCallback(() => {
    onRemove(record.itemIdText);
  }, [onRemove, record.itemIdText]);

  return (
    <SwipeActionRow
      onRemove={handleRemove}
      removeLabel={removeLabel}
      testID={`download-row-${record.itemIdText}`}
    >
      <Pressable
        accessibilityLabel={[...identity.accessibilityParts, accessibilityStatus]
          .filter((part) => part.length > 0)
          .join(', ')}
        accessibilityRole="button"
        onPress={handlePress}
        style={styles.row}
      >
        <View style={styles.identityRow}>
          <CoverImage opensViewer={false} style={styles.image} uri={record.artworkUrl} />
          <View style={styles.identityText}>
            {identity.contextTitle !== null ? (
              <Text
                numberOfLines={1}
                style={styles.contextTitle}
                testID={`download-row-channel-${record.itemIdText}`}
              >
                {identity.contextTitle}
              </Text>
            ) : null}
            <Text numberOfLines={2} style={styles.rowTitle}>
              {identity.title}
            </Text>
            {identity.dateLabel !== null ? (
              <Text
                numberOfLines={1}
                style={styles.dateLabel}
                testID={`download-row-date-${record.itemIdText}`}
              >
                {identity.dateLabel}
              </Text>
            ) : null}
            {identity.secondaryTitle !== null ? (
              <Text
                numberOfLines={1}
                style={styles.secondaryTitle}
                testID={`download-row-artist-${record.itemIdText}`}
              >
                {identity.secondaryTitle}
              </Text>
            ) : null}
            {statusText !== null ? (
              <LibraryDownloadStatusLine
                itemIdText={record.itemIdText}
                record={record}
                statusText={statusText}
                style={styles.rowStatus}
              />
            ) : null}
            {isInProgressDownload(record) ? (
              <LibraryDownloadProgressTrack
                itemIdText={record.itemIdText}
                record={record}
                style={styles.progress}
              />
            ) : null}
          </View>
        </View>
      </Pressable>
    </SwipeActionRow>
  );
});

export function LibraryDownloadsScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<LibraryStackParamList>>();
  const { styles: themeStyles, tokens } = useTheme();
  const scrollIndicatorInsets = useBottomChromeScrollIndicatorInsets();
  // Status changes rebuild the sections. Byte progress stays inside each in-progress row's track.
  const { downloads, isLoading, errorKey, reload, pauseAllActive } = useDownloadsList();
  const { openDownloadError } = useActionError();
  const [downloadItemsById, setDownloadItemsById] = useState<ReadonlyMap<string, DTOItem>>(
    () => new Map()
  );
  const [completedChip, setCompletedChip] = useState<CompletedDownloadsChip>(
    DEFAULT_COMPLETED_DOWNLOADS_CHIP
  );
  const [visibleCompletedCount, setVisibleCompletedCount] = useState(COMPLETED_DOWNLOADS_PAGE_SIZE);
  const [cancelAllConfirmVisible, setCancelAllConfirmVisible] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void readCompletedDownloadsChip().then((chip) => {
      if (!cancelled) {
        setCompletedChip(chip);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const inProgress = useMemo(() => downloads.filter(isInProgressDownload), [downloads]);
  const failed = useMemo(() => downloads.filter((row) => row.status === 'failed'), [downloads]);
  const hasCompletedDownloads = useMemo(
    () => downloads.some((row) => row.status === 'complete'),
    [downloads]
  );
  const completedPage = useMemo(
    () => pageCompletedDownloads(downloads, completedChip, visibleCompletedCount),
    [completedChip, downloads, visibleCompletedCount]
  );

  const listedItemIdTexts = useMemo(() => {
    const ids: string[] = [];
    for (const row of inProgress) {
      ids.push(row.itemIdText);
    }
    for (const row of failed) {
      ids.push(row.itemIdText);
    }
    for (const row of completedPage.rows) {
      ids.push(row.itemIdText);
    }
    return ids;
  }, [completedPage.rows, failed, inProgress]);
  const listedItemIdKey = listedItemIdTexts.join('\0');

  useEffect(() => {
    let cancelled = false;
    const itemIdTexts = listedItemIdKey.length === 0 ? [] : listedItemIdKey.split('\0');
    void playableItemRepository.listByItemIdTexts('download', itemIdTexts).then((items) => {
      if (cancelled) {
        return;
      }
      const next = new Map<string, DTOItem>();
      for (const item of items) {
        next.set(item.id_text, item);
      }
      setDownloadItemsById(next);
    });
    return () => {
      cancelled = true;
    };
  }, [listedItemIdKey]);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        chips: {
          paddingBottom: tokens.spacing.sm,
        },
        content: {
          ...screenBodyInsets(tokens.spacing),
          paddingBottom: tokens.spacing['2xl'],
        },
        contextTitle: {
          ...typography.body,
          color: themeStyles.textPrimary.color,
        },
        dateLabel: {
          color: tokens.text.link,
          fontSize: 14,
          fontWeight: '700',
          lineHeight: 20,
        },
        identityRow: {
          alignItems: 'center',
          flexDirection: 'row',
          gap: listRowArtworkGap(tokens.spacing),
        },
        identityText: {
          flex: 1,
          gap: tokens.spacing.xs,
          justifyContent: 'center',
          minWidth: 0,
        },
        image: {
          height: LIST_ROW_ARTWORK_SIZE,
          width: LIST_ROW_ARTWORK_SIZE,
        },
        masterRow: {
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: tokens.spacing.sm,
          marginBottom: tokens.spacing.md,
        },
        progress: {
          marginTop: tokens.spacing.sm,
        },
        row: {
          borderTopColor: themeStyles.border.borderColor,
          borderTopWidth: StyleSheet.hairlineWidth,
          // The progress track is clipped to this sliding row, so it cannot paint into Remove.
          overflow: 'hidden',
          ...listRowVerticalPadding(tokens.spacing.base),
        },
        rowStatus: {
          ...typography.caption,
          color: themeStyles.textSecondary.color,
        },
        rowTitle: {
          ...typography.subheading,
          color: themeStyles.textPrimary.color,
          fontSize: 19,
          fontWeight: '400',
          lineHeight: TITLE_LINE_HEIGHT,
        },
        screen: {
          backgroundColor: themeStyles.screen.backgroundColor,
          flex: 1,
        },
        secondaryTitle: {
          color: themeStyles.textSecondary.color,
          fontSize: 14,
          fontWeight: '400',
          lineHeight: 20,
        },
        sectionHeader: {
          backgroundColor: themeStyles.screen.backgroundColor,
          paddingBottom: tokens.spacing.sm,
          paddingTop: tokens.spacing.md,
        },
      }),
    [themeStyles, tokens]
  );

  const sections = useMemo((): DownloadSection[] => {
    const next: DownloadSection[] = [];
    if (inProgress.length > 0) {
      next.push({
        data: inProgress,
        key: 'in_progress',
        title: t('features.download.section_in_progress'),
      });
    }
    if (failed.length > 0) {
      next.push({
        data: failed,
        key: 'failed',
        title: t('features.download.section_failed'),
      });
    }
    if (hasCompletedDownloads) {
      next.push({
        data: completedPage.rows,
        key: 'completed',
        title: t('features.download.section_completed'),
      });
    }
    return next;
  }, [completedPage.rows, failed, hasCompletedDownloads, inProgress, t]);

  const hasControllableJobs = inProgress.length > 0;

  const handleRowPress = useCallback(
    (record: DownloadRecord) => {
      if (record.status === 'queued' || record.status === 'downloading') {
        void downloadManager.pause(record.itemIdText);
        return;
      }
      if (record.status === 'paused') {
        void downloadManager.resume(record.itemIdText);
        return;
      }
      if (record.status === 'failed') {
        openDownloadError(record.errorReason, () => {
          void downloadManager.retry(record.itemIdText);
        });
        return;
      }
      if (record.status === 'complete') {
        navigation.navigate(
          LIBRARY_STACK_ROUTES.EpisodeDetail,
          buildEpisodeDetailParams({
            episodeId: record.itemIdText,
            previewImageUrl: record.artworkUrl,
          })
        );
      }
    },
    [navigation, openDownloadError]
  );

  const handleRemove = useCallback((itemIdText: string) => {
    void downloadManager.remove(itemIdText);
  }, []);

  const handleChipChange = useCallback((chip: CompletedDownloadsChip) => {
    setCompletedChip(chip);
    setVisibleCompletedCount(COMPLETED_DOWNLOADS_PAGE_SIZE);
    void writeCompletedDownloadsChip(chip);
  }, []);

  const loadMoreCompleted = useCallback(() => {
    setVisibleCompletedCount((count) => count + COMPLETED_DOWNLOADS_PAGE_SIZE);
  }, []);

  const handleEndReached = useLoadMoreOnEndReached({
    canLoadMore: completedPage.hasMore,
    loadMore: loadMoreCompleted,
  });

  const downloadRowStyles = useMemo<LibraryDownloadRowStyles>(
    () => ({
      contextTitle: styles.contextTitle,
      dateLabel: styles.dateLabel,
      identityRow: styles.identityRow,
      identityText: styles.identityText,
      image: styles.image,
      progress: styles.progress,
      row: styles.row,
      rowStatus: styles.rowStatus,
      rowTitle: styles.rowTitle,
      secondaryTitle: styles.secondaryTitle,
    }),
    [
      styles.contextTitle,
      styles.dateLabel,
      styles.identityRow,
      styles.identityText,
      styles.image,
      styles.progress,
      styles.row,
      styles.rowStatus,
      styles.rowTitle,
      styles.secondaryTitle,
    ]
  );

  const renderRow = useCallback(
    ({ item }: { item: DownloadRecord }) => (
      <LibraryDownloadRow
        identity={downloadRowIdentity(
          item,
          downloadItemsById.get(item.itemIdText) ?? null,
          i18n.language
        )}
        onPress={handleRowPress}
        onRemove={handleRemove}
        record={item}
        removeLabel={
          item.status === 'complete' ? t('features.download.delete') : t('features.download.remove')
        }
        styles={downloadRowStyles}
      />
    ),
    [downloadItemsById, downloadRowStyles, handleRemove, handleRowPress, i18n.language, t]
  );

  const listHeader = useMemo(() => {
    if (!hasControllableJobs) {
      return undefined;
    }
    return (
      <View style={styles.masterRow}>
        <Button
          label={
            pauseAllActive ? t('features.download.resume_all') : t('features.download.pause_all')
          }
          onPress={() => {
            if (pauseAllActive) {
              void downloadManager.resumeAll();
            } else {
              void downloadManager.pauseAll();
            }
          }}
          size="sm"
          testID="library-downloads-pause-resume-all"
          variant="secondary"
        />
        <Button
          label={t('features.download.cancel_all')}
          onPress={() => {
            setCancelAllConfirmVisible(true);
          }}
          size="sm"
          testID="library-downloads-cancel-all"
          variant="secondary"
        />
      </View>
    );
  }, [hasControllableJobs, pauseAllActive, styles.masterRow, t]);

  const listEmpty = useMemo(
    () => <ListEmpty messageKey="features.download.empty" testID="library-downloads-empty" />,
    []
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: DownloadSection }) => (
      <View>
        <SectionHeading style={styles.sectionHeader}>{section.title}</SectionHeading>
        {section.key === 'completed' ? (
          <View style={styles.chips}>
            <MediaTypeSelector
              labelKeys={COMPLETED_CHIP_LABEL_KEYS}
              onChange={handleChipChange}
              selectedMediaType={completedChip}
              testIDPrefix="library-downloads"
              types={COMPLETED_DOWNLOADS_CHIPS}
            />
          </View>
        ) : null}
      </View>
    ),
    [completedChip, handleChipChange, styles.chips, styles.sectionHeader]
  );

  const renderSectionFooter = useCallback(({ section }: { section: DownloadSection }) => {
    if (section.key !== 'completed' || section.data.length > 0) {
      return null;
    }
    return (
      <ListEmpty
        messageKey="features.download.empty_completed_filter"
        testID="library-downloads-completed-filter-empty"
      />
    );
  }, []);

  if (isLoading) {
    return (
      <View style={styles.screen} testID="library-downloads-screen">
        <View style={styles.content}>
          <ListLoading testID="library-downloads-loading" />
        </View>
      </View>
    );
  }

  if (errorKey !== null) {
    return (
      <View style={styles.screen} testID="library-downloads-screen">
        <View style={styles.content}>
          <ListError messageKey={errorKey} onRetry={reload} testID="library-downloads-error" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen} testID="library-downloads-screen">
      <SectionList
        contentContainerStyle={styles.content}
        keyExtractor={downloadKeyExtractor}
        ListEmptyComponent={listEmpty}
        ListFooterComponent={<BottomChromeScrollSpacer />}
        ListHeaderComponent={listHeader}
        onEndReached={handleEndReached}
        onEndReachedThreshold={LIST_END_REACHED_THRESHOLD}
        removeClippedSubviews={LIST_REMOVE_CLIPPED_SUBVIEWS}
        scrollIndicatorInsets={scrollIndicatorInsets}
        renderItem={renderRow}
        renderSectionFooter={renderSectionFooter}
        renderSectionHeader={renderSectionHeader}
        sections={sections}
        stickySectionHeadersEnabled={false}
      />
      <ConfirmDialog
        body={t('features.download.cancel_all_confirm_body')}
        cancelLabel={t('misc.cancel')}
        cancelTestID="library-downloads-cancel-all-cancel"
        confirmLabel={t('features.download.cancel_all')}
        confirmTestID="library-downloads-cancel-all-confirm"
        onCancel={() => {
          setCancelAllConfirmVisible(false);
        }}
        onConfirm={() => {
          setCancelAllConfirmVisible(false);
          void downloadManager.cancelAll();
        }}
        testID="library-downloads-cancel-all-dialog"
        title={t('features.download.cancel_all_confirm_title')}
        visible={cancelAllConfirmVisible}
      />
    </View>
  );
}
