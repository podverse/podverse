import { beforeEach, describe, expect, it } from 'vitest';

import type { DTOQueueResourceAbridgedResponseData } from '@podverse/helpers/dto';

import {
  publishPlaybackProgressSample,
  publishQueueProgressFromAbridged,
  readQueueProgress,
  resetQueueProgressStore,
  setQueueProgressOverride,
} from './queueProgressStore';

const itemKey = {
  idText: 'ep-7',
  kind: 'item' as const,
  numericId: 7,
};

const rssKey = {
  idText: 'hash-a',
  kind: 'add_by_rss' as const,
  numericId: null,
};

const row = (
  fields: Partial<DTOQueueResourceAbridgedResponseData> &
    Pick<DTOQueueResourceAbridgedResponseData, 'd' | 'i' | 'p'>
): DTOQueueResourceAbridgedResponseData => ({
  ...fields,
});

describe('queueProgressStore', () => {
  beforeEach(() => {
    resetQueueProgressStore();
  });

  it('seeds an episode ratio from the abridged index and skips clips', () => {
    publishQueueProgressFromAbridged([
      row({ d: '100', i: 1, p: '30', t: 7 }),
      row({ a: 'hash-a', d: '200', i: 2, p: '50' }),
      row({ c: 9, d: '100', i: 3, p: '40' }),
    ]);

    expect(readQueueProgress(itemKey)).toBe(0.3);
    expect(readQueueProgress(rssKey)).toBe(0.25);
    expect(readQueueProgress({ idText: 'clip-9', kind: 'clip', numericId: 9 })).toBeNull();
  });

  it('lets a later playback position replace the seeded ratio', () => {
    publishQueueProgressFromAbridged([row({ d: '100', i: 1, p: '30', t: 7 })]);
    setQueueProgressOverride('item', 'ep-7', 0.8);

    expect(readQueueProgress(itemKey)).toBe(0.8);
  });

  it('keeps the abridged bar when a position-0 sample has no ratio, and hides it on a finish', () => {
    publishQueueProgressFromAbridged([row({ a: 'hash-a', d: '200', i: 2, p: '50' })]);
    publishPlaybackProgressSample('add_by_rss', 'hash-a', 0, null, false);

    expect(readQueueProgress(rssKey)).toBe(0.25);

    publishPlaybackProgressSample('add_by_rss', 'hash-a', 0, 200, true);

    expect(readQueueProgress(rssKey)).toBeNull();
  });

  it('keeps the bar when a finished episode still has a saved position', () => {
    publishPlaybackProgressSample('item', 'ep-7', 100, 100, true);

    expect(readQueueProgress(itemKey)).toBe(1);

    publishPlaybackProgressSample('item', 'ep-7', 40, 100, false);

    expect(readQueueProgress(itemKey)).toBe(0.4);
  });

  it('clears the bar when position returns to zero, even if the snapshot is stale', () => {
    publishQueueProgressFromAbridged([row({ d: '100', i: 1, p: '30', t: 7 })]);
    setQueueProgressOverride('item', 'ep-7', null);

    expect(readQueueProgress(itemKey)).toBeNull();
  });

  it('drops seeded ratios and overrides together', () => {
    publishQueueProgressFromAbridged([row({ d: '100', i: 1, p: '30', t: 7 })]);
    setQueueProgressOverride('item', 'ep-7', 0.8);
    resetQueueProgressStore();

    expect(readQueueProgress(itemKey)).toBeNull();
  });
});
