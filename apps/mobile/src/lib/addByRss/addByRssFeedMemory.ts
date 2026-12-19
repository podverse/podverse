import type { AddByRSSMappedFeed } from '@podverse/parser-mapping';

import type { MobileAddByRSSFeedRecord } from '../../prefs/addByRSSFeeds';

export type AddByRssFeedMemory = {
  feed: MobileAddByRSSFeedRecord;
  mappedFeed: AddByRSSMappedFeed | null;
};

const memory = new Map<string, AddByRssFeedMemory>();

export const rememberAddByRssFeedMemory = (entry: AddByRssFeedMemory): void => {
  const idText = entry.feed.idText.trim();
  if (idText.length === 0) {
    return;
  }
  memory.set(idText, entry);
};

export const getAddByRssFeedMemory = (feedIdText: string): AddByRssFeedMemory | null => {
  return memory.get(feedIdText) ?? null;
};

export const resetAddByRssFeedMemoryForTests = (): void => {
  memory.clear();
};
