import { Image } from 'expo-image';

import { getItemCanShowBoostAction } from '../lib/itemBoostActionChrome';

export type TrackDetailRouteParams = {
  trackId: string;
  previewCanShowBoostAction?: boolean;
  previewImageUrl?: string | null;
  previewTitle?: string;
};

export type BuildTrackDetailParamsInput = {
  trackId: string;
  previewCanShowBoostAction?: boolean;
  previewImageUrl?: string | null;
  previewTitle?: string | null;
};

/**
 * Build TrackDetail navigate params. Callers that already painted a row pass the same list-size
 * image URL and title so CoverImage can reuse the disk cache on first paint. The Boost preview
 * comes from the source or the item cache so the header can paint on the first frame.
 *
 * Fire-and-forget prefetches the preview image — never awaits before navigate.
 */
export const buildTrackDetailParams = (
  input: BuildTrackDetailParamsInput
): TrackDetailRouteParams => {
  const params: TrackDetailRouteParams = {
    trackId: input.trackId,
  };

  const title =
    input.previewTitle !== null &&
    input.previewTitle !== undefined &&
    input.previewTitle.trim().length > 0
      ? input.previewTitle.trim()
      : undefined;
  if (title !== undefined) {
    params.previewTitle = title;
  }

  if (input.previewImageUrl !== undefined) {
    const image =
      input.previewImageUrl !== null && input.previewImageUrl.trim().length > 0
        ? input.previewImageUrl.trim()
        : null;
    params.previewImageUrl = image;
    if (image !== null) {
      void Image.prefetch(image);
    }
  }

  const canShowBoostAction =
    input.previewCanShowBoostAction ?? getItemCanShowBoostAction(input.trackId) ?? undefined;
  if (canShowBoostAction !== undefined) {
    params.previewCanShowBoostAction = canShowBoostAction;
  }

  return params;
};
