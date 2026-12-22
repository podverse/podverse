import type { AddByRSSResourceData } from '@podverse/helpers';
import { buildAddByRSSListContext, orderAddByRSSEpisodeIdTexts } from '@podverse/playback-core';

import type {
  AddByRSSListContextState,
  AddByRSSListSortOrder,
} from '../../contexts/AddByRSSListContext';
import { selectChannelOrderedLiveItems } from './channelLiveItems';
import {
  getAddByRSSItemByIdText,
  getAddByRSSLivestreamByIdText,
  getAllAddByRSSItems,
  getAllAddByRSSLivestreamItems,
} from './storage';
import type { AddByRSSItemIndexItem, AddByRSSLivestreamIndexItem } from './types';

/**
 * Resolves a synthetic list context from IndexedDB using the current Add-by-RSS item.
 * Used when list context was never set (e.g. after page reload with now-playing restored from server).
 * Returns null if the current item or channel cannot be determined or the item is not in the feed list.
 */
export async function resolveAddByRSSListContextFromCurrentItem(
  currentIdText: string,
  resourceData?: AddByRSSResourceData | null,
  sortOrder: AddByRSSListSortOrder = 'recent'
): Promise<AddByRSSListContextState | null> {
  let channelIdText: string | null = null;
  let isLivestream = false;

  const episodeItem = await getAddByRSSItemByIdText(currentIdText);
  if (episodeItem) {
    channelIdText = episodeItem.channelIdText ?? null;
    isLivestream = false;
  } else {
    const livestreamItem = await getAddByRSSLivestreamByIdText(currentIdText);
    if (livestreamItem) {
      channelIdText = livestreamItem.channelIdText ?? null;
      isLivestream = true;
    }
  }

  if (channelIdText === null && resourceData !== null && resourceData !== undefined) {
    const fromPayload = resourceData.channel_id_text;
    if (typeof fromPayload === 'string' && fromPayload.trim() !== '') {
      channelIdText = fromPayload.trim();
      isLivestream = false;
    }
  }

  if (channelIdText === null) {
    return null;
  }

  let orderedIdTexts: string[];

  if (isLivestream) {
    const all = await getAllAddByRSSLivestreamItems();
    const forChannel = all.filter(
      (item: AddByRSSLivestreamIndexItem) => item.channelIdText === channelIdText
    );
    // Livestreams follow the channel order; sortOrder orders episodes and tracks.
    orderedIdTexts = selectChannelOrderedLiveItems(forChannel).map((item) => item.idText);
  } else {
    const all = await getAllAddByRSSItems();
    const forChannel = all.filter(
      (item: AddByRSSItemIndexItem) => item.channelIdText === channelIdText
    );
    orderedIdTexts = orderAddByRSSEpisodeIdTexts(
      forChannel.map((item) => ({ idText: item.idText, pubDateMs: item.pubDateMs })),
      sortOrder
    );
  }

  return buildAddByRSSListContext({
    feedIdText: channelIdText,
    orderedIdTexts,
    currentIdText,
    sortOrder,
  });
}
