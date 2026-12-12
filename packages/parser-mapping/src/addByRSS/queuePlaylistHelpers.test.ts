import { describe, expect, it } from 'vitest';

import { getAddByRSSHashId as getAddByRSSHashIdFromData, getMd5Hash } from '@podverse/helpers';

import { convertParsedRSSFeedToCompat } from '../compat/partytime/compatFull.js';
import type { Episode } from '../types/partytime.js';
import { Phase4LiveStatus } from '../types/partytime.js';
import { toIndexItem } from './itemIndex.js';
import {
  addByRssDisplayedDurationSeconds,
  addByRssPlaybackDurationSeconds,
  buildAddByRSSHashInput,
  buildAddByRSSResourceData,
  getAddByRSSHashId,
  getAddByRSSHashIds,
} from './queuePlaylistHelpers.js';
import type { AddByRSSItemIndexItem, AddByRSSLivestreamIndexItem } from './types.js';

const ENCLOSURE_URL = 'https://cdn.example.com/ep-1.mp3';

function episode(overrides: Partial<Episode> = {}): Episode {
  return {
    guid: 'ep-1',
    title: 'Episode One',
    enclosure: { url: ENCLOSURE_URL, type: 'audio/mpeg', length: 1 },
    duration: 1,
    explicit: false,
    ...overrides,
  };
}

function indexItem(
  feedUrl: string,
  idText: string,
  ep: Episode = episode()
): AddByRSSItemIndexItem {
  const mappedFeed = convertParsedRSSFeedToCompat({
    title: 'Show',
    explicit: false,
    link: 'https://example.com',
    items: [ep],
  });
  const bundle = mappedFeed.items[0];
  if (bundle === undefined) {
    throw new Error('expected one mapped item');
  }
  return toIndexItem(
    { id: 1, idText, feedUrl, title: 'Show', imageUrl: null, mappedFeed },
    bundle,
    0,
    'itemIdText01'
  );
}

describe('buildAddByRSSResourceData', () => {
  it('stores a canonical feed_url without userinfo', () => {
    const data = buildAddByRSSResourceData(
      indexItem('https://user:secret@Feeds.Example.COM/show.xml', 'chanAbc123')
    );
    expect(data['feed_url']).toBe('https://feeds.example.com/show.xml');
    expect(JSON.stringify(data)).not.toContain('secret');
  });

  it('omits feed_url when the index item has none', () => {
    const item = { ...indexItem('https://feeds.example.com/show.xml', 'chanAbc123') };
    delete item.feedUrl;
    expect('feed_url' in buildAddByRSSResourceData(item)).toBe(false);
  });

  it('hashes the same as the API does from the resource data', () => {
    const item = indexItem('https://Feeds.Example.com/show.xml', 'chanAbc123');
    expect(getAddByRSSHashId(item)).toBe(
      getAddByRSSHashIdFromData(buildAddByRSSResourceData(item))
    );
  });

  it('stores the feed duration in seconds, not the enclosure byte length', () => {
    const data = buildAddByRSSResourceData(
      indexItem(
        'https://feeds.example.com/show.xml',
        'chanAbc123',
        episode({
          duration: 119,
          enclosure: { url: ENCLOSURE_URL, type: 'audio/mpeg', length: 1928190 },
        })
      )
    );
    expect(data.duration).toBe(119);
    expect(data.duration).not.toBe(1928190);
  });

  it('stores a livestream duration in seconds, not the enclosure byte length', () => {
    const mapped = convertParsedRSSFeedToCompat({
      title: 'Show',
      explicit: false,
      link: 'https://example.com',
      podcastLiveItems: [
        {
          guid: 'live-1',
          title: 'Live',
          enclosure: { url: ENCLOSURE_URL, type: 'audio/mpeg', length: 48000000 },
          duration: 3600,
          explicit: false,
          status: Phase4LiveStatus.Live,
          start: new Date('2026-01-01T00:00:00.000Z'),
          contentLinks: [],
        },
      ],
    });
    const live = mapped.liveItems[0];
    if (live === undefined) {
      throw new Error('expected one live item');
    }
    const item: AddByRSSLivestreamIndexItem = {
      id: 'chan-live-1',
      idText: 'liveIdText01',
      itemGuid: 'live-1',
      channelIdText: 'chanAbc123',
      feedUrl: 'https://feeds.example.com/show.xml',
      channelTitle: 'Show',
      mediumId: null,
      liveItem: live.liveItem,
      item: live.item,
      startTimeMs: Date.parse('2026-01-01T00:00:00.000Z'),
    };
    const data = buildAddByRSSResourceData(item);
    expect(data.duration).toBe(3600);
    expect(data.duration).not.toBe(48000000);
  });
});

describe('addByRssPlaybackDurationSeconds', () => {
  it('uses the feed duration when the stored duration is the enclosure byte length', () => {
    const stored = (about: string, bytes: number) =>
      addByRssPlaybackDurationSeconds({
        bundle: {
          about: { duration: about },
          enclosures: [{ item_enclosure: { length: bytes } }],
        },
        duration: bytes,
      });

    expect(stored('119.00', 1928190)).toBe(119);
    expect(stored('143.00', 2312190)).toBe(143);
    expect(stored('131.00', 2126334)).toBe(131);
    expect(stored('4625.00', 75737981)).toBe(4625);
  });

  it('returns null when the only duration is the enclosure byte length', () => {
    expect(
      addByRssPlaybackDurationSeconds({
        bundle: {
          enclosures: [{ item_enclosure: { length: 1928190 } }],
        },
        duration: 1928190,
      })
    ).toBeNull();
  });

  it('keeps a top-level duration that is not an enclosure byte length', () => {
    expect(addByRssPlaybackDurationSeconds({ duration: 42 })).toBe(42);
  });

  it('uses a livestream item duration that is not the enclosure byte length', () => {
    expect(
      addByRssPlaybackDurationSeconds({
        duration: 48000000,
        livestream_item: {
          duration: 3600,
          enclosure: { length: 48000000 },
        },
      })
    ).toBe(3600);
  });
});

describe('addByRssDisplayedDurationSeconds', () => {
  const feedWithEnclosureBytes = {
    bundle: {
      about: { duration: '119.00' },
      enclosures: [{ item_enclosure: { length: 1928190 } }],
    },
    duration: 1928190,
  };

  it('uses a measured length greater than 0', () => {
    expect(addByRssDisplayedDurationSeconds(feedWithEnclosureBytes, '180')).toBe(180);
    expect(addByRssDisplayedDurationSeconds(feedWithEnclosureBytes, 90.5)).toBe(90.5);
  });

  it('keeps the feed duration when the measured length is unknown', () => {
    expect(addByRssDisplayedDurationSeconds(feedWithEnclosureBytes, 0)).toBe(119);
    expect(addByRssDisplayedDurationSeconds(feedWithEnclosureBytes, '0')).toBe(119);
    expect(addByRssDisplayedDurationSeconds(feedWithEnclosureBytes, Number.NaN)).toBe(119);
    expect(addByRssDisplayedDurationSeconds(feedWithEnclosureBytes, undefined)).toBe(119);
  });

  it('returns null when the feed duration and the measured length are both missing', () => {
    expect(
      addByRssDisplayedDurationSeconds(
        {
          bundle: { enclosures: [{ item_enclosure: { length: 1928190 } }] },
          duration: 1928190,
        },
        0
      )
    ).toBeNull();
  });

  it('keeps a measured length that matches an enclosure byte length', () => {
    expect(addByRssDisplayedDurationSeconds({ duration: 42 }, 1928190)).toBe(1928190);
  });
});

describe('buildAddByRSSHashInput', () => {
  it('uses the feed URL and guid, not the device channel id', () => {
    const a = indexItem('https://feeds.example.com/show.xml', 'deviceAaaaa');
    const b = indexItem('https://feeds.example.com/show.xml', 'deviceBbbbb');
    expect(JSON.stringify(buildAddByRSSHashInput(a))).toBe(
      '{"feed_url":"https://feeds.example.com/show.xml","guid":"ep-1"}'
    );
    expect(getAddByRSSHashId(a)).toBe(getAddByRSSHashId(b));
  });

  it('falls back to the enclosure for an item without an RSS guid', () => {
    const item = indexItem(
      'https://feeds.example.com/show.xml',
      'chanAbc123',
      episode({ guid: '' })
    );
    expect(item.itemGuid).toBe('chanAbc123-0');
    expect(JSON.stringify(buildAddByRSSHashInput(item))).toBe(
      `{"feed_url":"https://feeds.example.com/show.xml","enclosure_url":"${ENCLOSURE_URL}"}`
    );
  });
});

describe('getAddByRSSHashIds', () => {
  it('lists the feed hash first, then the legacy hash', () => {
    const item = indexItem('https://feeds.example.com/show.xml', 'chanAbc123');
    expect(getAddByRSSHashIds(item)).toEqual([
      getAddByRSSHashId(item),
      getMd5Hash({ channel_id_text: 'chanAbc123', guid: 'ep-1' }),
    ]);
  });

  it('returns only the legacy hash when the item has no feed URL', () => {
    const item = { ...indexItem('https://feeds.example.com/show.xml', 'chanAbc123') };
    delete item.feedUrl;
    expect(getAddByRSSHashIds(item)).toEqual([
      getMd5Hash({ channel_id_text: 'chanAbc123', guid: 'ep-1' }),
    ]);
  });
});
