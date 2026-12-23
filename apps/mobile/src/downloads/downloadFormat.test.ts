import { describe, expect, it } from 'vitest';

import type { DTOItem, DTOItemEnclosure } from '@podverse/helpers/dto';

import { fixtureItem } from '../testSupport/dtoFixtures';
import {
  channelHasMultipleDownloadFormats,
  downloadFormatsMatch,
  itemHasMultipleDownloadFormats,
  listSaveableDownloadFormats,
  resolveBulkDownload,
  resolveManualDownload,
  uniqueDownloadFormats,
} from './downloadFormat';

const buildEnclosure = (overrides: Partial<DTOItemEnclosure>): DTOItemEnclosure => ({
  id: 0,
  item_id: 0,
  type: 'audio/mpeg',
  length: null,
  bitrate: null,
  height: null,
  language: null,
  title: null,
  rel: null,
  codecs: null,
  item_enclosure_default: false,
  item_enclosure_integrity: null,
  item_enclosure_sources: [],
  ...overrides,
});

const enclosureWithSource = (uri: string, overrides: Partial<DTOItemEnclosure> = {}) =>
  buildEnclosure({
    ...overrides,
    item_enclosure_sources: [
      { id: 0, item_enclosure_id: 0, uri, content_type: overrides.type ?? null },
    ],
  });

const buildItem = (enclosures: DTOItemEnclosure[]): DTOItem =>
  fixtureItem({
    id: 1,
    id_text: 'itemABC',
    channel_id: 1,
    item_flag_status_id: 1,
    live_item: null,
    item_enclosures: enclosures,
  });

const audioLow = enclosureWithSource('https://x/ep-64.mp3', {
  bitrate: 64000,
  item_enclosure_default: true,
  title: 'Low',
  type: 'audio/mpeg',
});
const audioHigh = enclosureWithSource('https://x/ep-192.mp3', {
  bitrate: 192000,
  title: 'High',
  type: 'audio/mpeg',
});
const video = enclosureWithSource('https://x/ep.mp4', {
  height: 720,
  title: 'Video',
  type: 'video/mp4',
});
const audioTwoSources = buildEnclosure({
  bitrate: 128000,
  item_enclosure_default: true,
  item_enclosure_sources: [
    { id: 0, item_enclosure_id: 0, uri: 'https://cdn-a/ep.mp3', content_type: 'audio/mpeg' },
    { id: 1, item_enclosure_id: 0, uri: 'https://cdn-b/ep.mp3', content_type: 'audio/mpeg' },
  ],
  title: 'Mirror',
  type: 'audio/mpeg',
});
const audioHlsThenFile = buildEnclosure({
  item_enclosure_sources: [
    { id: 0, item_enclosure_id: 0, uri: 'https://x/stream.m3u8', content_type: 'audio/mpeg' },
    { id: 1, item_enclosure_id: 0, uri: 'https://x/ep.mp3', content_type: 'audio/mpeg' },
  ],
  title: 'Progressive',
  type: 'audio/mpeg',
});

describe('downloadFormatsMatch', () => {
  it('matches when remembered fields that exist are equal', () => {
    expect(
      downloadFormatsMatch(
        {
          bitrate: 192000,
          fileExtension: 'mp3',
          height: null,
          mediaType: 'audio',
          mime: 'audio/mpeg',
          title: 'High',
        },
        {
          bitrate: 192000,
          fileExtension: 'mp3',
          height: null,
          mediaType: 'audio',
          mime: 'audio/mpeg',
          title: 'High',
        }
      )
    ).toBe(true);
  });

  it('does not treat a closer bitrate as a match', () => {
    expect(
      downloadFormatsMatch(
        {
          bitrate: 192000,
          fileExtension: 'mp3',
          height: null,
          mediaType: 'audio',
          mime: 'audio/mpeg',
          title: null,
        },
        {
          bitrate: 128000,
          fileExtension: 'mp3',
          height: null,
          mediaType: 'audio',
          mime: 'audio/mpeg',
          title: null,
        }
      )
    ).toBe(false);
  });
});

describe('resolveManualDownload', () => {
  it('downloads the only saveable file without asking', () => {
    const decision = resolveManualDownload(buildItem([audioLow]), null);
    expect(decision.kind).toBe('download');
    if (decision.kind === 'download') {
      expect(decision.format.uri).toBe('https://x/ep-64.mp3');
    }
  });

  it('asks when several files exist and nothing is remembered', () => {
    const decision = resolveManualDownload(buildItem([audioLow, audioHigh, video]), null);
    expect(decision.kind).toBe('pick');
  });

  it('downloads the exact remembered file', () => {
    const item = buildItem([audioLow, audioHigh, video]);
    const high = listSaveableDownloadFormats(item).find(
      (format) => format.identity.title === 'High'
    );
    expect(high).toBeDefined();
    const decision = resolveManualDownload(item, high?.identity ?? null);
    expect(decision.kind).toBe('download');
    if (decision.kind === 'download') {
      expect(decision.format.uri).toBe('https://x/ep-192.mp3');
    }
  });

  it('asks again when the remembered file is missing', () => {
    const remembered = listSaveableDownloadFormats(buildItem([audioHigh]))[0]?.identity ?? null;
    const decision = resolveManualDownload(buildItem([audioLow, video]), remembered);
    expect(decision.kind).toBe('pick');
  });

  it('asks when one format has more than one progressive source', () => {
    const decision = resolveManualDownload(buildItem([audioTwoSources]), null);
    expect(decision.kind).toBe('pick');
    if (decision.kind === 'pick') {
      expect(decision.formats.map((format) => format.uri)).toEqual([
        'https://cdn-a/ep.mp3',
        'https://cdn-b/ep.mp3',
      ]);
      expect(decision.formats.map((format) => format.selectedParams.sourceRowSelected)).toEqual([
        0, 1,
      ]);
    }
  });

  it('asks which source to save when the remembered format has several URIs', () => {
    const item = buildItem([audioTwoSources, video]);
    const remembered = listSaveableDownloadFormats(item).find(
      (format) => format.identity.title === 'Mirror'
    );
    const decision = resolveManualDownload(item, remembered?.identity ?? null);
    expect(decision.kind).toBe('pick');
    if (decision.kind === 'pick') {
      expect(decision.formats).toHaveLength(2);
      expect(decision.formats.every((format) => format.identity.title === 'Mirror')).toBe(true);
    }
  });

  it('keeps the original source index when an HLS playlist sits ahead of the file', () => {
    const formats = listSaveableDownloadFormats(buildItem([audioHlsThenFile]));
    expect(formats).toHaveLength(1);
    expect(formats[0]?.uri).toBe('https://x/ep.mp3');
    expect(formats[0]?.selectedParams.sourceRowSelected).toBe(1);
  });

  it('selects the second audio enclosure by its type index', () => {
    const formats = listSaveableDownloadFormats(buildItem([audioLow, audioHigh]));
    const high = formats.find((format) => format.identity.title === 'High');
    expect(high?.selectedParams.enclosureRowSelected).toBe(1);
  });
});

describe('channelHasMultipleDownloadFormats', () => {
  it('is false when every item has one format, even across different formats', () => {
    const audioOnly = buildItem([audioLow]);
    const videoOnly = buildItem([video]);
    expect(itemHasMultipleDownloadFormats(audioOnly)).toBe(false);
    expect(channelHasMultipleDownloadFormats([audioOnly, videoOnly])).toBe(false);
  });

  it('is false when one format has multiple mirrors (same identity)', () => {
    expect(itemHasMultipleDownloadFormats(buildItem([audioTwoSources]))).toBe(false);
  });

  it('is true when an item offers distinct formats', () => {
    const multiFormat = buildItem([audioLow, video]);
    expect(itemHasMultipleDownloadFormats(multiFormat)).toBe(true);
    expect(channelHasMultipleDownloadFormats([buildItem([audioLow]), multiFormat])).toBe(true);
  });
});

describe('uniqueDownloadFormats', () => {
  it('dedupes the same format across items', () => {
    const formats = uniqueDownloadFormats([buildItem([audioLow]), buildItem([audioLow])]);
    expect(formats).toHaveLength(1);
    expect(formats[0]?.mediaType).toBe('audio');
  });

  it('keeps distinct formats across items so channel settings can detect multiple options', () => {
    const formats = uniqueDownloadFormats([buildItem([audioLow]), buildItem([video])]);
    expect(formats.map((format) => format.mediaType)).toEqual(['audio', 'video']);
  });
});

describe('resolveBulkDownload', () => {
  it('uses the exact remembered file when it exists', () => {
    const item = buildItem([audioLow, audioHigh, video]);
    const high = listSaveableDownloadFormats(item).find(
      (format) => format.identity.title === 'High'
    );
    const decision = resolveBulkDownload(item, high?.identity ?? null, 'audio');
    expect(decision.kind).toBe('download');
    if (decision.kind === 'download') {
      expect(decision.format.uri).toBe('https://x/ep-192.mp3');
    }
  });

  it('falls back to the first file of the remembered type when the exact file is missing', () => {
    const remembered = listSaveableDownloadFormats(buildItem([audioHigh]))[0]?.identity ?? null;
    const decision = resolveBulkDownload(buildItem([audioLow, video]), remembered, 'video');
    expect(decision.kind).toBe('download');
    if (decision.kind === 'download') {
      expect(decision.format.uri).toBe('https://x/ep-64.mp3');
    }
  });

  it('uses the auto-download type when nothing is remembered', () => {
    const decision = resolveBulkDownload(buildItem([audioLow, video]), null, 'video');
    expect(decision.kind).toBe('download');
    if (decision.kind === 'download') {
      expect(decision.format.uri).toBe('https://x/ep.mp4');
    }
  });

  it('falls back from video to audio', () => {
    const decision = resolveBulkDownload(buildItem([audioLow]), null, 'video');
    expect(decision.kind).toBe('download');
    if (decision.kind === 'download') {
      expect(decision.format.uri).toBe('https://x/ep-64.mp3');
    }
  });

  it('skips a video-only item when audio is wanted', () => {
    const decision = resolveBulkDownload(buildItem([video]), null, 'audio');
    expect(decision).toEqual({ kind: 'skip', reason: 'format_not_allowed' });
  });

  it('keeps the first source when the remembered format has several URIs', () => {
    const item = buildItem([audioTwoSources]);
    const remembered = listSaveableDownloadFormats(item)[0]?.identity ?? null;
    const decision = resolveBulkDownload(item, remembered, 'audio');
    expect(decision.kind).toBe('download');
    if (decision.kind === 'download') {
      expect(decision.format.uri).toBe('https://cdn-a/ep.mp3');
      expect(decision.format.selectedParams.sourceRowSelected).toBe(0);
    }
  });
});
