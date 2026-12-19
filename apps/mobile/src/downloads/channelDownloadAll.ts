import type { DTOItem } from '@podverse/helpers/dto';

import { addByRssRepository } from '../data/repositories/addByRssRepository';
import { autoDownloadRepository } from '../data/repositories/autoDownloadRepository';
import { channelItemsRepository } from '../data/repositories/channelItemsRepository';
import { addByRssDownloadItem } from '../lib/addByRss/downloadItem';
import { readAutoDownloadGlobals } from '../prefs/downloadPrefs';
import { channelDownloadFormatStore } from './channelDownloadFormatStore';
import { isItemDownloadable } from './downloadEligibility';
import { downloadManager } from './downloadManager';

export type ChannelDownloadAllSkipCounts = {
  format_not_allowed: number;
  hls_playlist: number;
  livestream: number;
  no_enclosure: number;
  offline_mode: number;
  unsupported_source: number;
};

export type ChannelDownloadAllPlan = {
  downloadable: DTOItem[];
  skipped: ChannelDownloadAllSkipCounts;
};

const emptySkipCounts = (): ChannelDownloadAllSkipCounts => ({
  format_not_allowed: 0,
  hls_playlist: 0,
  livestream: 0,
  no_enclosure: 0,
  offline_mode: 0,
  unsupported_source: 0,
});

const loadAddByRssDownloadItems = async (channelIdText: string): Promise<DTOItem[]> => {
  const mapped = await addByRssRepository.getMappedFeedByUrl(channelIdText);
  if (mapped === null) {
    return [];
  }
  const items: DTOItem[] = [];
  mapped.items.forEach((itemBundle, index) => {
    const dto = addByRssDownloadItem(channelIdText, itemBundle, index);
    if (dto !== null) {
      items.push(dto);
    }
  });
  return items;
};

export const loadChannelDownloadItems = async (channelIdText: string): Promise<DTOItem[]> => {
  if (/^https?:\/\//i.test(channelIdText)) {
    return loadAddByRssDownloadItems(channelIdText);
  }
  const settings = await autoDownloadRepository.getByChannelIdText(channelIdText);
  if (settings?.source === 'add_by_rss') {
    return loadAddByRssDownloadItems(channelIdText);
  }
  return channelItemsRepository.listByChannel(channelIdText, { sort: 'recent' });
};

const bulkFormatForChannel = async (
  channelIdText: string
): Promise<{ preferred: 'audio' | 'video' }> => {
  const settings = await autoDownloadRepository.getByChannelIdText(channelIdText);
  if (settings !== null) {
    return { preferred: settings.resolved.preferredFormat };
  }
  const globals = await readAutoDownloadGlobals();
  return { preferred: globals.preferredFormat };
};

/** Download all uses the same format rules as auto-download and reports why items were skipped. */
export const planChannelDownloadAll = async (
  channelIdText: string
): Promise<ChannelDownloadAllPlan> => {
  const items = await loadChannelDownloadItems(channelIdText);
  const format = await bulkFormatForChannel(channelIdText);
  const remembered = channelDownloadFormatStore.get(channelIdText);
  const downloadable: DTOItem[] = [];
  const skipped = emptySkipCounts();
  for (const item of items) {
    const eligibility = isItemDownloadable(item, null, format, remembered);
    if (eligibility.ok) {
      downloadable.push(item);
      continue;
    }
    skipped[eligibility.reason] += 1;
  }
  return { downloadable, skipped };
};

export const enqueueChannelDownloadAll = async (
  channelIdText: string
): Promise<{ enqueued: number; skipped: ChannelDownloadAllSkipCounts }> => {
  const plan = await planChannelDownloadAll(channelIdText);
  const format = await bulkFormatForChannel(channelIdText);
  let enqueued = 0;
  for (const item of plan.downloadable) {
    const result = await downloadManager.enqueue(item, null, format);
    if (result.ok) {
      enqueued += 1;
    }
  }
  return { enqueued, skipped: plan.skipped };
};

export const skippedDownloadAllTotal = (skipped: ChannelDownloadAllSkipCounts): number =>
  skipped.format_not_allowed +
  skipped.hls_playlist +
  skipped.livestream +
  skipped.no_enclosure +
  skipped.offline_mode +
  skipped.unsupported_source;
