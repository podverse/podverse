import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useMemo } from 'react';

import type { DTOClip } from '@podverse/helpers';
import type { ApiRequestService } from '@podverse/helpers-requests';

import { listResponseHasMore } from '../../../lib/pagination/pagedList';
import { clipToHomeRow } from '../../../lib/rows/homeRowMappers';
import type { ChannelBrowseStackParamList } from '../../../navigation';
import { buildClipDetailParams, CHANNEL_BROWSE_STACK_ROUTES } from '../../../navigation';
import type { HomeFeedRowData } from '../../home/homeFeedData';
import { HomeFeedRow } from '../../home/HomeFeedRow';
import type { QueueActionPosition } from '../../home/useHomeRowPlayback';
import { useHomeRowPlayback } from '../../home/useHomeRowPlayback';
import { PodcastSectionList } from './PodcastSectionList';
import type { PodcastSectionPaneProps } from './podcastSectionPane';
import type { PodcastSectionPage } from './usePodcastSectionRows';
import { usePodcastSectionRows } from './usePodcastSectionRows';

const clipRowKeyExtractor = (row: HomeFeedRowData): string => row.id;

/**
 * Clips listeners made from this podcast's episodes.
 *
 * Always offered, even when there are none: clips come from the audience rather than the publisher, so
 * an empty list is a true answer about this podcast rather than a feature it is missing.
 *
 * Both the order and the popularity window are the endpoint's to apply, so the chip row's choices go
 * out with the request. The window is only sent while the sort is by popularity, where it means
 * something.
 */
export function PodcastClipsSection({
  channelIdText,
  listHeader,
  onRefreshChannel,
  range,
  sort,
}: PodcastSectionPaneProps) {
  const { playbackNoticeKey, runPlayAction, runQueueAction } = useHomeRowPlayback();
  const navigation =
    useNavigation<NativeStackNavigationProp<ChannelBrowseStackParamList, 'PodcastDetail'>>();

  const fetchPage = useCallback(
    async (api: ApiRequestService, page: number): Promise<PodcastSectionPage<DTOClip>> => {
      const response = await api.reqClipGetManyByChannelPublic({
        idOrIdText: channelIdText,
        page,
        range: sort === 'top' ? range : null,
        sort,
      });

      return {
        hasMore: listResponseHasMore(response.meta, response.data.length),
        rows: response.data,
      };
    },
    [channelIdText, range, sort]
  );

  const {
    errorKey,
    hasMore,
    isInitialLoading,
    isLoadingMore,
    isRefreshing,
    loadMore,
    refresh,
    retry,
    rows,
  } = usePodcastSectionRows(fetchPage);

  const clipRows = useMemo<HomeFeedRowData[]>(
    () => rows.map((clip) => clipToHomeRow(clip, { showItemInfo: true })),
    [rows]
  );

  const handlePlayPress = useCallback(
    (clipRow: HomeFeedRowData) => {
      runPlayAction(clipRow, 'clips');
    },
    [runPlayAction]
  );

  const handleClipPress = useCallback(
    (clipRow: HomeFeedRowData) => {
      navigation.navigate(
        CHANNEL_BROWSE_STACK_ROUTES.ClipDetail,
        buildClipDetailParams({
          clipId: clipRow.id,
          episodeId: clipRow.parentItemIdText,
        })
      );
    },
    [navigation]
  );

  const handleQueuePress = useCallback(
    (clipRow: HomeFeedRowData, position: QueueActionPosition) => {
      runQueueAction(clipRow, 'clips', position);
    },
    [runQueueAction]
  );

  const handleRefresh = useCallback(() => {
    void onRefreshChannel();
    refresh();
  }, [onRefreshChannel, refresh]);

  const renderRow = useCallback(
    ({ index, row }: { index: number; row: HomeFeedRowData }) => (
      <HomeFeedRow
        mediaType="clips"
        onPlayPress={handlePlayPress}
        onPress={handleClipPress}
        onQueuePress={handleQueuePress}
        row={row}
        showChannelContext={false}
        showContextLine
        testID={`podcast-clip-row-${index}`}
      />
    ),
    [handleClipPress, handlePlayPress, handleQueuePress]
  );

  return (
    <PodcastSectionList
      emptyMessageKey="features.clip.no_clips_found"
      errorKey={errorKey}
      hasMore={hasMore}
      isInitialLoading={isInitialLoading}
      isLoadingMore={isLoadingMore}
      isRefreshing={isRefreshing}
      keyExtractor={clipRowKeyExtractor}
      listHeader={listHeader}
      noticeKey={playbackNoticeKey}
      onLoadMore={loadMore}
      onRefresh={handleRefresh}
      onRetry={retry}
      renderRow={renderRow}
      rows={clipRows}
      testID="podcast-detail-clip-list"
    />
  );
}
