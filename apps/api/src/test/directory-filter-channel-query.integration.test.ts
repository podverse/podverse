import { randomUUID } from 'node:crypto';

import type { Server } from 'http';
import request from 'supertest';
import type { EntityManager } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { CategoryEnum, MediumEnum, PAGINATION } from '@podverse/helpers';
import type { ORMContext } from '@podverse/orm';
import { ChannelService } from '@podverse/orm';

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
  title: string;
  mediumId: MediumEnum;
  lastPubDate: string | null;
  publicVisible: boolean;
  withAbout: boolean;
  categoryId?: number;
  weekCount?: number;
};

type ListBody = {
  data?: { id_text: string }[];
  meta?: { page: number; count: number; limit: number };
};

const token = `dfch${randomUUID().replaceAll('-', '').slice(0, 8)}`;
const matchTitle = `Dfch ${token} Show`;
const matchQuery = matchTitle.toLowerCase();
const literalTitle = `Pct ${token} 100%_Ok`;
const wildcardTitle = `Pct ${token} 100XOk`;
const categoryTerm = `CatOnly ${token}`;
const categoryInsideTitle = `Inside ${token} Leaf`;
const categoryOutsideTitle = `${categoryTerm} Outside`;

let podcastIndexSlot = 0;

function nextPodcastIndexId(): number {
  podcastIndexSlot += 1;
  const hex = randomUUID().replaceAll('-', '').slice(0, 6);
  const parsed = Number.parseInt(hex, 16) % 200_000_000;
  return 1_600_000_000 + parsed + podcastIndexSlot;
}

function httpsFeedUrl(): string {
  return `https://directory-filter-channel-${randomUUID()}.example.com/feed.xml`;
}

function idTexts(body: ListBody): string[] {
  if (!Array.isArray(body.data)) {
    throw new Error('Channel list response is missing data');
  }
  return body.data.map((row) => row.id_text);
}

describe('Directory filter on channel lists', () => {
  let app: import('express').Express | undefined;
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let recentUrl = '';
  let categoryRecentUrl = '';
  let categoryTopUrl = '';
  const seededFeedIds: number[] = [];

  let matchId = '';
  let hiddenId = '';
  let unparsedId = '';
  let literalId = '';
  let wildcardId = '';
  let orderSecond = '';
  let orderFirst = '';
  let orderHidden = '';
  let categoryInside = '';
  let categoryOutside = '';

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

  async function seedChannel(input: SeedChannelInput): Promise<string> {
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
        title: input.title,
      })
    );
    await manager.query(
      `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
       VALUES ($1, true, $2, true)`,
      [feed.id, input.publicVisible]
    );
    if (input.withAbout) {
      await manager.query(`INSERT INTO channel_about (channel_id, last_pub_date) VALUES ($1, $2)`, [
        channel.id,
        input.lastPubDate,
      ]);
    }
    if (input.categoryId !== undefined) {
      await manager.query(
        `INSERT INTO channel_category (channel_id, category_id) VALUES ($1, $2)`,
        [channel.id, input.categoryId]
      );
    }
    if (input.weekCount !== undefined) {
      await manager.query(
        `INSERT INTO stats_popularity_channel
           (channel_id, day_count, week_count, month_count, all_time_count)
         VALUES ($1, 0, $2, 0, 0)`,
        [channel.id, input.weekCount]
      );
    }
    return channel.id_text;
  }

  beforeAll(async () => {
    const started = await startTestApp();
    app = started.app;
    server = started.server;
    ormContext = started.ormContext;
    if (!ormContext) {
      throw new Error('ORM context required for the channel directory filter integration test');
    }
    const baseUrl = await getBaseApiUrl();
    recentUrl = `${baseUrl}/channel/global/recent`;
    categoryRecentUrl = `${baseUrl}/channel/category/recent`;
    categoryTopUrl = `${baseUrl}/channel/category/top`;

    matchId = await seedChannel({
      title: matchTitle,
      mediumId: MediumEnum.Podcast,
      lastPubDate: '2024-01-01',
      publicVisible: true,
      withAbout: true,
    });
    hiddenId = await seedChannel({
      title: `${matchTitle} Hidden`,
      mediumId: MediumEnum.Podcast,
      lastPubDate: '2024-02-01',
      publicVisible: false,
      withAbout: true,
    });
    unparsedId = await seedChannel({
      title: `${matchTitle} Draft`,
      mediumId: MediumEnum.Podcast,
      lastPubDate: null,
      publicVisible: true,
      withAbout: false,
    });
    literalId = await seedChannel({
      title: literalTitle,
      mediumId: MediumEnum.Podcast,
      lastPubDate: '2024-03-01',
      publicVisible: true,
      withAbout: true,
    });
    wildcardId = await seedChannel({
      title: wildcardTitle,
      mediumId: MediumEnum.Podcast,
      lastPubDate: '2024-04-01',
      publicVisible: true,
      withAbout: true,
    });
    orderSecond = await seedChannel({
      title: `Order ${token} Second`,
      mediumId: MediumEnum.Podcast,
      lastPubDate: '2024-05-01',
      publicVisible: true,
      withAbout: true,
    });
    orderFirst = await seedChannel({
      title: `Order ${token} First`,
      mediumId: MediumEnum.Podcast,
      lastPubDate: '2024-06-01',
      publicVisible: true,
      withAbout: true,
    });
    orderHidden = await seedChannel({
      title: `Order ${token} Hidden`,
      mediumId: MediumEnum.Podcast,
      lastPubDate: '2024-07-01',
      publicVisible: false,
      withAbout: true,
    });
    categoryInside = await seedChannel({
      title: categoryInsideTitle,
      mediumId: MediumEnum.Podcast,
      lastPubDate: '9999-12-31',
      publicVisible: true,
      withAbout: true,
      categoryId: CategoryEnum.TrueCrime,
      weekCount: 2147483647,
    });
    categoryOutside = await seedChannel({
      title: categoryOutsideTitle,
      mediumId: MediumEnum.Podcast,
      lastPubDate: '9999-12-31',
      publicVisible: true,
      withAbout: true,
      weekCount: 2147483647,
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

  it('A term matches a public title and leaves hidden and unparsed channels out.', async () => {
    const res = await request(requireApp())
      .get(recentUrl)
      .query({ medium: 'av', page: 1, q: matchQuery });
    expect(res.status).toBe(200);
    const ids = idTexts(res.body);
    expect(ids).toContain(matchId);
    expect(ids).not.toContain(hiddenId);
    expect(ids).not.toContain(unparsedId);
  });

  it('Percent and underscore in a title match only that title.', async () => {
    const res = await request(requireApp())
      .get(recentUrl)
      .query({ medium: 'av', page: 1, q: literalTitle });
    expect(res.status).toBe(200);
    const ids = idTexts(res.body);
    expect(ids).toContain(literalId);
    expect(ids).not.toContain(wildcardId);
  });

  it('Global recent without a term returns the page shape.', async () => {
    const res = await request(requireApp()).get(recentUrl).query({ medium: 'av', page: 1 });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.meta).toEqual({
      page: 1,
      count: expect.any(Number),
      limit: PAGINATION.DEFAULT_LIMIT,
    });
  });

  it('Category recent and category top ignore the term.', async () => {
    const recentWithout = await request(requireApp()).get(categoryRecentUrl).query({
      medium: 'av',
      category: 'truecrime',
      page: 1,
    });
    const recentWith = await request(requireApp()).get(categoryRecentUrl).query({
      medium: 'av',
      category: 'truecrime',
      page: 1,
      q: categoryTerm,
    });
    expect(recentWithout.status).toBe(200);
    expect(recentWith.status).toBe(200);
    expect(recentWith.body).toEqual(recentWithout.body);
    expect(idTexts(recentWith.body)).toContain(categoryInside);
    expect(idTexts(recentWith.body)).not.toContain(categoryOutside);

    const topWithout = await request(requireApp()).get(categoryTopUrl).query({
      medium: 'av',
      category: 'truecrime',
      page: 1,
      range: 'week',
    });
    const topWith = await request(requireApp()).get(categoryTopUrl).query({
      medium: 'av',
      category: 'truecrime',
      page: 1,
      range: 'week',
      q: categoryTerm,
    });
    expect(topWithout.status).toBe(200);
    expect(topWith.status).toBe(200);
    expect(topWith.body).toEqual(topWithout.body);
    const topIds = idTexts(topWith.body);
    expect(topIds.length).toBeGreaterThan(0);
    expect(topIds).toContain(categoryInside);
    expect(topIds).not.toContain(categoryOutside);
  });

  it('Id order is kept, a non-public feed is dropped, and skip is not applied.', async () => {
    const channels = await new ChannelService().getMany({ skip: 5, take: 1 }, 'av', null, {
      idTexts: [orderSecond, orderFirst, orderHidden],
    });
    expect(channels.map((channel) => channel.id_text)).toEqual([orderSecond, orderFirst]);
  });
});
