import { mergeDTOItemThenChannelImageHeroCandidates } from '@podverse/helpers';

import { normalizeArtworkUrls } from './coverImageDisplay';

type ItemImages = Parameters<typeof mergeDTOItemThenChannelImageHeroCandidates>[0];
type ChannelImages = Parameters<typeof mergeDTOItemThenChannelImageHeroCandidates>[1];

/**
 * Header URLs in the order to try them: the list or preview file already painted elsewhere,
 * then the larger hero files. Duplicates are dropped.
 */
export function itemDetailArtworkUrls(
  itemImages: ItemImages,
  channelImages: ChannelImages,
  edge: number,
  fallback: string | null
): string[] {
  const hero = mergeDTOItemThenChannelImageHeroCandidates(
    itemImages,
    channelImages,
    edge,
    'greater'
  );
  return normalizeArtworkUrls([fallback, ...hero]);
}

/**
 * Largest hero URL for the item-detail square, or the fallback when the item has no width
 * metadata (common for Add by RSS). The on-screen walk uses `itemDetailArtworkUrls` so the
 * already-painted file shows before this one.
 */
export function itemDetailArtworkUri(
  itemImages: ItemImages,
  channelImages: ChannelImages,
  edge: number,
  fallback: string | null
): string | null {
  return (
    mergeDTOItemThenChannelImageHeroCandidates(itemImages, channelImages, edge, 'greater')[0] ??
    fallback
  );
}
