import { describe, expect, it } from 'vitest';

import type { DTOItem } from '@podverse/helpers';
import { LIVE_ITEM_PENDING_VISIBILITY_MAX_AGE_MS, LiveItemStatusEnum } from '@podverse/helpers';

import { makeAddByRSSLivestreamIndexItem } from '../../test/dtoFixtures';
import type { AddByRSSLivestreamIndexItem } from '../addByRSS/types';
import type { SubscribedLivestreamEntry } from './mergeSubscribedLivestreams';
import {
  mergeSubscribedLivestreamEntries,
  selectUpcomingAddByRSSLivestreams,
} from './mergeSubscribedLivestreams';

const serverItem = (id: number, statusId: LiveItemStatusEnum, startTimeMs: number): DTOItem => ({
  id,
  id_text: `server-${id}`,
  channel_id: 1,
  pub_date: null,
  item_flag_status_id: 1,
  item_about: { id: 1, item_id: id },
  item_chat: { id: 1, item_id: id, server: '' },
  item_license: { id: 1, item_id: id, identifier: '', url: null },
  item_location: { id: 1, item_id: id, name: null },
  item_season: { id: 1, item_id: id, channel_season_id: 1, title: null },
  item_content_links: [],
  item_enclosures: [],
  item_fundings: [],
  item_images: [],
  item_persons: [],
  item_social_interacts: [],
  item_soundbites: [],
  item_transcripts: [],
  item_txts: [],
  item_values: [],
  live_item: {
    id: 1,
    item_id: id,
    live_item_status: { id: statusId },
    live_item_status_id: statusId,
    start_time: new Date(startTimeMs).toISOString(),
  },
});

const rssItem = (
  id: string,
  channelIdText: string,
  statusId: LiveItemStatusEnum,
  startTimeMs: number,
  endTimeMs?: number
): AddByRSSLivestreamIndexItem => {
  const item = makeAddByRSSLivestreamIndexItem({
    id,
    channelIdText,
    startTimeMs,
  });
  return {
    ...item,
    liveItem: {
      ...item.liveItem,
      live_item_status: statusId,
      start_time: new Date(startTimeMs),
      ...(endTimeMs !== undefined ? { end_time: new Date(endTimeMs) } : {}),
    },
  };
};

const labels = (entries: SubscribedLivestreamEntry[]): string[] =>
  entries.map((entry) => `${entry.source}:${entry.item.id}`);

describe('selectUpcomingAddByRSSLivestreams', () => {
  it('keeps upcoming items of flagged feeds, live before scheduled, undated scheduled last', () => {
    const selected = selectUpcomingAddByRSSLivestreams(
      [
        rssItem('ended', 'flagged', LiveItemStatusEnum.Ended, 1000),
        rssItem('other-feed', 'other', LiveItemStatusEnum.Live, 1000),
        rssItem('scheduled-negative', 'flagged', LiveItemStatusEnum.Pending, -1),
        rssItem('scheduled-zero', 'flagged', LiveItemStatusEnum.Pending, 0),
        rssItem('scheduled', 'flagged', LiveItemStatusEnum.Pending, 5000),
        rssItem('live', 'flagged', LiveItemStatusEnum.Live, 9000),
      ],
      new Set(['flagged']),
      new Date(10_000)
    );

    expect(selected.map((item) => item.id)).toEqual([
      'live',
      'scheduled',
      'scheduled-negative',
      'scheduled-zero',
    ]);
  });

  it('leaves out a scheduled item whose start is more than a day before now, keeps one at the cutoff, and keeps an old live item', () => {
    const now = new Date('2026-06-13T12:00:00.000Z');
    const cutoffMs = now.getTime() - LIVE_ITEM_PENDING_VISIBILITY_MAX_AGE_MS;
    const tenDaysMs = 10 * 24 * 60 * 60 * 1000;

    const selected = selectUpcomingAddByRSSLivestreams(
      [
        rssItem('stale', 'flagged', LiveItemStatusEnum.Pending, cutoffMs - 1),
        rssItem('at-cutoff', 'flagged', LiveItemStatusEnum.Pending, cutoffMs),
        rssItem('old-live', 'flagged', LiveItemStatusEnum.Live, now.getTime() - tenDaysMs),
        rssItem(
          'old-live-with-end',
          'flagged',
          LiveItemStatusEnum.Live,
          now.getTime() - tenDaysMs,
          now.getTime() - tenDaysMs
        ),
      ],
      new Set(['flagged']),
      now
    );

    expect(selected.map((item) => item.id)).toEqual(['old-live', 'at-cutoff']);
  });
});

describe('mergeSubscribedLivestreamEntries', () => {
  it('orders page 1 live by latest start, then scheduled, and keeps the server row when the keys match', () => {
    const merged = mergeSubscribedLivestreamEntries({
      serverItems: [
        serverItem(1, LiveItemStatusEnum.Live, 3000),
        serverItem(2, LiveItemStatusEnum.Live, 2000),
      ],
      addByRSSItems: [
        rssItem('rss-live-earlier', 'flagged', LiveItemStatusEnum.Live, 1000),
        rssItem('rss-live-same', 'flagged', LiveItemStatusEnum.Live, 2000),
        rssItem('rss-scheduled', 'flagged', LiveItemStatusEnum.Pending, 100),
      ],
      page: 1,
    });

    expect(labels(merged)).toEqual([
      'server:1',
      'server:2',
      'add-by-rss:rss-live-same',
      'add-by-rss:rss-live-earlier',
      'add-by-rss:rss-scheduled',
    ]);
  });

  it('returns server rows only, in server order, on a later page', () => {
    const merged = mergeSubscribedLivestreamEntries({
      serverItems: [
        serverItem(1, LiveItemStatusEnum.Pending, 100),
        serverItem(2, LiveItemStatusEnum.Live, 50),
      ],
      addByRSSItems: [rssItem('rss-live', 'flagged', LiveItemStatusEnum.Live, 1)],
      page: 2,
    });

    expect(labels(merged)).toEqual(['server:1', 'server:2']);
  });

  it('returns server rows only when there are no Add by RSS items', () => {
    const merged = mergeSubscribedLivestreamEntries({
      serverItems: [serverItem(1, LiveItemStatusEnum.Pending, 100)],
      addByRSSItems: [],
      page: 1,
    });

    expect(labels(merged)).toEqual(['server:1']);
  });
});
