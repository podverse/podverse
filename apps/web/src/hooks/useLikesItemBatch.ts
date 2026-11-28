'use client';

import { useCatalogLikesBatch } from './useCatalogLikesBatch';

export function useLikesItemBatch(itemIdTexts: string[]) {
  return useCatalogLikesBatch('item', itemIdTexts);
}
