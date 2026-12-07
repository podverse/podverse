import type { ImageRef, ImageSource } from 'expo-image';
import { Image } from 'expo-image';
import { memo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { GestureResponderEvent, ImageStyle, StyleProp, ViewStyle } from 'react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import placeholderArtwork from '../../../assets/images/placeholder-image.png';
import { isMobilePerfNoImagesFromEnv } from '../../config/perfNoImagesEnv';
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
 * Shown when there is no URI or the remote file fails. Not painted behind a URI that is
 * already set — that would flash this icon while a known cover decodes.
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

export type CoverImageProps = {
  uri: string | null | undefined;
  /**
   * Largest-original URL for the full-screen viewer. When omitted, the viewer uses `uri`.
   */
  viewerUri?: string | null;
  accessibilityLabel?: string;
  /**
   * When true (default) and `uri` is set, a stationary tap opens the full-screen image viewer.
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
  /** Called when this URI fails to load. The placeholder still shows until `uri` changes. */
  onLoadError?: () => void;
  /**
   * Keep the bitmap already on screen when `uri` changes, until the next file loads.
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
 * without a second network round-trip. A missing or failed URI shows the bundled placeholder.
 */
export const CoverImage = memo(function CoverImage({
  accessibilityLabel,
  addByRssFeedUrl,
  contentFit = 'cover',
  decodeEdge,
  frameBorder = true,
  headers,
  opensViewer = true,
  holdPrevious = false,
  onLoadError,
  style,
  testID,
  uri,
  viewerUri,
}: CoverImageProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const [shownUri, setShownUri] = useState<string | null>(null);
  const tapStartRef = useRef<CoverImageTapPoint | null>(null);
  const tapMovedRef = useRef(false);

  const pointFromEvent = (event: GestureResponderEvent): CoverImageTapPoint => {
    return { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
  };

  const resolvedLabel = accessibilityLabel ?? t('media.image');
  const displayUri =
    skipRemoteImages || uri === null || uri === undefined || uri.length === 0
      ? null
      : resolveE2eMediaUrl(uri);
  const thumbnail = useCoverThumbnail(displayUri, decodeEdge);
  const failureKey =
    displayUri !== null && headers !== undefined ? `${displayUri}\u0000auth` : displayUri;
  const resolvedViewerUri =
    viewerUri !== null && viewerUri !== undefined && viewerUri.length > 0
      ? resolveE2eMediaUrl(viewerUri)
      : displayUri;
  const heldUri = holdPrevious && shownUri !== null && shownUri !== displayUri ? shownUri : null;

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

  if (displayUri === null || failedUri === failureKey || thumbnail.status === 'failed') {
    return (
      <View
        accessibilityElementsHidden={!opensViewer}
        accessibilityLabel={opensViewer ? resolvedLabel : undefined}
        accessibilityRole={opensViewer ? 'image' : undefined}
        importantForAccessibility={opensViewer ? 'yes' : 'no'}
        style={[styles.placeholderFrame, frameBorder ? null : styles.placeholderPlain, style]}
        testID={testID}
      >
        <Image
          accessibilityElementsHidden
          accessibilityIgnoresInvertColors
          contentFit="contain"
          importantForAccessibility="no"
          source={placeholderSource}
          style={StyleSheet.absoluteFill}
        />
      </View>
    );
  }

  // Artwork inside a parent Pressable (row / grid cell) is decorative: the parent owns the
  // accessible name. Standalone covers hide the Image too — the outer Pressable speaks for it.
  // No placeholder behind a known URI — that flashes the fallback icon while the bitmap paints
  // (worse on slow Android decode).
  let imageSource: ImageRef | ImageSource | null = { headers, uri: displayUri };
  if (thumbnail.status === 'ready') {
    imageSource = thumbnail.ref;
  } else if (thumbnail.status === 'loading') {
    imageSource = null;
  } else if (decodeEdge !== undefined && Number.isFinite(decodeEdge) && decodeEdge > 0) {
    imageSource = { headers, height: decodeEdge, uri: displayUri, width: decodeEdge };
  }

  const image = (imageStyle: StyleProp<CoverImageStyle>) => (
    <Image
      accessibilityElementsHidden
      accessibilityIgnoresInvertColors
      allowDownscaling
      cachePolicy="memory-disk"
      contentFit={contentFit}
      importantForAccessibility="no"
      onError={() => {
        onLoadError?.();
        setFailedUri(failureKey);
      }}
      onLoad={(event) => {
        noteImageLoad(event.source.width, event.source.height);
        if (holdPrevious && displayUri !== null) {
          setShownUri((current) => (current === displayUri ? current : displayUri));
        }
      }}
      placeholder={heldUri !== null ? { uri: heldUri } : undefined}
      recyclingKey={holdPrevious ? 'detail-cover' : displayUri}
      source={imageSource}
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
