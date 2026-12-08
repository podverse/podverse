import { useEffect, useState } from 'react';
import type { ImageStyle, StyleProp, ViewStyle } from 'react-native';

import type { DTOItemChapter } from '@podverse/helpers/dto';
import { toNonEmptyTrimmedString } from '@podverse/helpers/guards';
import type { PlaybackTarget } from '@podverse/playback-core';

import { useAddByRssArtworkHeaders } from '../../hooks/useAddByRssArtworkHeaders';
import { withCanonicalAddByRssFeedUrl } from '../../lib/addByRss/resourceData';
import type { PlayerArtworkRole } from '../../lib/playback/playerArtworkUrls';
import {
  playerArtworkRetryKey,
  playerArtworkUrlsForTarget,
} from '../../lib/playback/playerArtworkUrls';
import { addByRssFeedUrlForTarget } from '../../playback/addByRssMediaAuth';
import type { PlaybackNowPlaying } from '../../playback/PlaybackProvider';
import { CoverImage } from '../primitives/CoverImage';

type CoverStyle = StyleProp<ImageStyle & ViewStyle>;

type PlayerArtworkProps = {
  accessibilityLabel: string;
  activeChapter: DTOItemChapter | null;
  chapters: readonly DTOItemChapter[];
  nowPlaying: PlaybackNowPlaying;
  opensViewer: boolean;
  role: PlayerArtworkRole;
  style?: CoverStyle;
  target: PlaybackTarget | null;
  testID?: string;
};

const fallbackUrls = (nowPlaying: PlaybackNowPlaying, role: PlayerArtworkRole): string[] => {
  const url =
    role === 'hero' ? (nowPlaying.viewerImageUrl ?? nowPlaying.imageUrl) : nowPlaying.imageUrl;
  return url !== null && url.length > 0 ? [url] : [];
};

/** Feed URL for player artwork headers. Looks up a local feed when the payload has no feed URL. */
const usePlayerAddByRssFeedUrl = (target: PlaybackTarget | null): string | null => {
  const inline =
    target !== null && target.kind === 'add-by-rss'
      ? toNonEmptyTrimmedString(withCanonicalAddByRssFeedUrl(target.resourceData).feed_url)
      : null;
  const [lookedUp, setLookedUp] = useState<string | null>(null);

  useEffect(() => {
    if (inline !== null || target === null || target.kind !== 'add-by-rss') {
      setLookedUp(null);
      return;
    }
    let active = true;
    void addByRssFeedUrlForTarget(target).then((url) => {
      if (active) {
        setLookedUp(url);
      }
    });
    return () => {
      active = false;
    };
  }, [inline, target]);

  return inline ?? lookedUp;
};

type ArtworkAttemptProps = {
  accessibilityLabel: string;
  feedUrl: string | null;
  opensViewer: boolean;
  style?: CoverStyle;
  testID?: string;
  urls: readonly string[];
};

/**
 * Tries each URL in order. A failed load moves to the next. The placeholder waits until all fail.
 */
function ArtworkAttempt({
  accessibilityLabel,
  feedUrl,
  opensViewer,
  style,
  testID,
  urls,
}: ArtworkAttemptProps) {
  const uri = urls[0] ?? null;
  const headers = useAddByRssArtworkHeaders(feedUrl, uri);

  return (
    <CoverImage
      accessibilityLabel={accessibilityLabel}
      addByRssFeedUrl={feedUrl}
      headers={headers}
      opensViewer={opensViewer}
      style={style}
      testID={testID}
      uri={uri}
      uris={urls}
    />
  );
}

/**
 * Mini-player and full-player cover. Walks the chapter image, then the episode image, then the
 * show image. The slot stays blank until one loads. The placeholder shows after every URL fails.
 * Changing the playing item or chapter starts over, including when the next item uses the same
 * show image.
 */
export function PlayerArtwork({
  accessibilityLabel,
  activeChapter,
  chapters,
  nowPlaying,
  opensViewer,
  role,
  style,
  target,
  testID,
}: PlayerArtworkProps) {
  const urls =
    target === null
      ? fallbackUrls(nowPlaying, role)
      : playerArtworkUrlsForTarget({ activeChapter, chapters, role, target });
  const feedUrl = usePlayerAddByRssFeedUrl(target);
  const attemptKey = `${target === null ? 'none' : playerArtworkRetryKey(target)}\n${urls.join(
    '\n'
  )}`;

  return (
    <ArtworkAttempt
      key={attemptKey}
      accessibilityLabel={accessibilityLabel}
      feedUrl={feedUrl}
      opensViewer={opensViewer}
      style={style}
      testID={testID}
      urls={urls}
    />
  );
}
