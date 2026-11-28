'use client';

import { useCatalogLikesBatch } from './useCatalogLikesBatch';

export function useLikesClipBatch(clipIdTexts: string[]) {
  return useCatalogLikesBatch('clip', clipIdTexts);
}
