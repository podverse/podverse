import {
  ARTWORK_LIST_SIZE_FIND_TARGET,
  buildDTOChannelImageHeroLoadCandidates,
  buildDTOChannelImageLoadCandidates,
  buildDTOItemImageHeroLoadCandidates,
  mergeDTOItemThenChannelImageHeroCandidates,
} from '@podverse/helpers';

import { normalizeArtworkUrls } from './coverImageDisplay';

type ItemImages = Parameters<typeof mergeDTOItemThenChannelImageHeroCandidates>[0];
type ChannelImages = Parameters<typeof mergeDTOItemThenChannelImageHeroCandidates>[1];

export type ItemDetailArtwork = {
  /** Leading URLs that are one picture. A success may walk only inside this prefix. */
  sharpenCount: number;
  urls: string[];
};

/**
 * Header URLs in the order to try them, and how far a success may walk.
 * The list or preview file is first, then larger files of that same picture.
 * Channel files follow that prefix and load only when the item files fail.
 * With no item image, every URL is the channel picture.
 */
export function itemDetailArtwork(
  itemImages: ItemImages,
  channelImages: ChannelImages,
  edge: number,
  fallback: string | null
): ItemDetailArtwork {
  const itemHeroes = buildDTOItemImageHeroLoadCandidates(itemImages, edge, 'greater');
  const channelHeroes = buildDTOChannelImageHeroLoadCandidates(channelImages, edge, 'greater');
  const urls = normalizeArtworkUrls([fallback, ...itemHeroes, ...channelHeroes]);
  if (itemHeroes.length === 0) {
    return { sharpenCount: urls.length, urls };
  }

  const channelUrls = new Set(
    normalizeArtworkUrls([
      ...buildDTOChannelImageLoadCandidates(channelImages, ARTWORK_LIST_SIZE_FIND_TARGET, 'lesser'),
      ...buildDTOChannelImageLoadCandidates(channelImages, edge, 'lesser'),
      ...channelHeroes,
    ])
  );
  const itemUrls = new Set(normalizeArtworkUrls(itemHeroes));
  const trimmedFallback = fallback?.trim() ?? '';
  let sharpenCount = 0;
  for (const url of urls) {
    if (itemUrls.has(url)) {
      sharpenCount += 1;
      continue;
    }
    if (trimmedFallback.length > 0 && url === trimmedFallback && !channelUrls.has(url)) {
      sharpenCount += 1;
      continue;
    }
    break;
  }
  return { sharpenCount, urls };
}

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
  return itemDetailArtwork(itemImages, channelImages, edge, fallback).urls;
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
