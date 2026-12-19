import { getClipEpisodeId } from '../lib/clipEpisodeMemory';
import { getItemCanShowBoostAction } from '../lib/itemBoostActionChrome';

/**
 * Params for opening Clip Detail. Boost targets the parent episode, so the first frame keys
 * on that episode id when a list row or a previous visit already knows it.
 */
export type ClipDetailRouteParams = {
  clipId: string;
  episodeId?: string;
  previewCanShowBoostAction?: boolean;
};

export type BuildClipDetailParamsInput = {
  clipId: string;
  episodeId?: string | null;
  previewCanShowBoostAction?: boolean;
};

const trimmedOrNull = (value: string | null | undefined): string | null => {
  if (value === undefined || value === null) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

/**
 * Build ClipDetail navigate params. The Boost preview comes from the source, the parent
 * episode cache, or a previous visit that remembered the clip's episode.
 */
export const buildClipDetailParams = (input: BuildClipDetailParamsInput): ClipDetailRouteParams => {
  const params: ClipDetailRouteParams = {
    clipId: input.clipId,
  };

  const episodeId = trimmedOrNull(input.episodeId) ?? getClipEpisodeId(input.clipId);
  if (episodeId === null) {
    return params;
  }

  params.episodeId = episodeId;
  const canShowBoostAction =
    input.previewCanShowBoostAction ?? getItemCanShowBoostAction(episodeId) ?? undefined;
  if (canShowBoostAction !== undefined) {
    params.previewCanShowBoostAction = canShowBoostAction;
  }

  return params;
};
