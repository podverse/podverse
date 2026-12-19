import { isMusicMediumId } from '@podverse/helpers/medium';

import type { DownloadKind } from './downloadTypes';

type DownloadKindItem = {
  channel?: { medium_id?: number | null } | null;
};

/**
 * Podcast vs music for a download row. Album and artist mediums are music; everything else,
 * including a missing item, is podcast.
 */
export const downloadKindFromItem = (item: DownloadKindItem | null | undefined): DownloadKind => {
  const mediumId = item?.channel?.medium_id ?? null;
  return isMusicMediumId(mediumId) ? 'music' : 'podcast';
};

/** Add by RSS albums and artists are music. Podcast feeds stay podcast. */
export const downloadKindFromAddByRssResourceType = (
  resourceType: 'podcasts' | 'albums' | 'artists' | string
): DownloadKind => (resourceType === 'albums' || resourceType === 'artists' ? 'music' : 'podcast');
