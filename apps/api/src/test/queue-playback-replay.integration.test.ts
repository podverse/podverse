import type { Server } from 'http';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { MediumEnum } from '@podverse/helpers';
import type { ORMContext } from '@podverse/orm';

import { authHeaders, getBaseApiUrl, startTestApp, stopTestApp } from './helpers/index.js';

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

/**
 * Timestamps are anchored in the past because the server clamps client timestamps that sit beyond
 * its own clock, which would collapse the ordering these tests are about.
 */
const MINUTE_MS = 60_000;
const isoMinutesAgo = (minutes: number): string =>
  new Date(Date.now() - minutes * MINUTE_MS).toISOString();

type PlaybackAccount = {
  accountId: number;
  accountIdText: string;
  queueIdText: string;
};

type PlaybackFixture = {
  addByRssAccount: PlaybackAccount;
  arrivalOrderAccount: PlaybackAccount;
  oneAtATimeAccount: PlaybackAccount;
  replayAccount: PlaybackAccount;
  itemIdTexts: [string, string, string];
  itemTitles: [string, string, string];
};

async function seedPlaybackFixture(ormContext: ORMContext): Promise<PlaybackFixture> {
  const { AccountService, Channel, Feed, Item, QueueService } = await import('@podverse/orm');

  const manager = ormContext.dataSourceReadWrite.manager;
  const runId = Date.now();

  const feedRepo = manager.getRepository(Feed);
  const feed = await feedRepo.save(
    feedRepo.create({
      url: `https://queue-playback-replay-${runId}.example.com/feed.xml`,
      podcast_index_id: 910_000_000 + (runId % 89_000_000),
    })
  );

  const channelRepo = manager.getRepository(Channel);
  const channel = await channelRepo.save(
    channelRepo.create({
      feed_id: feed.id,
      medium_id: MediumEnum.AV,
      title: 'Queue playback replay channel',
    })
  );

  const itemRepo = manager.getRepository(Item);
  const itemTitles: [string, string, string] = [
    'Playback replay item one',
    'Playback replay item two',
    'Playback replay item three',
  ];
  const itemIdTexts: string[] = [];
  for (const [index, title] of itemTitles.entries()) {
    const item = await itemRepo.save(
      itemRepo.create({
        channel_id: String(channel.id),
        title,
        item_flag_status: { id: 1 },
        guid: `queue-playback-replay-${runId}-${index}@example.com`,
      })
    );
    itemIdTexts.push(item.id_text);
  }

  const [firstItemIdText, secondItemIdText, thirdItemIdText] = itemIdTexts;
  if (
    firstItemIdText === undefined ||
    secondItemIdText === undefined ||
    thirdItemIdText === undefined
  ) {
    throw new Error('Expected three seeded playback items');
  }

  const accountService = new AccountService();
  const queueService = new QueueService();

  const seedAccount = async (label: string): Promise<PlaybackAccount> => {
    const email = `queue-playback-replay-${label}-${runId}@example.com`;
    await accountService.create({
      email,
      password: 'IntegrationTest1!',
      locale: 'en-US',
      terms_version: '2026-10-15',
    });
    const account = await accountService.getByEmail(email);
    if (!account) {
      throw new Error(`Failed to load account after create: ${label}`);
    }
    const queues = await queueService.getAllPrivate(account.id);
    const avQueue = queues.find((queue) => queue.medium_id === MediumEnum.AV);
    if (!avQueue) {
      throw new Error(`Expected AV queue for account: ${label}`);
    }
    return {
      accountId: account.id,
      accountIdText: account.id_text,
      queueIdText: avQueue.id_text,
    };
  };

  return {
    addByRssAccount: await seedAccount('add-by-rss'),
    arrivalOrderAccount: await seedAccount('arrival'),
    itemIdTexts: [firstItemIdText, secondItemIdText, thirdItemIdText],
    itemTitles,
    oneAtATimeAccount: await seedAccount('one-at-a-time'),
    replayAccount: await seedAccount('replay'),
  };
}

type PlaybackWrite = {
  itemIdText: string;
  lastPlayedAt: string;
  playbackPosition: number;
};

/** State that must match between a replayed batch and the same writes applied one at a time. */
type ComparableRow = {
  completed: boolean;
  lastPlayedAt: string | null;
  listPosition: string;
  playbackPosition: string;
  title: string | null;
};

describe('queue playback writes and replay (real QueueResourceService)', () => {
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let app: import('express').Express;
  let queueBase: string;
  let fixture: PlaybackFixture;

  const postNowPlaying = async (account: PlaybackAccount, write: PlaybackWrite) =>
    request(app)
      .post(`${queueBase}/${account.queueIdText}/item/${write.itemIdText}/now-playing`)
      .set(authHeaders(account.accountId, account.accountIdText))
      .send({
        last_played_at: write.lastPlayedAt,
        media_file_duration: 300,
        playback_event_kind: 'play',
        playback_position: write.playbackPosition,
      });

  const postReplay = async (account: PlaybackAccount, writes: PlaybackWrite[]) =>
    request(app)
      .post(`${queueBase}/${account.queueIdText}/playback-events/replay`)
      .set(authHeaders(account.accountId, account.accountIdText))
      .send({
        events: writes.map((write) => ({
          item_id_text: write.itemIdText,
          last_played_at: write.lastPlayedAt,
          media_file_duration: 300,
          playback_event_kind: 'play',
          playback_position: write.playbackPosition,
        })),
      });

  const getHistoryRows = async (account: PlaybackAccount): Promise<ComparableRow[]> => {
    const res = await request(app)
      .get(`${queueBase}/${account.queueIdText}/resources/history-paginated`)
      .set(authHeaders(account.accountId, account.accountIdText));
    expect(res.status).toBe(200);
    return res.body.data.map(
      (row: {
        completed?: boolean;
        item?: { title?: string | null } | null;
        last_played_at?: string | null;
        list_position?: string | number;
        playback_position?: string | number;
      }): ComparableRow => ({
        completed: row.completed === true,
        lastPlayedAt:
          row.last_played_at !== null && row.last_played_at !== undefined
            ? new Date(row.last_played_at).toISOString()
            : null,
        listPosition: String(row.list_position),
        playbackPosition: String(Number(row.playback_position)),
        title: row.item?.title ?? null,
      })
    );
  };

  const getNowPlayingTitle = async (account: PlaybackAccount): Promise<string | null> => {
    const res = await request(app)
      .get(`${queueBase}/${account.queueIdText}/resources/now-playing`)
      .set(authHeaders(account.accountId, account.accountIdText));
    expect(res.status).toBe(200);
    const body: { item?: { title?: string | null } | null } | null = res.body;
    if (body === null) {
      return null;
    }
    return body.item?.title ?? null;
  };

  type AddByRssPlaybackRow = {
    hashId: string | null;
    listPosition: number;
    playbackPosition: string;
    title: string | null;
  };

  const readResourceTitle = (value: unknown): string | null => {
    if (value === null || typeof value !== 'object' || !('title' in value)) {
      return null;
    }
    return typeof value.title === 'string' ? value.title : null;
  };

  const readAddByRssPlaybackRow = (value: unknown): AddByRssPlaybackRow | null => {
    if (value === null || typeof value !== 'object' || !('playback_position' in value)) {
      return null;
    }
    const hash = 'add_by_rss_hash_id' in value ? value.add_by_rss_hash_id : null;
    const listPosition = 'list_position' in value ? Number(value.list_position) : Number.NaN;
    const resourceData =
      'add_by_rss_resource_data' in value ? value.add_by_rss_resource_data : null;
    return {
      hashId: typeof hash === 'string' ? hash : null,
      listPosition,
      playbackPosition: String(Number(value.playback_position)),
      title: readResourceTitle(resourceData),
    };
  };

  const getNowPlayingAddByRss = async (
    account: PlaybackAccount
  ): Promise<AddByRssPlaybackRow | null> => {
    const res = await request(app)
      .get(`${queueBase}/${account.queueIdText}/resources/now-playing`)
      .set(authHeaders(account.accountId, account.accountIdText));
    expect(res.status).toBe(200);
    return readAddByRssPlaybackRow(res.body);
  };

  const getAddByRssHistory = async (account: PlaybackAccount): Promise<AddByRssPlaybackRow[]> => {
    const res = await request(app)
      .get(`${queueBase}/${account.queueIdText}/resources/history-paginated`)
      .set(authHeaders(account.accountId, account.accountIdText));
    expect(res.status).toBe(200);
    const data: unknown = res.body?.data;
    if (!Array.isArray(data)) {
      return [];
    }
    return data.flatMap((row) => {
      const parsed = readAddByRssPlaybackRow(row);
      return parsed === null ? [] : [parsed];
    });
  };

  beforeAll(async () => {
    const started = await startTestApp();
    app = started.app;
    server = started.server;
    ormContext = started.ormContext;
    if (!ormContext) {
      throw new Error('ORM context required for queue playback replay integration test');
    }
    fixture = await seedPlaybackFixture(ormContext);
    queueBase = `${await getBaseApiUrl()}/queue`;
  }, 60000);

  afterAll(async () => {
    await stopTestApp(server, ormContext);
  });

  it('orders history by when playback happened, not by when writes arrived', async () => {
    const { arrivalOrderAccount, itemIdTexts, itemTitles } = fixture;

    // Arrival order deliberately disagrees with playback order.
    for (const write of [
      { itemIdText: itemIdTexts[0], lastPlayedAt: isoMinutesAgo(30), playbackPosition: 11.5 },
      { itemIdText: itemIdTexts[2], lastPlayedAt: isoMinutesAgo(10), playbackPosition: 33.5 },
      { itemIdText: itemIdTexts[1], lastPlayedAt: isoMinutesAgo(20), playbackPosition: 22.5 },
    ]) {
      const res = await postNowPlaying(arrivalOrderAccount, write);
      expect(res.status).toBe(201);
    }

    const rows = await getHistoryRows(arrivalOrderAccount);

    expect(rows.map((row) => row.title)).toEqual([itemTitles[2], itemTitles[1], itemTitles[0]]);
    expect(rows.map((row) => row.playbackPosition)).toEqual(['33.5', '22.5', '11.5']);
  });

  it('replays an out-of-order batch to the same state as one-at-a-time chronological writes', async () => {
    const { itemIdTexts, itemTitles, oneAtATimeAccount, replayAccount } = fixture;

    const chronologicalWrites: [PlaybackWrite, PlaybackWrite, PlaybackWrite] = [
      { itemIdText: itemIdTexts[0], lastPlayedAt: isoMinutesAgo(30), playbackPosition: 11.5 },
      { itemIdText: itemIdTexts[1], lastPlayedAt: isoMinutesAgo(20), playbackPosition: 22.5 },
      { itemIdText: itemIdTexts[2], lastPlayedAt: isoMinutesAgo(10), playbackPosition: 33.5 },
    ];

    for (const write of chronologicalWrites) {
      const res = await postNowPlaying(oneAtATimeAccount, write);
      expect(res.status).toBe(201);
    }

    // Same events, shuffled, delivered as one batch.
    const replayRes = await postReplay(replayAccount, [
      chronologicalWrites[2],
      chronologicalWrites[0],
      chronologicalWrites[1],
    ]);
    expect(replayRes.status).toBe(200);

    const oneAtATimeRows = await getHistoryRows(oneAtATimeAccount);
    const replayRows = await getHistoryRows(replayAccount);

    expect(replayRows).toEqual(oneAtATimeRows);

    // Sorting by timestamp is what makes the batch equivalent: the newest event ends up
    // now-playing even though it was first in the submitted array.
    expect(await getNowPlayingTitle(replayAccount)).toBe(itemTitles[2]);
    expect(await getNowPlayingTitle(oneAtATimeAccount)).toBe(itemTitles[2]);
  });

  it('replays Add by RSS events that send the hash, the resource data, or both', async () => {
    const { addByRssAccount } = fixture;
    const resourceDataOnly = {
      enclosure_url: 'https://queue-playback-replay.example.com/resource-only.mp3',
      feed_url: 'https://queue-playback-replay.example.com/feed.xml',
      guid: 'queue-playback-replay-resource-only',
      title: 'Resource data only',
    };
    const hashAndResourceData = {
      enclosure_url: 'https://queue-playback-replay.example.com/hash-and-data.mp3',
      feed_url: 'https://queue-playback-replay.example.com/feed.xml',
      guid: 'queue-playback-replay-hash-and-data',
      title: 'Hash plus resource data',
    };

    const created = await request(app)
      .post(`${queueBase}/${addByRssAccount.queueIdText}/playback-events/replay`)
      .set(authHeaders(addByRssAccount.accountId, addByRssAccount.accountIdText))
      .send({
        events: [
          {
            add_by_rss_resource_data: resourceDataOnly,
            last_played_at: isoMinutesAgo(30),
            media_file_duration: 300,
            playback_event_kind: 'play',
            playback_position: 11.5,
          },
          {
            add_by_rss_hash_id: 'client-hash-ignored-when-resource-data-is-present',
            add_by_rss_resource_data: hashAndResourceData,
            last_played_at: isoMinutesAgo(20),
            media_file_duration: 300,
            playback_event_kind: 'play',
            playback_position: 22.5,
          },
        ],
      });
    expect(created.status).toBe(200);

    const nowPlayingAfterCreate = await getNowPlayingAddByRss(addByRssAccount);
    expect(nowPlayingAfterCreate?.title).toBe('Hash plus resource data');
    expect(nowPlayingAfterCreate?.playbackPosition).toBe('22.5');

    const historyAfterCreate = (await getAddByRssHistory(addByRssAccount)).filter(
      (row) => row.listPosition < 0
    );
    expect(historyAfterCreate.map((row) => row.title)).toEqual(['Resource data only']);
    const resourceOnlyHash = historyAfterCreate[0]?.hashId;
    if (typeof resourceOnlyHash !== 'string' || resourceOnlyHash.length === 0) {
      throw new Error('Expected the resource-data replay row to store a hash');
    }

    const hashOnly = await request(app)
      .post(`${queueBase}/${addByRssAccount.queueIdText}/playback-events/replay`)
      .set(authHeaders(addByRssAccount.accountId, addByRssAccount.accountIdText))
      .send({
        events: [
          {
            add_by_rss_hash_id: resourceOnlyHash,
            last_played_at: isoMinutesAgo(10),
            media_file_duration: 300,
            playback_event_kind: 'play',
            playback_position: 33.5,
          },
        ],
      });
    expect(hashOnly.status).toBe(200);

    const nowPlayingAfterHash = await getNowPlayingAddByRss(addByRssAccount);
    expect(nowPlayingAfterHash).toEqual({
      hashId: resourceOnlyHash,
      listPosition: 0,
      playbackPosition: '33.5',
      title: 'Resource data only',
    });

    const historyAfterHash = (await getAddByRssHistory(addByRssAccount)).filter(
      (row) => row.listPosition < 0
    );
    expect(historyAfterHash.map((row) => row.title)).toEqual(['Hash plus resource data']);
    expect(historyAfterHash.map((row) => row.playbackPosition)).toEqual(['22.5']);
  });

  it('puts a replayed Add by RSS episode first in history and ignores an older timestamp', async () => {
    const { addByRssAccount } = fixture;
    const target = {
      enclosure_url: 'https://queue-playback-replay.example.com/history-order-target.mp3',
      feed_url: 'https://queue-playback-replay.example.com/feed.xml',
      guid: 'history-order-target',
      title: 'History order target',
    };
    const other = {
      enclosure_url: 'https://queue-playback-replay.example.com/history-order-other.mp3',
      feed_url: 'https://queue-playback-replay.example.com/feed.xml',
      guid: 'history-order-other',
      title: 'History order other',
    };

    const postAddByRssPlay = (resourceData: typeof target, lastPlayedAt: string) =>
      request(app)
        .post(`${queueBase}/${addByRssAccount.queueIdText}/playback-events/replay`)
        .set(authHeaders(addByRssAccount.accountId, addByRssAccount.accountIdText))
        .send({
          events: [
            {
              add_by_rss_resource_data: resourceData,
              last_played_at: lastPlayedAt,
              media_file_duration: 300,
              playback_event_kind: 'play',
              playback_position: 4,
            },
          ],
        });

    const readFirstHistoryRow = async (): Promise<{ playedAtMs: number; title: string }> => {
      const res = await request(app)
        .get(`${queueBase}/${addByRssAccount.queueIdText}/resources/history-paginated`)
        .set(authHeaders(addByRssAccount.accountId, addByRssAccount.accountIdText));
      expect(res.status).toBe(200);
      const row: unknown = Array.isArray(res.body?.data) ? res.body.data[0] : null;
      if (row === null || typeof row !== 'object') {
        throw new Error('Expected a history row');
      }
      const resourceData = 'add_by_rss_resource_data' in row ? row.add_by_rss_resource_data : null;
      const title =
        resourceData !== null &&
        typeof resourceData === 'object' &&
        'title' in resourceData &&
        typeof resourceData.title === 'string'
          ? resourceData.title
          : null;
      const playedAt = 'last_played_at' in row ? row.last_played_at : null;
      if (title === null || typeof playedAt !== 'string') {
        throw new Error('Expected the first history row to carry a title and last_played_at');
      }
      return { playedAtMs: Date.parse(playedAt), title };
    };

    expect((await postAddByRssPlay(target, isoMinutesAgo(8))).status).toBe(200);
    expect((await postAddByRssPlay(other, isoMinutesAgo(3))).status).toBe(200);
    expect((await readFirstHistoryRow()).title).toBe('History order other');

    expect((await postAddByRssPlay(target, isoMinutesAgo(1))).status).toBe(200);
    const replayed = await readFirstHistoryRow();
    expect(replayed.title).toBe('History order target');
    expect(replayed.playedAtMs).toBeGreaterThan(Date.now() - 2 * MINUTE_MS);

    expect((await postAddByRssPlay(target, isoMinutesAgo(40))).status).toBe(200);
    const afterOlderTimestamp = await readFirstHistoryRow();
    expect(afterOlderTimestamp.title).toBe('History order target');
    expect(afterOlderTimestamp.playedAtMs).toBe(replayed.playedAtMs);
  });
});
