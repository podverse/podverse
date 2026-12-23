import { describe, expect, it } from 'vitest';

import type { Episode, FeedObject } from '../../types/partytime.js';
import { compatChannelDto } from './channel.js';

function episode(overrides: Partial<Episode> = {}): Episode {
  return {
    duration: 1,
    enclosure: {
      length: 1,
      type: 'audio/mpeg',
      url: 'https://example.com/ep.mp3',
    },
    explicit: false,
    guid: 'ep-1',
    ...overrides,
  };
}

function feed(items: Episode[]): FeedObject {
  return {
    explicit: false,
    items,
    link: 'https://example.com',
    title: 'Show',
  };
}

describe('compatChannelDto available_download_formats', () => {
  it('lists distinct formats from items that offer a choice', () => {
    const singleFormatItem = episode({ guid: 'single' });
    const multiFormatItem = episode({
      alternativeEnclosures: [
        {
          bitrate: 256000,
          source: [{ contentType: 'audio/mpeg', uri: 'https://example.com/high.mp3' }],
          title: 'High',
          type: 'audio/mpeg',
        },
        {
          height: 720,
          source: [{ contentType: 'video/mp4', uri: 'https://example.com/video.mp4' }],
          type: 'video/mp4',
        },
      ],
      guid: 'multi',
    });

    expect(
      compatChannelDto(feed([singleFormatItem, multiFormatItem])).available_download_formats
    ).toEqual([
      {
        bitrate: null,
        file_extension: 'mp3',
        height: null,
        media_type: 'audio',
        mime_type: 'audio/mpeg',
        title: null,
      },
      {
        bitrate: 256000,
        file_extension: 'mp3',
        height: null,
        media_type: 'audio',
        mime_type: 'audio/mpeg',
        title: 'High',
      },
      {
        bitrate: null,
        file_extension: 'mp4',
        height: 720,
        media_type: 'video',
        mime_type: 'video/mp4',
        title: null,
      },
    ]);
  });

  it('leaves the listing empty when no item offers more than one format', () => {
    expect(compatChannelDto(feed([episode()])).available_download_formats).toEqual([]);
  });
});
