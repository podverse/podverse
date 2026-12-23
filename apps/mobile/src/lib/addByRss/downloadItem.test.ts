import { describe, expect, it } from 'vitest';

import { isPlainObject } from '@podverse/helpers';
import type { AddByRSSMappedFeed } from '@podverse/parser-mapping';
import { convertParsedRSSFeedToCompat } from '@podverse/parser-mapping';

import { safeJsonParse } from '../../data/db/serialization';

const isMappedFeed = (value: unknown): value is AddByRSSMappedFeed =>
  isPlainObject(value) && isPlainObject(value.channel) && Array.isArray(value.items);
import { listSaveableDownloadFormats } from '../../downloads/downloadFormat';
import { addByRssDownloadItemIdText } from './downloadIdText';
import { addByRssDownloadItem } from './downloadItem';

const feedUrl = 'https://example.com/feed.xml';
const enclosureUrl = 'https://example.com/one.mp3';
const pubDate = new Date('2026-03-01T00:00:00.000Z');

const mapped = convertParsedRSSFeedToCompat({
  explicit: false,
  items: [
    {
      duration: 60,
      enclosure: { length: 100, type: 'audio/mpeg', url: enclosureUrl },
      explicit: false,
      guid: 'ep-guid',
      pubDate,
      title: 'Guided',
    },
  ],
  link: feedUrl,
  title: 'Example',
});

describe('addByRssDownloadItem', () => {
  it('names the download by the feed-scoped id and keeps the enclosure source', () => {
    const bundle = mapped.items[0];
    expect(bundle).toBeDefined();
    if (bundle === undefined) {
      return;
    }

    const downloaded = addByRssDownloadItem(feedUrl, bundle, 0);

    expect(downloaded?.id_text).toBe(addByRssDownloadItemIdText(feedUrl, bundle.item, 0));
    expect(downloaded?.channel?.id_text).toBe(feedUrl);
    expect(downloaded?.item_enclosures[0]?.item_enclosure_sources[0]?.uri).toBe(enclosureUrl);
  });

  it('returns null when the item has no enclosures', () => {
    const bundle = mapped.items[0];
    expect(bundle).toBeDefined();
    if (bundle === undefined) {
      return;
    }

    expect(addByRssDownloadItem(feedUrl, { ...bundle, enclosures: [] }, 0)).toBeNull();
  });

  it('keeps alternative enclosure metadata so multi-format downloads can choose a format', () => {
    const multiMapped = convertParsedRSSFeedToCompat({
      explicit: false,
      items: [
        {
          alternativeEnclosures: [
            {
              bitrate: 192000,
              source: [{ contentType: 'audio/mpeg', uri: 'https://example.com/high.mp3' }],
              title: 'High',
              type: 'audio/mpeg',
            },
          ],
          duration: 60,
          enclosure: { length: 100, type: 'audio/mpeg', url: enclosureUrl },
          explicit: false,
          guid: 'multi-guid',
          pubDate,
          title: 'Multi',
        },
      ],
      link: feedUrl,
      title: 'Example',
    });
    const multiBundle = multiMapped.items[0];
    expect(multiBundle).toBeDefined();
    if (multiBundle === undefined) {
      return;
    }

    const item = addByRssDownloadItem(feedUrl, multiBundle, 0);
    expect(item?.item_enclosures[1]?.bitrate).toBe(192000);
    expect(item?.item_enclosures[1]?.title).toBe('High');
    expect(item?.item_enclosures[1]?.item_enclosure_default).toBe(false);
    expect(item?.item_enclosures[0]?.item_enclosure_default).toBe(true);

    const formats = item === null ? [] : listSaveableDownloadFormats(item);
    expect(formats).toHaveLength(2);
    expect(formats.map((format) => format.identity.title)).toEqual([null, 'High']);
  });

  it('stores a Date and an ISO string publication time as the same ISO string', () => {
    const bundle = mapped.items[0];
    expect(bundle).toBeDefined();
    if (bundle === undefined) {
      return;
    }

    expect(addByRssDownloadItem(feedUrl, bundle, 0)?.pub_date).toBe(pubDate.toISOString());

    const reloaded = safeJsonParse(JSON.stringify(mapped));
    expect(isMappedFeed(reloaded)).toBe(true);
    if (!isMappedFeed(reloaded)) {
      return;
    }
    const stringBundle = reloaded.items[0];
    expect(stringBundle).toBeDefined();
    if (stringBundle === undefined) {
      return;
    }

    expect(addByRssDownloadItem(feedUrl, stringBundle, 0)?.pub_date).toBe(pubDate.toISOString());
  });
});
