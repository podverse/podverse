import { Image } from 'expo-image';

/**
 * Params for opening Episode Detail with the list image already on screen, so the header
 * can paint that image on the first frame.
 */
export type EpisodeDetailRouteParams = {
  episodeId: string;
  previewImageUrl?: string | null;
};

export type BuildEpisodeDetailParamsInput = {
  episodeId: string;
  previewImageUrl?: string | null;
};

/**
 * Build EpisodeDetail navigate params. Callers that already painted a row pass that row's
 * image URL so CoverImage can reuse the disk cache.
 *
 * Fire-and-forget prefetches the preview image — never awaits before navigate.
 */
export const buildEpisodeDetailParams = (
  input: BuildEpisodeDetailParamsInput
): EpisodeDetailRouteParams => {
  const params: EpisodeDetailRouteParams = {
    episodeId: input.episodeId,
  };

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

  return params;
};
