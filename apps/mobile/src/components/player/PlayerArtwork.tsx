import { useCallback, useEffect, useState } from 'react';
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

/** Feed URL for player artwork headers. Looks up a local feed when the payload has no `feed_url`. */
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

/** Tries each URL in order. A failed load moves to the next, then the placeholder. */
function ArtworkAttempt({
  accessibilityLabel,
  feedUrl,
  opensViewer,
  style,
  testID,
  urls,
}: ArtworkAttemptProps) {
  const [index, setIndex] = useState(0);
  const uri = urls[index] ?? null;
  const headers = useAddByRssArtworkHeaders(feedUrl, uri);
  const onLoadError = useCallback(() => {
    setIndex((current) => (current + 1 < urls.length ? current + 1 : current));
  }, [urls.length]);

  return (
    <CoverImage
      accessibilityLabel={accessibilityLabel}
      addByRssFeedUrl={feedUrl}
      headers={headers}
      onLoadError={onLoadError}
      opensViewer={opensViewer}
      style={style}
      testID={testID}
      uri={uri}
      viewerUri={uri}
    />
  );
}

/**
 * Mini-player and full-player cover. Walks the episode image, then the show image, then the
 * placeholder. A chapter image leads when one applies. Changing the playing item starts over,
 * including when the next item uses the same show image.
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
  const attemptKey = `${target === null ? 'none' : playerArtworkRetryKey(target)}\n${urls.join('\n')}`;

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
