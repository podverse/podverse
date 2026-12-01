import { randomUUID } from 'node:crypto';

import type { Server } from 'http';
import request from 'supertest';
import type { EntityManager } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { CategoryEnum, MediumEnum, SharableStatusEnum } from '@podverse/helpers';
import type { ORMContext } from '@podverse/orm';
import { ClipService, ItemFlagStatusStatusEnum } from '@podverse/orm';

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

type SeedClipInput = {
  itemId: number;
  title: string;
  status: SharableStatusEnum;
  createdAt?: Date;
};

type ListBody = {
  data?: { id_text: string }[];
};

const token = `dfcq${randomUUID().replaceAll('-', '').slice(0, 8)}`;
const matchTitle = `Dfcq ${token} Clip`;
const matchQuery = matchTitle.toLowerCase();
const literalTitle = `Pct ${token} 100%_Ok`;
const wildcardTitle = `Pct ${token} 100XOk`;
const categoryTerm = `CatOnly ${token}`;
const categoryInsideTitle = `Inside ${token} Leaf`;
const categoryOutsideTitle = `${categoryTerm} Outside`;
const categoryCreatedAt = new Date('9999-12-31T00:00:00.000Z');

let podcastIndexSlot = 0;

function nextPodcastIndexId(): number {
  podcastIndexSlot += 1;
  const hex = randomUUID().replaceAll('-', '').slice(0, 6);
  const parsed = Number.parseInt(hex, 16) % 200_000_000;
  return 1_840_000_000 + parsed + podcastIndexSlot;
}

function nextClipId(): string {
  return `c${randomUUID().replaceAll('-', '').slice(0, 10)}`;
}

function httpsFeedUrl(): string {
  return `https://directory-filter-clip-${randomUUID()}.example.com/feed.xml`;
}

function idTexts(body: ListBody): string[] {
  if (!Array.isArray(body.data)) {
    throw new Error('Clip list response is missing data');
  }
  return body.data.map((row) => row.id_text);
}

describe('Directory filter on clip lists', () => {
  let app: import('express').Express | undefined;
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let accountId = 0;
  let recentUrl = '';
  let categoryRecentUrl = '';
  const seededFeedIds: number[] = [];

  let matchId = '';
  let unlistedId = '';
  let hiddenId = '';
  let literalId = '';
  let wildcardId = '';
  let orderSecond = '';
  let orderFirst = '';
  let orderPrivate = '';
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

  async function seedChannel(input: SeedChannelInput): Promise<number> {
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
        title: `Directory filter clip ${token}`,
      })
    );
    await manager.query(
      `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
       VALUES ($1, true, $2, true)`,
      [feed.id, input.publicVisible]
    );
    await manager.query(`INSERT INTO channel_about (channel_id, last_pub_date) VALUES ($1, $2)`, [
      channel.id,
      '2024-06-01',
    ]);
    if (input.categoryId !== undefined) {
      await manager.query(
        `INSERT INTO channel_category (channel_id, category_id) VALUES ($1, $2)`,
        [channel.id, input.categoryId]
      );
    }
    return channel.id;
  }

  async function seedItem(channelId: number): Promise<number> {
    const manager = requireManager();
    const { Item } = await import('@podverse/orm');
    const itemRepo = manager.getRepository(Item);
    const item = await itemRepo.save(
      itemRepo.create({
        channel_id: String(channelId),
        title: `Directory filter clip item ${token}`,
        item_flag_status: { id: ItemFlagStatusStatusEnum.Active },
        guid: `https://directory-filter-clip-${randomUUID()}.example.com/item`,
      })
    );
    return item.id;
  }

  async function seedClip(input: SeedClipInput): Promise<string> {
    const idText = nextClipId();
    await requireManager().query(
      `INSERT INTO clip
         (id_text, account_id, item_id, start_time, created_at, sharable_status_id, title)
       VALUES ($1, $2, $3, 0, $4, $5, $6)`,
      [idText, accountId, input.itemId, input.createdAt ?? new Date(), input.status, input.title]
    );
    return idText;
  }

  beforeAll(async () => {
    const started = await startTestApp();
    app = started.app;
    server = started.server;
    ormContext = started.ormContext;
    if (!ormContext) {
      throw new Error('ORM context required for the clip directory filter integration test');
    }
    const baseUrl = await getBaseApiUrl();
    recentUrl = `${baseUrl}/clip/public/recent`;
    categoryRecentUrl = `${baseUrl}/clip/public/category/recent`;

    const { AccountService } = await import('@podverse/orm');
    const accountService = new AccountService();
    const email = `directory-filter-clip-${token}@example.com`;
    await accountService.create({
      email,
      password: 'IntegrationTest1!',
      locale: 'en-US',
      terms_version: '2026-10-15',
    });
    const account = await accountService.getByEmail(email);
    if (!account) {
      throw new Error('expected the seeded account');
    }
    accountId = account.id;

    const showId = await seedChannel({
      mediumId: MediumEnum.Podcast,
      publicVisible: true,
    });
    const hiddenShowId = await seedChannel({
      mediumId: MediumEnum.Podcast,
      publicVisible: false,
    });
    const categoryShowId = await seedChannel({
      mediumId: MediumEnum.Podcast,
      publicVisible: true,
      categoryId: CategoryEnum.TrueCrime,
    });
    const outsideShowId = await seedChannel({
      mediumId: MediumEnum.Podcast,
      publicVisible: true,
    });

    const showItemId = await seedItem(showId);
    const hiddenItemId = await seedItem(hiddenShowId);
    const categoryItemId = await seedItem(categoryShowId);
    const outsideItemId = await seedItem(outsideShowId);

    matchId = await seedClip({
      itemId: showItemId,
      title: matchTitle,
      status: SharableStatusEnum.Public,
    });
    unlistedId = await seedClip({
      itemId: showItemId,
      title: matchTitle,
      status: SharableStatusEnum.Unlisted,
    });
    hiddenId = await seedClip({
      itemId: hiddenItemId,
      title: matchTitle,
      status: SharableStatusEnum.Public,
    });
    literalId = await seedClip({
      itemId: showItemId,
      title: literalTitle,
      status: SharableStatusEnum.Public,
    });
    wildcardId = await seedClip({
      itemId: showItemId,
      title: wildcardTitle,
      status: SharableStatusEnum.Public,
    });
    orderSecond = await seedClip({
      itemId: showItemId,
      title: `Order ${token} Second`,
      status: SharableStatusEnum.Public,
    });
    orderFirst = await seedClip({
      itemId: showItemId,
      title: `Order ${token} First`,
      status: SharableStatusEnum.Public,
    });
    orderPrivate = await seedClip({
      itemId: showItemId,
      title: `Order ${token} Private`,
      status: SharableStatusEnum.Private,
    });
    categoryInside = await seedClip({
      itemId: categoryItemId,
      title: categoryInsideTitle,
      status: SharableStatusEnum.Public,
      createdAt: categoryCreatedAt,
    });
    categoryOutside = await seedClip({
      itemId: outsideItemId,
      title: categoryOutsideTitle,
      status: SharableStatusEnum.Public,
      createdAt: categoryCreatedAt,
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

  it('A term matches a public clip title and leaves an unlisted clip and a hidden feed out.', async () => {
    const res = await request(requireApp())
      .get(recentUrl)
      .query({ medium: 'av', page: 1, q: matchQuery });
    expect(res.status).toBe(200);
    const ids = idTexts(res.body);
    expect(ids).toContain(matchId);
    expect(ids).not.toContain(unlistedId);
    expect(ids).not.toContain(hiddenId);
  });

  it('Percent and underscore in a clip title match only that title.', async () => {
    const res = await request(requireApp())
      .get(recentUrl)
      .query({ medium: 'av', page: 1, q: literalTitle });
    expect(res.status).toBe(200);
    const ids = idTexts(res.body);
    expect(ids).toContain(literalId);
    expect(ids).not.toContain(wildcardId);
  });

  it('Category recent ignores the term.', async () => {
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
  });

  it('Id order is kept and a private clip is dropped.', async () => {
    const clips = await new ClipService().getManyPublic(
      'av',
      null,
      { skip: 5, take: 1 },
      {
        idTexts: [orderSecond, orderFirst, orderPrivate],
      }
    );
    expect(clips.map((clip) => clip.id_text)).toEqual([orderSecond, orderFirst]);

    const empty = await new ClipService().getManyPublic('av', null, {}, { idTexts: [] });
    expect(empty).toEqual([]);
  });
});
