import { randomUUID } from 'node:crypto';

import type { Server } from 'http';
import request from 'supertest';
import type { EntityManager } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { CategoryEnum, LiveItemStatusEnum, MediumEnum } from '@podverse/helpers';
import type { ORMContext } from '@podverse/orm';
import { ItemFlagStatusStatusEnum, ItemService } from '@podverse/orm';

import { getBaseApiUrl, startTestApp, stopTestApp } from './helpers/index.js';

vi.mock('@podverse/orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@podverse/orm')>();

  class MockCategoryService {
    async setCategoryCache(): Promise<void> {}
  }

  return {
    ...actual,
    CategoryService: MockCategoryService,
  };
});

type SeedChannelInput = {
  mediumId: MediumEnum;
  publicVisible: boolean;
  categoryId?: number;
};

type SeedItemInput = {
  channelId: number;
  title: string;
  pubDate: string;
  weekCount?: number;
  live?: { statusId: LiveItemStatusEnum; start: Date };
};

type ListBody = {
  data?: { id_text: string }[];
  meta?: { page: number; count: number; limit: number };
};

const token = `dfit${randomUUID().replaceAll('-', '').slice(0, 8)}`;
const matchTitle = `Dfit ${token} Episode`;
const matchQuery = matchTitle.toLowerCase();
const musicTitle = `Dfit ${token} Track`;
const musicQuery = musicTitle.toLowerCase();
const literalTitle = `Pct ${token} 100%_Ok`;
const wildcardTitle = `Pct ${token} 100XOk`;
const upcomingTitle = `Dfit ${token} On Air`;
const upcomingQuery = upcomingTitle.toLowerCase();
const categoryTerm = `CatOnly ${token}`;
const categoryInsideTitle = `Inside ${token} Leaf`;
const categoryOutsideTitle = `${categoryTerm} Outside`;
const farPubDate = '9999-12-31T00:00:00.000Z';
const topWeekCount = 2147483647;

let podcastIndexSlot = 0;

function nextPodcastIndexId(): number {
  podcastIndexSlot += 1;
  const hex = randomUUID().replaceAll('-', '').slice(0, 6);
  const parsed = Number.parseInt(hex, 16) % 200_000_000;
  return 1_720_000_000 + parsed + podcastIndexSlot;
}

function httpsFeedUrl(): string {
  return `https://directory-filter-item-${randomUUID()}.example.com/feed.xml`;
}

function idTexts(body: ListBody): string[] {
  if (!Array.isArray(body.data)) {
    throw new Error('Item list response is missing data');
  }
  return body.data.map((row) => row.id_text);
}

describe('Directory filter on item lists', () => {
  let app: import('express').Express | undefined;
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let recentUrl = '';
  let categoryRecentUrl = '';
  let categoryTopUrl = '';
  let upcomingUrl = '';
  const seededFeedIds: number[] = [];

  let episodeId = '';
  let liveEpisodeId = '';
  let hiddenId = '';
  let literalId = '';
  let wildcardId = '';
  let musicId = '';
  let upcomingLiveId = '';
  let upcomingPlainId = '';
  let orderPendingId = '';
  let orderStaleId = '';
  let categoryInsideId = '';
  let categoryOutsideId = '';

  function requireManager(): EntityManager {
    if (!ormContext) {
      throw new Error('ORM context required');
    }
    return ormContext.dataSourceReadWrite.manager;
  }

  function requireApp(): import('express').Express {
    if (!app) {
      throw new Error('App required');
    }
    return app;
  }

  async function seedChannel(input: SeedChannelInput): Promise<{ id: number; idText: string }> {
    const manager = requireManager();
    const { Channel, Feed } = await import('@podverse/orm');
    const feedRepo = manager.getRepository(Feed);
    const feed = await feedRepo.save(
      feedRepo.create({
        url: httpsFeedUrl(),
        podcast_index_id: nextPodcastIndexId(),
      })
    );
    seededFeedIds.push(feed.id);
    const channelRepo = manager.getRepository(Channel);
    const channel = await channelRepo.save(
      channelRepo.create({
        feed_id: feed.id,
        medium_id: input.mediumId,
        title: `Directory filter item ${token}`,
      })
    );
    await manager.query(
      `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
       VALUES ($1, true, $2, true)`,
      [feed.id, input.publicVisible]
    );
    await manager.query(`INSERT INTO channel_about (channel_id) VALUES ($1)`, [channel.id]);
    if (input.categoryId !== undefined) {
      await manager.query(
        `INSERT INTO channel_category (channel_id, category_id) VALUES ($1, $2)`,
        [channel.id, input.categoryId]
      );
    }
    return { id: channel.id, idText: channel.id_text };
  }

  async function seedItem(input: SeedItemInput): Promise<string> {
    const manager = requireManager();
    const { Item } = await import('@podverse/orm');
    const itemRepo = manager.getRepository(Item);
    const item = await itemRepo.save(
      itemRepo.create({
        channel_id: String(input.channelId),
        title: input.title,
        item_flag_status: { id: ItemFlagStatusStatusEnum.Active },
        guid: `https://directory-filter-item-${randomUUID()}.example.com/item`,
        pub_date: new Date(input.pubDate),
      })
    );
    if (input.weekCount !== undefined) {
      await manager.query(
        `INSERT INTO stats_popularity_item
           (item_id, day_count, week_count, month_count, all_time_count)
         VALUES ($1, 0, $2, 0, 0)`,
        [item.id, input.weekCount]
      );
    }
    if (input.live !== undefined) {
      await manager.query(
        `INSERT INTO live_item (item_id, live_item_status_id, start_time) VALUES ($1, $2, $3)`,
        [item.id, input.live.statusId, input.live.start]
      );
    }
    return item.id_text;
  }

  beforeAll(async () => {
    const started = await startTestApp();
    app = started.app;
    server = started.server;
    ormContext = started.ormContext;
    if (!ormContext) {
      throw new Error('ORM context required for the item directory filter integration test');
    }
    const baseUrl = await getBaseApiUrl();
    recentUrl = `${baseUrl}/item/global/recent`;
    categoryRecentUrl = `${baseUrl}/item/category/recent`;
    categoryTopUrl = `${baseUrl}/item/category/top`;
    upcomingUrl = `${baseUrl}/live-item/global/upcoming`;

    const show = await seedChannel({
      mediumId: MediumEnum.Podcast,
      publicVisible: true,
    });
    const hiddenShow = await seedChannel({
      mediumId: MediumEnum.Podcast,
      publicVisible: false,
    });
    const musicShow = await seedChannel({
      mediumId: MediumEnum.Music,
      publicVisible: true,
    });
    const artsShow = await seedChannel({
      mediumId: MediumEnum.Podcast,
      publicVisible: true,
      categoryId: CategoryEnum.Arts,
    });
    const outsideShow = await seedChannel({
      mediumId: MediumEnum.Podcast,
      publicVisible: true,
    });

    episodeId = await seedItem({
      channelId: show.id,
      title: matchTitle,
      pubDate: '2024-06-01T00:00:00.000Z',
    });
    liveEpisodeId = await seedItem({
      channelId: show.id,
      title: `${matchTitle} Live`,
      pubDate: '2024-06-02T00:00:00.000Z',
      live: { statusId: LiveItemStatusEnum.Live, start: new Date() },
    });
    hiddenId = await seedItem({
      channelId: hiddenShow.id,
      title: `${matchTitle} Hidden`,
      pubDate: '2024-06-03T00:00:00.000Z',
    });
    literalId = await seedItem({
      channelId: show.id,
      title: literalTitle,
      pubDate: '2024-06-04T00:00:00.000Z',
    });
    wildcardId = await seedItem({
      channelId: show.id,
      title: wildcardTitle,
      pubDate: '2024-06-05T00:00:00.000Z',
    });
    musicId = await seedItem({
      channelId: musicShow.id,
      title: musicTitle,
      pubDate: '2024-06-06T00:00:00.000Z',
    });
    upcomingLiveId = await seedItem({
      channelId: show.id,
      title: upcomingTitle,
      pubDate: '2024-06-07T00:00:00.000Z',
      live: { statusId: LiveItemStatusEnum.Live, start: new Date() },
    });
    upcomingPlainId = await seedItem({
      channelId: show.id,
      title: upcomingTitle,
      pubDate: '2024-06-08T00:00:00.000Z',
    });
    orderPendingId = await seedItem({
      channelId: show.id,
      title: `Dfit ${token} Later`,
      pubDate: '2024-06-09T00:00:00.000Z',
      live: {
        statusId: LiveItemStatusEnum.Pending,
        start: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      },
    });
    orderStaleId = await seedItem({
      channelId: show.id,
      title: `Dfit ${token} Stale`,
      pubDate: '2024-06-10T00:00:00.000Z',
      live: {
        statusId: LiveItemStatusEnum.Pending,
        start: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      },
    });
    categoryInsideId = await seedItem({
      channelId: artsShow.id,
      title: categoryInsideTitle,
      pubDate: farPubDate,
      weekCount: topWeekCount,
    });
    categoryOutsideId = await seedItem({
      channelId: outsideShow.id,
      title: categoryOutsideTitle,
      pubDate: farPubDate,
      weekCount: topWeekCount,
    });
  }, 120000);

  afterAll(async () => {
    if (ormContext && seededFeedIds.length > 0) {
      await ormContext.dataSourceReadWrite.query(`DELETE FROM feed WHERE id = ANY($1::int[])`, [
        seededFeedIds,
      ]);
    }
    await stopTestApp(server, ormContext);
  });

  it('A term matches a public episode title and leaves live and hidden items out.', async () => {
    const res = await request(requireApp())
      .get(recentUrl)
      .query({ medium: 'av', page: 1, q: matchQuery });
    expect(res.status).toBe(200);
    const ids = idTexts(res.body);
    expect(ids).toContain(episodeId);
    expect(ids).not.toContain(liveEpisodeId);
    expect(ids).not.toContain(hiddenId);
  });

  it('Percent and underscore in an item title match only that title.', async () => {
    const res = await request(requireApp())
      .get(recentUrl)
      .query({ medium: 'av', page: 1, q: literalTitle });
    expect(res.status).toBe(200);
    const ids = idTexts(res.body);
    expect(ids).toContain(literalId);
    expect(ids).not.toContain(wildcardId);
  });

  it('A music term matches a track and leaves the episode out.', async () => {
    const res = await request(requireApp())
      .get(recentUrl)
      .query({ medium: 'music', page: 1, q: musicQuery });
    expect(res.status).toBe(200);
    const ids = idTexts(res.body);
    expect(ids).toContain(musicId);
    expect(ids).not.toContain(episodeId);
  });

  it('Upcoming matches a live item title and leaves an item with no live row out.', async () => {
    const res = await request(requireApp())
      .get(upcomingUrl)
      .query({ medium: 'all', page: 1, q: upcomingQuery });
    expect(res.status).toBe(200);
    const ids = idTexts(res.body);
    expect(ids).toContain(upcomingLiveId);
    expect(ids).not.toContain(upcomingPlainId);
  });

  it('Upcoming id order keeps the window and drops an id outside it.', async () => {
    const rows = await new ItemService().getManyUpcomingLiveItems(
      { skip: 5, take: 1 },
      {
        channelIds: null,
        mediumType: 'all',
        idTexts: [orderPendingId, upcomingLiveId, orderStaleId],
      }
    );
    expect(rows.map((row) => row.id_text)).toEqual([orderPendingId, upcomingLiveId]);

    const empty = await new ItemService().getManyUpcomingLiveItems(
      {},
      { channelIds: null, mediumType: 'all', idTexts: [] }
    );
    expect(empty).toEqual([]);
  });

  it('Category recent and category top ignore the term.', async () => {
    const recentWithout = await request(requireApp()).get(categoryRecentUrl).query({
      medium: 'av',
      category: 'arts',
      page: 1,
    });
    const recentWith = await request(requireApp()).get(categoryRecentUrl).query({
      medium: 'av',
      category: 'arts',
      page: 1,
      q: categoryTerm,
    });
    expect(recentWithout.status).toBe(200);
    expect(recentWith.status).toBe(200);
    expect(recentWith.body).toEqual(recentWithout.body);
    expect(idTexts(recentWith.body)).toContain(categoryInsideId);
    expect(idTexts(recentWith.body)).not.toContain(categoryOutsideId);

    const topWithout = await request(requireApp()).get(categoryTopUrl).query({
      medium: 'av',
      category: 'arts',
      page: 1,
      range: 'week',
    });
    const topWith = await request(requireApp()).get(categoryTopUrl).query({
      medium: 'av',
      category: 'arts',
      page: 1,
      range: 'week',
      q: categoryTerm,
    });
    expect(topWithout.status).toBe(200);
    expect(topWith.status).toBe(200);
    expect(topWith.body).toEqual(topWithout.body);
    const topIds = idTexts(topWith.body);
    expect(topIds.length).toBeGreaterThan(0);
    expect(topIds).toContain(categoryInsideId);
    expect(topIds).not.toContain(categoryOutsideId);
  });
});
