import { describe, expect, it } from 'vitest';

import { pageCompletedDownloads } from './completedDownloadsPage';
import type { DownloadRecord } from './downloadTypes';

const record = (itemIdText: string, overrides: Partial<DownloadRecord> = {}): DownloadRecord => ({
  artworkUrl: null,
  byteSize: 1,
  bytesDownloaded: 1,
  channelIdText: 'ch-1',
  channelTitle: 'Show',
  createdAt: 1,
  dismissedFromList: false,
  enclosureMime: 'audio/mpeg',
  enclosureUri: `https://example.com/${itemIdText}.mp3`,
  enclosureUrlHash: itemIdText,
  errorReason: null,
  fileExtension: 'mp3',
  filePath: `${itemIdText}.mp3`,
  itemIdText,
  kind: 'podcast',
  mediaType: 'audio',
  status: 'complete',
  title: itemIdText,
  updatedAt: 1,
  ...overrides,
});

describe('pageCompletedDownloads', () => {
  const records = [
    record('p1', { kind: 'podcast' }),
    record('m1', { kind: 'music' }),
    record('p2', { kind: 'podcast' }),
    record('queued', { status: 'queued', kind: 'podcast' }),
  ];

  it('pages completed rows and ignores unfinished jobs', () => {
    const page = pageCompletedDownloads(records, 'all', 2);
    expect(page.rows.map((row) => row.itemIdText)).toEqual(['p1', 'm1']);
    expect(page.hasMore).toBe(true);
    expect(page.total).toBe(3);
  });

  it('filters music without dropping the page window', () => {
    const page = pageCompletedDownloads(records, 'music', 60);
    expect(page.rows.map((row) => row.itemIdText)).toEqual(['m1']);
    expect(page.hasMore).toBe(false);
    expect(page.total).toBe(1);
  });

  it('lists the most recently updated completed row first', () => {
    const page = pageCompletedDownloads(
      [
        record('older', { updatedAt: 1 }),
        record('newer', { updatedAt: 3 }),
        record('middle', { updatedAt: 2 }),
      ],
      'all',
      60
    );
    expect(page.rows.map((row) => row.itemIdText)).toEqual(['newer', 'middle', 'older']);
  });
});
