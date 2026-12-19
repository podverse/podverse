import { describe, expect, it } from 'vitest';

import type { AddByRssDeviceRefreshEntry } from '../data/repositories/addByRssDevicePath';
import { ADD_BY_RSS_DEVICE_REFRESH_STALE_AFTER_MS } from '../data/repositories/addByRssDevicePath';
import {
  enabledAddByRssAutoDownloadFeedUrls,
  selectAddByRssBackgroundAutoDownloadFeedUrls,
} from './autoDownloadAddByRssBackground';
import type { AutoDownloadGlobals } from './autoDownloadSettings';
import { resolveAutoDownloadSettings } from './autoDownloadSettings';

const NOW = 1_700_000_000_000;

const globals = (overrides: Partial<AutoDownloadGlobals> = {}): AutoDownloadGlobals => ({
  masterEnabled: true,
  podcastsEnabled: true,
  musicEnabled: false,
  preferredFormat: 'audio',
  allowAudio: true,
  allowVideo: false,
  allowCellular: false,
  backfillEnabled: true,
  backfillCount: 1,
  downloadAlbumOnSubscribe: true,
  ...overrides,
});

const entry = (overrides: Partial<AddByRssDeviceRefreshEntry>): AddByRssDeviceRefreshEntry => ({
  checkedAtMs: null,
  feedUrl: 'https://example.com/feed.xml',
  hasCredentials: false,
  requiresCredentials: false,
  ...overrides,
});

describe('Add by RSS auto download kinds', () => {
  it('inherits the podcast and album globals, and leaves artists without a switch', () => {
    expect(resolveAutoDownloadSettings(globals(), null, 'podcasts').enabled).toBe(true);
    expect(resolveAutoDownloadSettings(globals(), null, 'albums').enabled).toBe(false);
    expect(
      enabledAddByRssAutoDownloadFeedUrls([
        {
          channelIdText: 'https://podcast.example/feed.xml',
          channelKind: 'podcasts',
          source: 'add_by_rss',
        },
        {
          channelIdText: 'https://album.example/feed.xml',
          channelKind: 'albums',
          source: 'add_by_rss',
        },
        {
          channelIdText: 'https://artist.example/feed.xml',
          channelKind: 'artists',
          source: 'add_by_rss',
        },
        {
          channelIdText: 'dir-1',
          channelKind: 'podcasts',
          source: 'directory',
        },
      ])
    ).toEqual(['https://podcast.example/feed.xml', 'https://album.example/feed.xml']);
  });
});

describe('selectAddByRssBackgroundAutoDownloadFeedUrls', () => {
  it('keeps stale enabled feeds, skips missing credentials, and caps the wake', () => {
    const enabledFeedUrls = [
      'https://a.example/feed.xml',
      'https://locked.example/feed.xml',
      'https://held.example/feed.xml',
      'https://fresh.example/feed.xml',
      'https://b.example/feed.xml',
      'https://c.example/feed.xml',
      'https://d.example/feed.xml',
      'https://e.example/feed.xml',
    ];
    const entries = [
      entry({ feedUrl: 'https://a.example/feed.xml' }),
      entry({ feedUrl: 'https://locked.example/feed.xml', requiresCredentials: true }),
      entry({
        feedUrl: 'https://held.example/feed.xml',
        hasCredentials: true,
        requiresCredentials: true,
      }),
      entry({
        checkedAtMs: NOW,
        feedUrl: 'https://fresh.example/feed.xml',
      }),
      entry({
        checkedAtMs: NOW - ADD_BY_RSS_DEVICE_REFRESH_STALE_AFTER_MS,
        feedUrl: 'https://b.example/feed.xml',
      }),
      entry({ feedUrl: 'https://c.example/feed.xml' }),
      entry({ feedUrl: 'https://d.example/feed.xml' }),
      entry({ feedUrl: 'https://e.example/feed.xml' }),
      entry({ feedUrl: 'https://other.example/feed.xml' }),
    ];

    expect(
      selectAddByRssBackgroundAutoDownloadFeedUrls({
        enabledFeedUrls,
        entries,
        nowMs: NOW,
      })
    ).toEqual([
      'https://a.example/feed.xml',
      'https://held.example/feed.xml',
      'https://b.example/feed.xml',
      'https://c.example/feed.xml',
      'https://d.example/feed.xml',
    ]);
  });
});
