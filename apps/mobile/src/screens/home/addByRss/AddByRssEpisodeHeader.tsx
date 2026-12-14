import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { itemDetailDateLabel, ItemDetailHeader } from '../../../components/content';
import { useQueueResourceCompleted } from '../../../data/useQueueResourceCompleted';
import { useQueueResourceProgress } from '../../../data/useQueueResourceProgress';
import { useAddByRssArtworkHeaders } from '../../../hooks/useAddByRssArtworkHeaders';
import { itemDetailArtwork, itemDetailArtworkUri } from '../../../lib/content/itemDetailArtworkUri';
import {
  formatFinishedTimeRemainingLabel,
  formatPlaybackDurationLabel,
} from '../../../lib/formatPlaybackDurationLabel';
import { itemDetailArtworkEdge } from '../../../theme/screenLayout';
import { useResponsive } from '../../../theme/useResponsive';
import type { AddByRssHomeEpisode } from '../addByRssHomeDetailData';
import type { QueueActionPosition } from '../useHomeRowPlayback';
import { useAddByRssDetailMoreActions } from './useAddByRssDetailMoreActions';

type AddByRssEpisodeHeaderProps = {
  channelTitle: string;
  episode: AddByRssHomeEpisode;
  feedUrl: string;
  onAddToPlaylistPress: () => void;
  onChannelPress: () => void;
  onMarkAsPlayedPress: () => void;
  onPlayPress: () => void;
  onQueuePress: (position: QueueActionPosition) => void;
};

/**
 * Identity and play bar for one Add by RSS episode.
 *
 * Artwork is the full-width header square. The More menu is Queue Next, Queue Last, Add to
 * Playlist, Mark as Played, and Download. Add by RSS pages are not shareable, so Share is not
 * offered.
 */
export function AddByRssEpisodeHeader({
  channelTitle,
  episode,
  feedUrl,
  onAddToPlaylistPress,
  onChannelPress,
  onMarkAsPlayedPress,
  onPlayPress,
  onQueuePress,
}: AddByRssEpisodeHeaderProps) {
  const { t, i18n } = useTranslation();
  const progressKey =
    episode.playbackMediaId.length > 0
      ? {
          idText: episode.playbackMediaId,
          kind: 'add_by_rss' as const,
          numericId: null,
        }
      : null;
  const completed = useQueueResourceCompleted(progressKey);
  const savedProgressRatio = useQueueResourceProgress(progressKey);
  const { isTablet, width } = useResponsive();
  const artworkEdge = itemDetailArtworkEdge(width, isTablet);
  const artwork = itemDetailArtwork(episode.itemBundle.images, null, artworkEdge, episode.imageUrl);
  const artworkUris = artwork.urls;
  const artworkUri = itemDetailArtworkUri(
    episode.itemBundle.images,
    null,
    artworkEdge,
    episode.imageUrl
  );
  const artworkHeaders = useAddByRssArtworkHeaders(feedUrl, artworkUri);

  const dateLabel = useMemo(
    () => itemDetailDateLabel(episode.itemBundle.item.pub_date, i18n.language),
    [episode.itemBundle.item.pub_date, i18n.language]
  );

  const durationLabel = completed
    ? formatFinishedTimeRemainingLabel(t)
    : episode.duration !== null && episode.duration !== undefined
      ? formatPlaybackDurationLabel(Number(episode.duration), t)
      : null;

  const moreActions = useAddByRssDetailMoreActions({
    downloadItem: episode.downloadItem,
    idSuffix: `-${episode.id}`,
    onAddToPlaylistPress,
    onMarkAsPlayedPress,
    onQueuePress,
  });

  return (
    <ItemDetailHeader
      artworkAddByRssFeedUrl={feedUrl}
      artworkHeaders={artworkHeaders}
      artworkSharpenCount={artwork.sharpenCount}
      artworkUri={artworkUris[0] ?? null}
      artworkUris={artworkUris}
      channelTitle={channelTitle}
      completed={completed}
      dateLabel={dateLabel}
      downloadItem={episode.downloadItem}
      durationLabel={durationLabel}
      mediaIdText={episode.id}
      playbackMediaId={episode.playbackMediaId}
      moreActions={moreActions}
      onChannelPress={onChannelPress}
      onPlayPress={onPlayPress}
      savedProgressRatio={savedProgressRatio}
      testIDPrefix="add-by-rss-episode-detail"
      title={episode.title}
      viewerUri={artworkUri}
    />
  );
}
