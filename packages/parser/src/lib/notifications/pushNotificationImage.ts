// Minimum acceptable image size for notifications (in pixels)
const NOTIFICATION_IMAGE_MIN_SIZE = 200;
// Ideal image size for notifications - not too large to waste bandwidth
const NOTIFICATION_IMAGE_IDEAL_SIZE = 512;

const PUSH_COMPATIBLE_EXTENSION = /\.(?:jpe?g|png|gif)$/i;

export type PushImageCandidate = {
  url: string;
  image_width_size?: number | null;
  is_resized?: boolean;
};

/**
 * Selects the best image from a list based on notification requirements.
 * Prefers images above minimum size, closest to ideal size.
 * Falls back to largest available if none meet minimum.
 */
export function selectBestImage<T extends { url: string; image_width_size?: number | null }>(
  images: readonly T[]
): string | null {
  if (!images || images.length === 0) {
    return null;
  }

  const adequateImages = images.filter(
    (img) => (img.image_width_size || 0) >= NOTIFICATION_IMAGE_MIN_SIZE
  );

  if (adequateImages.length > 0) {
    const sortedByIdeal = [...adequateImages].sort((a, b) => {
      const diffA = Math.abs((a.image_width_size || 0) - NOTIFICATION_IMAGE_IDEAL_SIZE);
      const diffB = Math.abs((b.image_width_size || 0) - NOTIFICATION_IMAGE_IDEAL_SIZE);
      if (diffA === diffB) {
        return (b.image_width_size || 0) - (a.image_width_size || 0);
      }
      return diffA - diffB;
    });
    const bestIdeal = sortedByIdeal[0];
    return bestIdeal?.url ?? null;
  }

  const sortedBySize = [...images].sort(
    (a, b) => (b.image_width_size || 0) - (a.image_width_size || 0)
  );
  const largest = sortedBySize[0];
  return largest?.url ?? null;
}

/**
 * A shrunk JPEG, PNG, or GIF. iOS notification attachments do not display WebP, and an origin
 * URL can answer with a different format than its path suggests.
 */
export function isPushCompatibleShrunkImage(image: PushImageCandidate): boolean {
  if (image.is_resized !== true) {
    return false;
  }
  const trimmed = image.url.trim();
  if (trimmed === '') {
    return false;
  }
  const path = trimmed.split(/[?#]/)[0] ?? trimmed;
  return PUSH_COMPATIBLE_EXTENSION.test(path);
}

/**
 * Push artwork is a shrunk item image, then a shrunk channel image. When neither exists in a
 * format a notification can attach, the sender uses the app icon.
 */
export function selectPushNotificationImageUrl(
  itemImages: readonly PushImageCandidate[] | null | undefined,
  channelImages: readonly PushImageCandidate[] | null | undefined
): string | null {
  const itemUrl = selectBestImage((itemImages ?? []).filter(isPushCompatibleShrunkImage));
  if (itemUrl !== null) {
    return itemUrl;
  }
  return selectBestImage((channelImages ?? []).filter(isPushCompatibleShrunkImage));
}
