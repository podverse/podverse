import type { ImageRef, ImageSource } from 'expo-image';
import { Image } from 'expo-image';
import { memo, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { GestureResponderEvent, ImageStyle, StyleProp, ViewStyle } from 'react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import placeholderArtwork from '../../../assets/images/placeholder-image.png';
import { isMobilePerfNoImagesFromEnv } from '../../config/perfNoImagesEnv';
import { useAddByRssArtworkHeaders } from '../../hooks/useAddByRssArtworkHeaders';
import {
  advanceCoverAttempt,
  coverImagePhase,
  normalizeArtworkUrls,
} from '../../lib/content/coverImageDisplay';
import { resolveE2eMediaUrl } from '../../lib/e2e/resolveE2eMediaUrl';
import { perfCount, perfMark } from '../../lib/perf/perfSpans';
import { isShareSheetPassthroughWindow } from '../../lib/share/shareSheetPassthrough';
import { navigateToImageViewerScreen } from '../../navigation';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import type { CoverImageTapPoint } from './coverImageTap';
import { isDeliberateCoverImageTap } from './coverImageTap';
import { useCoverThumbnail } from './useCoverThumbnail';

const skipRemoteImages = isMobilePerfNoImagesFromEnv();

/**
 * Missing-artwork bitmap, the same file web serves as `/images/placeholder-image.png`.
 * Painted only after the slot is finished and has no image, or every URL has failed.
 */
const placeholderSource = typeof placeholderArtwork === 'number' ? placeholderArtwork : null;

const createStyles = ({ styles: themeStyles }: ThemedStylesTheme) =>
  StyleSheet.create({
    placeholderFrame: {
      borderColor: themeStyles.border.borderColor,
      borderWidth: 1,
      overflow: 'hidden',
    },
    placeholderPlain: {
      borderWidth: 0,
    },
    viewerHit: {
      overflow: 'hidden',
    },
  });

/**
 * Sizing lands on the artwork itself or, when there is no URI, on the fallback frame that stands
 * in for it, so it has to satisfy both an `Image` and a `View`.
 */
type CoverImageStyle = ImageStyle & ViewStyle;

type ArtworkAttempt = {
  index: number;
  key: string;
  shownUrl: string | null;
};

type RejectedArtwork = {
  authMode: 'auth' | 'plain';
  url: string;
};

export type CoverImageProps = {
  uri: string | null | undefined;
  /**
   * Ordered URLs to try. The first is the file to show as soon as it loads. Later files replace
   * it only when `trySharperUrls` is set; otherwise they are fallbacks after a failure.
   * When omitted, the slot uses `uri` alone.
   */
  uris?: readonly (string | null | undefined)[];
  /**
   * The parent may still learn a URL. An empty slot stays blank instead of the placeholder.
   */
  pending?: boolean;
  /**
   * After a URL loads, request the next one and swap only when that file loads. A failure of the
   * later file leaves the loaded one up. Detail headers use this for a larger copy of the same
   * picture. Leave it off when the next URL is a different picture.
   */
  trySharperUrls?: boolean;
  /**
   * With `trySharperUrls`, a success walks only while the next URL is still inside this leading
   * prefix. Later URLs load after a failure. Omit to sharpen the whole list.
   */
  sharpenCount?: number;
  /**
   * Largest-original URL for the full-screen viewer. When omitted, the viewer uses the file on
   * screen.
   */
  viewerUri?: string | null;
  accessibilityLabel?: string;
  /**
   * When true (default) and a URL is set, a stationary tap opens the full-screen image viewer.
   * A press that moves (scroll or drag) does not. Set false when this image sits inside a
   * pressable row, cell, or header. The placeholder bitmap never opens the viewer.
   */
  opensViewer?: boolean;
  /**
   * Displayed edge in points, for list and grid artwork. On iOS the cover shows a thumbnail
   * decoded off the main thread at this size (`useCoverThumbnail`); elsewhere it is passed to
   * expo-image as the source width/height. Omit on full-size surfaces.
   */
  decodeEdge?: number;
  /**
   * Request headers for the artwork fetch — the `Authorization` of a protected add-by-RSS feed,
   * from `useAddByRssArtworkHeaders`. A failure without headers does not stick once they arrive.
   * When `addByRssFeedUrl` is set, headers for the URL in flight replace these.
   */
  headers?: Record<string, string>;
  /**
   * Feed URL for that same artwork. The image viewer resolves its own headers from this URL.
   * Set it wherever `headers` is set. Never put the header value on the route.
   */
  addByRssFeedUrl?: string | null;
  style?: StyleProp<CoverImageStyle>;
  testID?: string;
  /**
   * How the bitmap sits in the square. `cover` fills the square. `contain` keeps the
   * picture's aspect ratio inside it. Person portraits pass `contain`.
   */
  contentFit?: 'contain' | 'cover';
  /**
   * The missing-art frame draws a hairline. Person portraits turn it off so the placeholder
   * sits in the same square with no stroke.
   */
  frameBorder?: boolean;
  /** Called when the URL in flight fails. The placeholder shows only after every URL fails. */
  onLoadError?: () => void;
  /**
   * Keep the bitmap already on screen when the URL list changes, until the next file loads.
   * Detail headers use this so a list image can upgrade to a larger file without a blank
   * frame. List rows leave it off: a recycled row must not keep the previous item's art.
   */
  holdPrevious?: boolean;
};

/**
 * Warm the memory+disk cache for a list-size artwork URL. Fire-and-forget — never await before
 * navigate. Safe to call with null/empty.
 */
export const prefetchCoverImage = (uri: string | null | undefined): void => {
  if (uri === null || uri === undefined || uri.length === 0) {
    return;
  }
  void Image.prefetch(resolveE2eMediaUrl(uri));
};

const artworkUrlKey = (
  uris: readonly (string | null | undefined)[] | undefined,
  uri: string | null | undefined
): string => {
  if (uris !== undefined) {
    return uris.map((url) => (url === null || url === undefined ? '' : url)).join('\n');
  }
  return uri ?? '';
};

// Only a new largest edge is marked, which keeps the timeline small; the counter counts every load.
let largestLoggedImageEdge = 0;

const noteImageLoad = (width: number, height: number): void => {
  perfCount('image.load');
  const maxEdge = Math.max(width, height);
  if (!Number.isFinite(maxEdge) || maxEdge <= largestLoggedImageEdge) {
    return;
  }
  largestLoggedImageEdge = maxEdge;
  perfMark('image.load', `maxEdge=${maxEdge}`);
};

/**
 * Square cover / artwork. Podcast, episode, and album art stay square — do not pass a
 * `borderRadius` unless a specific surface (for example a circular avatar) needs one.
 * Standalone art opens the image viewer on a stationary tap; pass `opensViewer={false}` when the
 * parent is the control. A dismiss tap from the system share sheet does not open the viewer.
 *
 * Uses expo-image with memory+disk cache so a list decode can be reused on a compact header
 * without a second network round-trip. The slot stays blank while a URL is loading or may still
 * be learned. The bundled placeholder is the last resort.
 */
export const CoverImage = memo(function CoverImage({
  accessibilityLabel,
  addByRssFeedUrl,
  contentFit = 'cover',
  decodeEdge,
  frameBorder = true,
  headers,
  holdPrevious = false,
  opensViewer = true,
  onLoadError,
  pending = false,
  sharpenCount,
  style,
  testID,
  trySharperUrls = false,
  uri,
  uris: orderedUris,
  viewerUri,
}: CoverImageProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const urlsKey = `${skipRemoteImages ? 'skip' : 'live'}\n${artworkUrlKey(orderedUris, uri)}`;
  const [attempt, setAttempt] = useState<ArtworkAttempt>({
    index: 0,
    key: urlsKey,
    shownUrl: null,
  });
  const [rejected, setRejected] = useState<RejectedArtwork | null>(null);
  const tapStartRef = useRef<CoverImageTapPoint | null>(null);
  const tapMovedRef = useRef(false);

  let current = attempt;
  if (attempt.key !== urlsKey) {
    const shownStill =
      attempt.shownUrl !== null &&
      (holdPrevious || orderedStillHas(orderedUris, uri, attempt.shownUrl));
    const shownUrl = shownStill ? attempt.shownUrl : null;
    const nextUrls = resolvedArtworkUrls(orderedUris, uri);
    const shownIndex = shownUrl !== null ? nextUrls.indexOf(shownUrl) : -1;
    const nextIndex =
      shownIndex >= 0
        ? advanceCoverAttempt({
            event: 'load',
            index: shownIndex,
            sharpenCount,
            trySharperUrls,
            urlCount: nextUrls.length,
          })
        : 0;
    current = { index: nextIndex, key: urlsKey, shownUrl };
    setAttempt(current);
  }

  const urlsRef = useRef<string[]>([]);
  urlsRef.current = resolvedArtworkUrls(orderedUris, uri);

  const phase = coverImagePhase({
    attemptIndex: current.index,
    pending: skipRemoteImages ? false : pending,
    shownUrl: current.shownUrl,
    urls: urlsRef.current,
  });
  const inFlightUrl = phase.kind === 'image' && phase.url !== current.shownUrl ? phase.url : null;
  const thumbUri =
    current.shownUrl === null ? inFlightUrl : inFlightUrl === null ? current.shownUrl : null;
  const thumbnail = useCoverThumbnail(thumbUri, decodeEdge);
  const headerUri = inFlightUrl ?? (phase.kind === 'image' ? phase.shownUrl : null);
  const hookedHeaders = useAddByRssArtworkHeaders(addByRssFeedUrl ?? null, headerUri);
  const requestHeaders = hookedHeaders !== undefined ? hookedHeaders : headers;
  const authMode = requestHeaders !== undefined ? 'auth' : 'plain';

  useEffect(() => {
    if (!trySharperUrls) {
      return;
    }
    const urls = urlsRef.current;
    const limit = sharpenCount ?? urls.length;
    for (const url of urls.slice(1, limit)) {
      prefetchCoverImage(url);
    }
  }, [sharpenCount, trySharperUrls, urlsKey]);

  useEffect(() => {
    if (thumbnail.status !== 'failed' || inFlightUrl === null || thumbUri !== inFlightUrl) {
      return;
    }
    const failedUrl = inFlightUrl;
    setAttempt((prev) => {
      const live = urlsRef.current;
      if (prev.index >= live.length || live[prev.index] !== failedUrl) {
        return prev;
      }
      return {
        ...prev,
        index: advanceCoverAttempt({
          event: 'error',
          index: prev.index,
          sharpenCount,
          trySharperUrls,
          urlCount: live.length,
        }),
      };
    });
  }, [inFlightUrl, sharpenCount, thumbUri, thumbnail.status, trySharperUrls]);

  useEffect(() => {
    if (rejected === null || inFlightUrl === null || rejected.url !== inFlightUrl) {
      return;
    }
    if (rejected.authMode !== authMode) {
      setRejected(null);
      return;
    }
    const failedUrl = inFlightUrl;
    setRejected(null);
    setAttempt((prev) => {
      const live = urlsRef.current;
      if (prev.index >= live.length || live[prev.index] !== failedUrl) {
        return prev;
      }
      return {
        ...prev,
        index: advanceCoverAttempt({
          event: 'error',
          index: prev.index,
          sharpenCount,
          trySharperUrls,
          urlCount: live.length,
        }),
      };
    });
  }, [authMode, inFlightUrl, rejected, sharpenCount, trySharperUrls]);

  const pointFromEvent = (event: GestureResponderEvent): CoverImageTapPoint => {
    return { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
  };

  const resolvedLabel = accessibilityLabel ?? t('media.image');
  const visibleUrl = phase.kind === 'image' ? (current.shownUrl ?? phase.url) : null;
  const resolvedViewerUri =
    viewerUri !== null && viewerUri !== undefined && viewerUri.length > 0
      ? resolveE2eMediaUrl(viewerUri)
      : visibleUrl;
  const upgrading = inFlightUrl !== null && current.shownUrl !== null;

  const openViewer = () => {
    if (resolvedViewerUri === null) {
      return;
    }
    const feedUrl =
      addByRssFeedUrl !== null && addByRssFeedUrl !== undefined && addByRssFeedUrl.length > 0
        ? addByRssFeedUrl
        : undefined;
    navigateToImageViewerScreen(
      feedUrl === undefined
        ? { accessibilityLabel: resolvedLabel, uri: resolvedViewerUri }
        : { accessibilityLabel: resolvedLabel, addByRssFeedUrl: feedUrl, uri: resolvedViewerUri }
    );
  };

  const thumbBlocking =
    phase.kind === 'image' &&
    current.shownUrl === null &&
    thumbUri !== null &&
    (thumbnail.status === 'loading' || thumbnail.status === 'failed');

  if (phase.kind === 'placeholder' || phase.kind === 'blank' || thumbBlocking) {
    const showBitmap = phase.kind === 'placeholder';
    return (
      <View
        accessibilityElementsHidden={!opensViewer || !showBitmap}
        accessibilityLabel={opensViewer && showBitmap ? resolvedLabel : undefined}
        accessibilityRole={opensViewer && showBitmap ? 'image' : undefined}
        importantForAccessibility={opensViewer && showBitmap ? 'yes' : 'no'}
        style={[
          showBitmap ? styles.placeholderFrame : null,
          showBitmap && !frameBorder ? styles.placeholderPlain : null,
          style,
        ]}
        testID={testID}
      >
        {showBitmap ? (
          <Image
            accessibilityElementsHidden
            accessibilityIgnoresInvertColors
            contentFit="contain"
            importantForAccessibility="no"
            source={placeholderSource}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
      </View>
    );
  }

  let imageSource: ImageRef | ImageSource | null = null;
  if (thumbnail.status === 'ready' && current.shownUrl === null) {
    imageSource = thumbnail.ref;
  } else if (
    thumbnail.status === 'ready' &&
    inFlightUrl === null &&
    thumbUri === current.shownUrl
  ) {
    imageSource = thumbnail.ref;
  } else if (inFlightUrl !== null && current.shownUrl === null) {
    imageSource = imageRequestSource(inFlightUrl, requestHeaders, decodeEdge);
  } else if (upgrading && inFlightUrl !== null) {
    imageSource = { headers: requestHeaders, uri: inFlightUrl };
  } else if (current.shownUrl !== null) {
    imageSource = imageRequestSource(current.shownUrl, requestHeaders, undefined);
  }

  if (imageSource === null) {
    return <View style={style} testID={testID} />;
  }
  const resolvedSource = imageSource;

  const image = (imageStyle: StyleProp<CoverImageStyle>) => (
    <Image
      accessibilityElementsHidden
      accessibilityIgnoresInvertColors
      allowDownscaling
      cachePolicy="memory-disk"
      contentFit={contentFit}
      importantForAccessibility="no"
      onError={() => {
        if (inFlightUrl === null) {
          return;
        }
        onLoadError?.();
        setRejected({ authMode, url: inFlightUrl });
      }}
      onLoad={(event) => {
        noteImageLoad(event.source.width, event.source.height);
        const loaded = inFlightUrl ?? current.shownUrl;
        if (loaded === null) {
          return;
        }
        setAttempt((prev) => {
          const live = urlsRef.current;
          const atLoaded = prev.index < live.length && live[prev.index] === loaded;
          const nextIndex = atLoaded
            ? advanceCoverAttempt({
                event: 'load',
                index: prev.index,
                sharpenCount,
                trySharperUrls,
                urlCount: live.length,
              })
            : prev.index;
          if (prev.shownUrl === loaded && prev.index === nextIndex) {
            return prev;
          }
          return { ...prev, index: nextIndex, shownUrl: loaded };
        });
      }}
      key={`${inFlightUrl ?? visibleUrl ?? 'cover'}\n${authMode}`}
      placeholder={upgrading && current.shownUrl !== null ? { uri: current.shownUrl } : undefined}
      recyclingKey={holdPrevious || trySharperUrls ? 'detail-cover' : (visibleUrl ?? 'cover')}
      source={resolvedSource}
      style={imageStyle}
      testID={opensViewer ? undefined : testID}
      transition={0}
    />
  );

  if (!opensViewer) {
    return image(style);
  }

  return (
    <Pressable
      accessibilityHint={t('media.view_full_image')}
      accessibilityLabel={resolvedLabel}
      accessibilityRole="button"
      onPress={(event) => {
        if (isShareSheetPassthroughWindow()) {
          return;
        }
        const stayedPut =
          !tapMovedRef.current &&
          isDeliberateCoverImageTap(tapStartRef.current, pointFromEvent(event));
        if (!stayedPut) {
          return;
        }
        openViewer();
      }}
      onPressIn={(event) => {
        tapStartRef.current = pointFromEvent(event);
        tapMovedRef.current = false;
      }}
      onTouchMove={(event) => {
        if (!isDeliberateCoverImageTap(tapStartRef.current, pointFromEvent(event))) {
          tapMovedRef.current = true;
        }
      }}
      style={[styles.viewerHit, style]}
      testID={testID}
    >
      {image(StyleSheet.absoluteFill)}
    </Pressable>
  );
});

const resolvedArtworkUrls = (
  orderedUris: readonly (string | null | undefined)[] | undefined,
  uri: string | null | undefined
): string[] => {
  if (skipRemoteImages) {
    return [];
  }
  const source = orderedUris !== undefined ? orderedUris : [uri];
  return normalizeArtworkUrls(source).map((url) => resolveE2eMediaUrl(url));
};

const orderedStillHas = (
  orderedUris: readonly (string | null | undefined)[] | undefined,
  uri: string | null | undefined,
  shownUrl: string
): boolean => {
  return resolvedArtworkUrls(orderedUris, uri).includes(shownUrl);
};

const imageRequestSource = (
  url: string,
  headers: Record<string, string> | undefined,
  decodeEdge: number | undefined
): ImageSource => {
  if (decodeEdge !== undefined && Number.isFinite(decodeEdge) && decodeEdge > 0) {
    return { headers, height: decodeEdge, uri: url, width: decodeEdge };
  }
  return { headers, uri: url };
};
