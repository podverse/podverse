import { describe, expect, it } from 'vitest';

import {
  availableDownloadFormatsFromItems,
  type DownloadFormatEnclosureInput,
  downloadFormatFromEnclosure,
  downloadFormatsForItem,
} from './downloadFormatSummary.js';

const enclosure = (
  overrides: {
    type?: string | null;
    bitrate?: number | null;
    height?: number | null;
    title?: string | null;
  } = {},
  uris: readonly string[] = ['https://example.com/ep.mp3']
): DownloadFormatEnclosureInput => ({
  item_enclosure: {
    bitrate: null,
    height: null,
    title: null,
    type: 'audio/mpeg',
    ...overrides,
  },
  item_enclosure_sources: uris.map((uri) => ({ uri })),
});

describe('downloadFormatFromEnclosure', () => {
  it('keeps the parser enclosure attributes that distinguish a format', () => {
    expect(
      downloadFormatFromEnclosure(
        enclosure({ bitrate: 192000, title: ' High ', type: 'Audio/MPEG' }, [
          'https://example.com/ep-192.MP3?token=1',
        ])
      )
    ).toEqual({
      bitrate: 192000,
      file_extension: 'mp3',
      height: null,
      media_type: 'audio',
      mime_type: 'audio/mpeg',
      title: 'High',
    });
  });

  it('derives video media type and extension from height and source path', () => {
    expect(
      downloadFormatFromEnclosure(
        enclosure({ height: 720, type: 'video/mp4' }, ['https://example.com/ep-720.mp4'])
      )
    ).toEqual({
      bitrate: null,
      file_extension: 'mp4',
      height: 720,
      media_type: 'video',
      mime_type: 'video/mp4',
      title: null,
    });
  });

  it('falls back to the mime extension when the source path has none', () => {
    expect(
      downloadFormatFromEnclosure(
        enclosure({ type: 'audio/opus' }, ['https://example.com/download?id=1'])
      )?.file_extension
    ).toBe('opus');
  });

  it('uses the first progressive source and ignores HLS and non-http sources', () => {
    expect(
      downloadFormatFromEnclosure(
        enclosure({}, [
          'https://example.com/stream.m3u8',
          'ftp://example.com/ep.mp3',
          'https://example.com/ep.mp3',
        ])
      )?.file_extension
    ).toBe('mp3');
    expect(
      downloadFormatFromEnclosure(enclosure({}, ['https://example.com/stream.m3u8']))
    ).toBeNull();
  });

  it('ignores an obvious non-media document source', () => {
    expect(
      downloadFormatFromEnclosure(
        enclosure({ type: 'text/html' }, ['https://example.com/page.html'])
      )
    ).toBeNull();
  });

  it('omits the extension when neither path nor mime names one', () => {
    expect(
      downloadFormatFromEnclosure(
        enclosure({ type: 'audio/mp4' }, ['https://example.com/download?id=1'])
      )?.file_extension
    ).toBeNull();
  });
});

describe('downloadFormatsForItem', () => {
  it('dedupes mirrors of one format but keeps distinct bitrate options', () => {
    expect(
      downloadFormatsForItem([
        enclosure({ bitrate: 64000 }, ['https://example.com/low.mp3']),
        enclosure({ bitrate: 64000 }, ['https://example.com/low-mirror.mp3']),
        enclosure({ bitrate: 192000 }, ['https://example.com/high.mp3']),
      ])
    ).toEqual([
      {
        bitrate: 64000,
        file_extension: 'mp3',
        height: null,
        media_type: 'audio',
        mime_type: 'audio/mpeg',
        title: null,
      },
      {
        bitrate: 192000,
        file_extension: 'mp3',
        height: null,
        media_type: 'audio',
        mime_type: 'audio/mpeg',
        title: null,
      },
    ]);
  });
});

describe('availableDownloadFormatsFromItems', () => {
  it('only includes formats from items that offer more than one distinct format', () => {
    const singleFormatItems = [[enclosure({ bitrate: 64000 })], [enclosure({ bitrate: 192000 })]];
    const multiFormatItem = [
      enclosure({ bitrate: 128000 }, ['https://example.com/ep.mp3']),
      enclosure({ height: 1080, type: 'video/mp4' }, ['https://example.com/ep.mp4']),
    ];

    expect(availableDownloadFormatsFromItems(singleFormatItems)).toEqual([]);
    expect(availableDownloadFormatsFromItems([...singleFormatItems, multiFormatItem])).toEqual([
      {
        bitrate: 128000,
        file_extension: 'mp3',
        height: null,
        media_type: 'audio',
        mime_type: 'audio/mpeg',
        title: null,
      },
      {
        bitrate: null,
        file_extension: 'mp4',
        height: 1080,
        media_type: 'video',
        mime_type: 'video/mp4',
        title: null,
      },
    ]);
  });

  it('dedupes across multi-format items and drops formats that disappeared', () => {
    const first = [enclosure({ bitrate: 64000 }), enclosure({ bitrate: 192000 })];
    const second = [enclosure({ bitrate: 192000 }), enclosure({ bitrate: 320000 })];

    expect(availableDownloadFormatsFromItems([first, second]).map((f) => f.bitrate)).toEqual([
      64000, 192000, 320000,
    ]);
    expect(availableDownloadFormatsFromItems([first, [enclosure({ bitrate: 128000 })]])).toEqual(
      availableDownloadFormatsFromItems([
        [enclosure({ bitrate: 64000 }), enclosure({ bitrate: 192000 })],
      ])
    );
  });

  it('does not count mirror-only alternatives as a format choice', () => {
    expect(
      availableDownloadFormatsFromItems([
        [enclosure({ bitrate: 128000 }, ['https://a.example/ep.mp3', 'https://b.example/ep.mp3'])],
      ])
    ).toEqual([]);
  });
});
