import { randomUUID } from 'node:crypto';

import type { Server } from 'http';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { LiveItemStatusEnum, MediumEnum, SharableStatusEnum } from '@podverse/helpers';
import type { DirectoryFilterNote, ORMContext } from '@podverse/orm';

import { startTestApp, stopTestApp } from './helpers/index.js';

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

type SeededChannel = {
  feedId: number;
  channelId: number;
  channelIdText: string;
};

const PASSWORD = 'IntegrationTest1!';

describe('directory filter feed index', () => {
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let accountId: number | null = null;
  let applied: DirectoryFilterNote[][] = [];
  const feedIds: number[] = [];
  const runId = randomUUID();
  let podcastIndexSlot = 0;

  const requireOrm = (): ORMContext => {
    if (!ormContext) {
      throw new Error('ORM context required');
    }
    return ormContext;
  };

  const nextPodcastIndexId = (): number => {
    podcastIndexSlot += 1;
    const hex = randomUUID().replaceAll('-', '').slice(0, 6);
    const parsed = Number.parseInt(hex, 16) % 200_000_000;
    return 1_810_000_000 + parsed + podcastIndexSlot;
  };

  const nextIdText = (prefix: string): string => {
    const body = randomUUID().replaceAll('-', '').slice(0, 10);
    return `${prefix}${body}`.slice(0, 12);
  };

  const seedChannel = async (
    title: string,
    publicVisible: boolean,
    withAbout: boolean
  ): Promise<SeededChannel> => {
    const { Channel, Feed } = await import('@podverse/orm');
    const manager = requireOrm().dataSourceReadWrite.manager;
    const feedRepo = manager.getRepository(Feed);
    const feed = await feedRepo.save(
      feedRepo.create({
        url: `https://directory-filter-feed-${randomUUID()}.example.com/feed.xml`,
        podcast_index_id: nextPodcastIndexId(),
      })
    );
    feedIds.push(feed.id);
    const channelRepo = manager.getRepository(Channel);
    const channel = await channelRepo.save(
      channelRepo.create({
        feed_id: feed.id,
        medium_id: MediumEnum.Podcast,
        title,
      })
    );
    await manager.query(
      `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
       VALUES ($1, true, $2, true)`,
      [feed.id, publicVisible]
    );
    if (withAbout) {
      await manager.query(
        `INSERT INTO channel_about (channel_id, last_pub_date) VALUES ($1, NULL)`,
        [channel.id]
      );
    }
    return { feedId: feed.id, channelId: channel.id, channelIdText: channel.id_text };
  };

  const loadFeed = async (feedId: number) => {
    const { loadDirectoryFilterSync } = await import('@podverse/directory-filter-index');
    return loadDirectoryFilterSync([{ kind: 'feed', id: String(feedId), op: 'sync', wait: false }]);
  };

  const indexChange = (
    changes: Awaited<ReturnType<typeof loadFeed>>,
    indexUid: Awaited<ReturnType<typeof loadFeed>>[number]['indexUid']
  ) => changes.find((entry) => entry.indexUid === indexUid);

  beforeAll(async () => {
    const started = await startTestApp();
    server = started.server;
    ormContext = started.ormContext;
    if (!ormContext) {
      throw new Error('ORM context required for the directory filter feed index test');
    }

    const { AccountService, flushDirectoryFilterPending, setDirectoryFilterIndexBridge } =
      await import('@podverse/orm');
    const email = `directory-filter-feed-${runId}@example.com`;
    const accountService = new AccountService();
    await accountService.create({
      email,
      password: PASSWORD,
      locale: 'en-US',
    });
    const account = await accountService.getByEmail(email);
    if (!account) {
      throw new Error('expected the seeded account');
    }
    accountId = account.id;
    setDirectoryFilterIndexBridge({
      enabled: () => true,
      apply: async () => 'ok',
    });
    await flushDirectoryFilterPending();
    setDirectoryFilterIndexBridge(null);
  }, 120000);

  // Startup registers the directory filter bridge. Install the test bridge after that.
  beforeEach(async () => {
    applied = [];
    const { setDirectoryFilterIndexBridge } = await import('@podverse/orm');
    setDirectoryFilterIndexBridge({
      enabled: () => true,
      apply: async (notes) => {
        applied.push([...notes]);
        return 'ok';
      },
    });
  });

  afterEach(async () => {
    const { flushDirectoryFilterPending, setDirectoryFilterIndexBridge } =
      await import('@podverse/orm');
    await flushDirectoryFilterPending();
    setDirectoryFilterIndexBridge(null);
  });

  afterAll(async () => {
    try {
      if (ormContext && feedIds.length > 0) {
        await ormContext.dataSourceReadWrite.query(`DELETE FROM feed WHERE id = ANY($1::int[])`, [
          feedIds,
        ]);
      }
      if (accountId !== null) {
        const { AccountService, flushDirectoryFilterPending, setDirectoryFilterIndexBridge } =
          await import('@podverse/orm');
        setDirectoryFilterIndexBridge({
          enabled: () => true,
          apply: async () => 'ok',
        });
        await new AccountService().delete(accountId);
        await flushDirectoryFilterPending();
        setDirectoryFilterIndexBridge(null);
      }
    } finally {
      await stopTestApp(server, ormContext);
    }
  });

  it('indexes a visible channel and drops a hidden or about-less one', async () => {
    const title = `Directory ${runId.slice(0, 8)}`;
    const channel = await seedChannel(title, true, true);
    const visible = await loadFeed(channel.feedId);
    expect(indexChange(visible, 'directory-channels')).toEqual({
      indexUid: 'directory-channels',
      upserts: [
        {
          id: channel.channelIdText,
          values: {
            text: title,
            popularity: 0,
            mediumId: MediumEnum.Podcast,
          },
        },
      ],
      deletes: [],
      wait: false,
    });

    const manager = requireOrm().dataSourceReadWrite.manager;
    await manager.query(`UPDATE feed_policy SET public_visible = false WHERE feed_id = $1`, [
      channel.feedId,
    ]);
    const hidden = await loadFeed(channel.feedId);
    expect(indexChange(hidden, 'directory-channels')).toEqual({
      indexUid: 'directory-channels',
      upserts: [],
      deletes: [channel.channelIdText],
      wait: false,
    });

    await manager.query(`UPDATE feed_policy SET public_visible = true WHERE feed_id = $1`, [
      channel.feedId,
    ]);
    await manager.query(`DELETE FROM channel_about WHERE channel_id = $1`, [channel.channelId]);
    const withoutAbout = await loadFeed(channel.feedId);
    expect(indexChange(withoutAbout, 'directory-channels')).toEqual({
      indexUid: 'directory-channels',
      upserts: [],
      deletes: [channel.channelIdText],
      wait: false,
    });
  }, 60000);

  it('indexes an active item, a live item, and a public clip, and drops the rest', async () => {
    const showTitle = `Directory show ${runId.slice(0, 8)}`;
    const itemTitle = `Directory episode ${runId.slice(0, 8)}`;
    const clipTitle = `Directory clip ${runId.slice(0, 8)}`;
    const channel = await seedChannel(showTitle, true, true);
    const { Item, ItemFlagStatusStatusEnum } = await import('@podverse/orm');
    const manager = requireOrm().dataSourceReadWrite.manager;
    const itemRepo = manager.getRepository(Item);
    const item = await itemRepo.save(
      itemRepo.create({
        channel_id: String(channel.channelId),
        title: itemTitle,
        item_flag_status: { id: ItemFlagStatusStatusEnum.Active },
        guid: `https://directory-filter-${randomUUID()}.example.com/item`,
      })
    );

    const active = await loadFeed(channel.feedId);
    const activeItem = indexChange(active, 'directory-items');
    expect(activeItem?.deletes).toEqual([]);
    expect(activeItem?.upserts).toEqual([
      {
        id: item.id_text,
        values: {
          text: itemTitle,
          popularity: 0,
          mediumId: MediumEnum.Podcast,
          live: false,
        },
      },
    ]);

    await manager.query(
      `INSERT INTO live_item (item_id, live_item_status_id, start_time) VALUES ($1, $2, now())`,
      [item.id, LiveItemStatusEnum.Live]
    );
    const live = await loadFeed(channel.feedId);
    expect(indexChange(live, 'directory-items')?.upserts).toEqual([
      {
        id: item.id_text,
        values: {
          text: itemTitle,
          popularity: 0,
          mediumId: MediumEnum.Podcast,
          live: true,
        },
      },
    ]);

    if (accountId === null) {
      throw new Error('expected the seeded account');
    }
    const publicClipId = nextIdText('dfp');
    const unlistedClipId = nextIdText('dfu');
    const privateClipId = nextIdText('dfv');
    await manager.query(
      `INSERT INTO clip
         (id_text, account_id, item_id, start_time, created_at, sharable_status_id, title)
       VALUES ($1, $2, $3, 0, now(), $4, $5), ($6, $2, $3, 0, now(), $7, $8),
              ($9, $2, $3, 0, now(), $10, $11)`,
      [
        publicClipId,
        accountId,
        item.id,
        SharableStatusEnum.Public,
        clipTitle,
        unlistedClipId,
        SharableStatusEnum.Unlisted,
        `${clipTitle} unlisted`,
        privateClipId,
        SharableStatusEnum.Private,
        `${clipTitle} private`,
      ]
    );
    const withClips = await loadFeed(channel.feedId);
    const clipChange = indexChange(withClips, 'directory-clips');
    expect(clipChange?.upserts).toEqual([
      {
        id: publicClipId,
        values: {
          text: clipTitle,
          popularity: 0,
          mediumId: MediumEnum.Podcast,
        },
      },
    ]);
    expect([...(clipChange?.deletes ?? [])].sort()).toEqual([unlistedClipId, privateClipId].sort());

    await manager.query(`UPDATE item SET item_flag_status_id = $2 WHERE id = $1`, [
      item.id,
      ItemFlagStatusStatusEnum.Archived,
    ]);
    const archived = await loadFeed(channel.feedId);
    const archivedItem = indexChange(archived, 'directory-items');
    expect(archivedItem?.upserts).toEqual([]);
    expect(archivedItem?.deletes).toEqual([item.id_text]);
  }, 60000);

  it('flushes a title save immediately and waits when the feed is hidden', async () => {
    const title = `Directory hook ${runId.slice(0, 8)}`;
    const channel = await seedChannel(title, true, true);
    const { ChannelService, FeedService, flushDirectoryFilterPending } =
      await import('@podverse/orm');
    const channelService = new ChannelService();
    expect(applied).toEqual([]);
    await channelService.update(channel.channelId, {
      title: `${title} updated`,
      sortable_title: `${title} updated`,
      medium_id: MediumEnum.Podcast,
    });
    expect(applied).toEqual([]);
    await flushDirectoryFilterPending();
    expect(applied).toEqual([
      [{ kind: 'feed', id: String(channel.feedId), op: 'sync', wait: false }],
    ]);

    const manager = requireOrm().dataSourceReadWrite.manager;
    await manager.query(
      `INSERT INTO feed_condition (feed_id, feed_condition_type_id, is_active, source)
       SELECT $1, id, true, 'auto'
       FROM feed_condition_type
       WHERE condition_key = 'manual_block'`,
      [channel.feedId]
    );
    const policy = await new FeedService().refreshFeedPolicy(channel.feedId);
    expect(policy.public_visible).toBe(false);
    expect(applied).toHaveLength(2);
    const flushed = applied[1] ?? [];
    expect(flushed.filter((note) => note.kind === 'feed')).toEqual([
      { kind: 'feed', id: String(channel.feedId), op: 'sync', wait: true },
    ]);
  }, 60000);

  it('deletes removed items and the clips that pointed at them', async () => {
    const channel = await seedChannel(`Directory delete ${runId.slice(0, 8)}`, true, true);
    const { Item, ItemFlagStatusStatusEnum, ItemService } = await import('@podverse/orm');
    const manager = requireOrm().dataSourceReadWrite.manager;
    const itemRepo = manager.getRepository(Item);
    const item = await itemRepo.save(
      itemRepo.create({
        channel_id: String(channel.channelId),
        title: `Directory removed ${runId.slice(0, 8)}`,
        item_flag_status: { id: ItemFlagStatusStatusEnum.Active },
        guid: `https://directory-filter-${randomUUID()}.example.com/removed`,
      })
    );
    if (accountId === null) {
      throw new Error('expected the seeded account');
    }
    const firstClipId = nextIdText('dfa');
    const secondClipId = nextIdText('dfb');
    await manager.query(
      `INSERT INTO clip
         (id_text, account_id, item_id, start_time, created_at, sharable_status_id, title)
       VALUES ($1, $2, $3, 0, now(), $4, $5), ($6, $2, $3, 0, now(), $7, $8)`,
      [
        firstClipId,
        accountId,
        item.id,
        SharableStatusEnum.Public,
        'Kept clip',
        secondClipId,
        SharableStatusEnum.Private,
        'Private clip',
      ]
    );

    expect(applied).toEqual([]);
    await new ItemService().deleteMany([item.id]);
    expect(applied).toHaveLength(1);
    const notes = applied[0] ?? [];
    expect(notes).toContainEqual({
      kind: 'feed',
      id: String(channel.feedId),
      op: 'sync',
      wait: false,
    });
    expect(notes).toContainEqual({
      kind: 'item',
      id: item.id_text,
      op: 'delete',
      wait: false,
    });
    expect(notes).toContainEqual({
      kind: 'clip',
      id: firstClipId,
      op: 'delete',
      wait: false,
    });
    expect(notes).toContainEqual({
      kind: 'clip',
      id: secondClipId,
      op: 'delete',
      wait: false,
    });
  }, 60000);
});
