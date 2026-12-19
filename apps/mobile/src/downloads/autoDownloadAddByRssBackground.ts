import type { AddByRssDeviceRefreshEntry } from '../data/repositories/addByRssDevicePath';
import { selectDeviceRefreshFeedUrls } from '../data/repositories/addByRssDevicePath';
import type { AutoDownloadChannelKind } from './autoDownloadSettings';

/** Stale Add by RSS refreshes per background-fetch wake, matching the directory cap. */
export const BACKGROUND_ADD_BY_RSS_REFRESH_CAP = 5;

export type AutoDownloadAddByRssBackgroundRow = {
  channelIdText: string;
  channelKind: AutoDownloadChannelKind;
  source: 'directory' | 'add_by_rss';
};

/**
 * Followed Add by RSS podcast and album feeds whose auto download is on. Artist feeds match
 * indexed artists: they have no auto-download switch, so a background wake does not refresh
 * them for this pass.
 */
export const enabledAddByRssAutoDownloadFeedUrls = (
  rows: readonly AutoDownloadAddByRssBackgroundRow[]
): string[] =>
  rows
    .filter((row) => row.source === 'add_by_rss' && row.channelKind !== 'artists')
    .map((row) => row.channelIdText);

/**
 * A few stale Add by RSS feeds a periodic fetch refreshes before catch-up. Credential skips
 * match the device refresh selector.
 */
export const selectAddByRssBackgroundAutoDownloadFeedUrls = (params: {
  cap?: number;
  enabledFeedUrls: readonly string[];
  entries: readonly AddByRssDeviceRefreshEntry[];
  nowMs: number;
}): string[] => {
  const enabled = new Set(params.enabledFeedUrls);
  const due = selectDeviceRefreshFeedUrls({
    entries: params.entries.filter((entry) => enabled.has(entry.feedUrl)),
    nowMs: params.nowMs,
    priority: 'background',
  });
  return due.slice(0, params.cap ?? BACKGROUND_ADD_BY_RSS_REFRESH_CAP);
};
