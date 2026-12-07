import type { Server } from 'http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { MediumEnum } from '@podverse/helpers';
import type {
  ORMContext,
  StatsPopularityRefreshMode,
  StatsPopularityRefreshTypeResult,
} from '@podverse/orm';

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

type EntityManager = ORMContext['dataSourceReadWrite']['manager'];

type PopularityCounts = {
  day_count: number;
  week_count: number;
  month_count: number;
  all_time_count: number;
};

const TABLES = {
  channel: {
    key: 'channel_id',
    daily: 'stats_daily_channel',
    popularity: 'stats_popularity_channel',
    events: 'stats_listen_event',
  },
  playlist: {
    key: 'playlist_id',
    daily: 'stats_daily_playlist',
    popularity: 'stats_popularity_playlist',
    events: 'stats_open_event',
  },
  account: {
    key: 'account_id',
    daily: 'stats_daily_account',
    popularity: 'stats_popularity_account',
    events: 'stats_open_event',
  },
} as const;

type TestEntityType = keyof typeof TABLES;

type OpenKind = 'playlist' | 'account';

type DailyRow = { day: string; listeners: number; allTime: number };

type SeededChannel = { channelId: number; itemId: number };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function rowsOf(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function asNumber(value: unknown): number {
  if (typeof value === 'number') {
    return value;
  }
  throw new Error('expected a number');
}

function eventTime(day: string): string {
  return `${day}T12:00:00.000Z`;
}

describe('Popularity range totals refresh (real database)', () => {
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let manager: EntityManager;
  const runId = Date.now();
  const createdAccountIds: number[] = [];
  const createdFeedIds: number[] = [];
  const createdPersonIds: number[] = [];

  let windowChannel: SeededChannel;
  let exclusionChannel: SeededChannel;
  let oldRowsChannel: SeededChannel;
  let staleAllTimeChannel: SeededChannel;
  let noDailyRowsChannel: SeededChannel;
  let allTimeOnlyChannel: SeededChannel;
  let playlistId: number;
  let profileAccountId: number;
  let flaggedListenerId: string;

  const query = async (sql: string, params: unknown[] = []): Promise<unknown> =>
    manager.query(sql, params);

  const refresh = async (
    today: string,
    mode: StatsPopularityRefreshMode
  ): Promise<StatsPopularityRefreshTypeResult[]> => {
    const { refreshStatsPopularity } = await import('@podverse/orm');
    return refreshStatsPopularity({ today, mode });
  };

  const resultFor = (
    results: StatsPopularityRefreshTypeResult[],
    entityType: StatsPopularityRefreshTypeResult['entityType']
  ): StatsPopularityRefreshTypeResult => {
    const result = results.find((entry) => entry.entityType === entityType);
    if (result === undefined) {
      throw new Error(`expected a refresh result for ${entityType}`);
    }
    return result;
  };

  const seedAccount = async (label: string): Promise<number> => {
    const { AccountService } = await import('@podverse/orm');
    const accountService = new AccountService();
    const email = `stats-popularity-refresh-${label}-${runId}@example.com`;
    await accountService.create({
      email,
      password: 'IntegrationTest1!',
      locale: 'en-US',
      terms_version: '2026-10-15',
    });
    const account = await accountService.getByEmail(email);
    if (!account) {
      throw new Error(`Failed to load account ${label}`);
    }
    createdAccountIds.push(account.id);
    return account.id;
  };

  const seedPerson = async (label: string, displayName: string): Promise<number> => {
    const idText = `pp${label}${String(runId).slice(-8)}`;
    const name = `${displayName} ${runId}`;
    const row = rowsOf(
      await query(
        `INSERT INTO person (id_text, name_key, display_name)
         VALUES ($1, public.person_name_key($2), $2)
         RETURNING id`,
        [idText, name]
      )
    )[0];
    const id = row === undefined ? undefined : row.id;
    if (typeof id === 'number' && Number.isInteger(id)) {
      createdPersonIds.push(id);
      return id;
    }
    if (typeof id === 'string' && /^[1-9][0-9]*$/.test(id)) {
      const parsed = Number(id);
      createdPersonIds.push(parsed);
      return parsed;
    }
    throw new Error(`expected a person id for ${label}`);
  };

  const creditItemPerson = async (
    itemId: number,
    personId: number,
    label: string
  ): Promise<void> => {
    const idText = `pp${label}${String(runId).slice(-8)}`;
    await query(
      `INSERT INTO item_person (item_id, name, role, person_group, person_id, person_id_text)
       VALUES ($1, $2, 'guest', 'cast', $3, $4)`,
      [itemId, `Person ${label} ${runId}`, personId, idText]
    );
  };

  const personPopularity = async (personId: number): Promise<PopularityCounts | null> => {
    const row = rowsOf(
      await query(
        `SELECT day_count, week_count, month_count, all_time_count
           FROM stats_popularity_person
          WHERE person_id = $1`,
        [personId]
      )
    )[0];
    if (row === undefined) {
      return null;
    }
    return {
      day_count: asNumber(row.day_count),
      week_count: asNumber(row.week_count),
      month_count: asNumber(row.month_count),
      all_time_count: asNumber(row.all_time_count),
    };
  };

  const seedListener = async (label: string): Promise<string> => {
    const accountId = await seedAccount(label);
    const row = rowsOf(
      await query(
        'INSERT INTO listener_identity.stats_listener (account_id) VALUES ($1) RETURNING listener_id::text AS listener_id',
        [accountId]
      )
    )[0];
    if (row === undefined || typeof row.listener_id !== 'string') {
      throw new Error(`expected a listener id for ${label}`);
    }
    return row.listener_id;
  };

  const seedChannel = async (label: string): Promise<SeededChannel> => {
    const { Channel, Feed, Item } = await import('@podverse/orm');
    const feedRepo = manager.getRepository(Feed);
    const feed = await feedRepo.save(
      feedRepo.create({
        url: `https://stats-popularity-refresh-${runId}-${label}.example.com/feed.xml`,
        podcast_index_id: 2_000_000_000 + (runId % 100_000_000) + createdFeedIds.length,
      })
    );
    createdFeedIds.push(feed.id);
    const channelRepo = manager.getRepository(Channel);
    const channel = await channelRepo.save(
      channelRepo.create({
        feed_id: feed.id,
        medium_id: MediumEnum.Podcast,
        title: `Stats popularity refresh ${label} ${runId}`,
      })
    );
    const itemRepo = manager.getRepository(Item);
    const item = await itemRepo.save(
      itemRepo.create({
        channel_id: String(channel.id),
        title: `Stats popularity refresh ${label} episode`,
        item_flag_status: { id: 1 },
        guid: `stats-popularity-refresh-${runId}-${label}`,
      })
    );
    return { channelId: channel.id, itemId: item.id };
  };

  const insertListen = async (
    listenerId: string,
    channel: SeededChannel,
    day: string,
    popularityCounted = true
  ): Promise<void> => {
    await query(
      `INSERT INTO stats_listen_event
         (created_at, listener_id, channel_id, item_id, popularity_counted)
       VALUES ($1::timestamptz, $2::uuid, $3, $4, $5)`,
      [eventTime(day), listenerId, channel.channelId, channel.itemId, popularityCounted]
    );
  };

  const insertOpen = async (
    listenerId: string,
    kind: OpenKind,
    entityId: number,
    day: string
  ): Promise<void> => {
    const { key } = TABLES[kind];
    await query(
      `INSERT INTO stats_open_event (created_at, listener_id, ${key})
       VALUES ($1::timestamptz, $2::uuid, $3)`,
      [eventTime(day), listenerId, entityId]
    );
  };

  const flagListener = async (listenerId: string, cleared: boolean): Promise<void> => {
    await query(
      `INSERT INTO stats_flagged_listener
         (listener_id, reason, flagged_at, cleared_at, cleared_by_admin_id)
       VALUES ($1::uuid, 'stored_cap_reached', now(), $2::timestamptz, $3)
       ON CONFLICT (listener_id) DO UPDATE
          SET cleared_at = EXCLUDED.cleared_at,
              cleared_by_admin_id = EXCLUDED.cleared_by_admin_id`,
      [listenerId, cleared ? new Date().toISOString() : null, cleared ? 1 : null]
    );
  };

  const insertDailyRows = async (
    entityType: TestEntityType,
    entityId: number,
    rows: DailyRow[]
  ): Promise<void> => {
    const { key, daily } = TABLES[entityType];
    for (const row of rows) {
      await query(
        `INSERT INTO ${daily} (${key}, day, listener_count, all_time_listener_count)
         VALUES ($1, $2::date, $3, $4)`,
        [entityId, row.day, row.listeners, row.allTime]
      );
    }
  };

  const setPopularityRow = async (
    entityType: TestEntityType,
    entityId: number,
    counts: PopularityCounts
  ): Promise<void> => {
    const { key, popularity } = TABLES[entityType];
    await query(
      `INSERT INTO ${popularity} (${key}, day_count, week_count, month_count, all_time_count)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (${key}) DO UPDATE
          SET day_count = EXCLUDED.day_count,
              week_count = EXCLUDED.week_count,
              month_count = EXCLUDED.month_count,
              all_time_count = EXCLUDED.all_time_count`,
      [entityId, counts.day_count, counts.week_count, counts.month_count, counts.all_time_count]
    );
  };

  const popularityRow = async (
    entityType: TestEntityType,
    entityId: number
  ): Promise<PopularityCounts | null> => {
    const { key, popularity } = TABLES[entityType];
    const row = rowsOf(
      await query(
        `SELECT day_count, week_count, month_count, all_time_count
           FROM ${popularity}
          WHERE ${key} = $1`,
        [entityId]
      )
    )[0];
    if (row === undefined) {
      return null;
    }
    return {
      day_count: asNumber(row.day_count),
      week_count: asNumber(row.week_count),
      month_count: asNumber(row.month_count),
      all_time_count: asNumber(row.all_time_count),
    };
  };

  const deleteStatsRows = async (entityType: TestEntityType, ids: number[]): Promise<void> => {
    const { key, daily, popularity } = TABLES[entityType];
    await query(`DELETE FROM ${daily} WHERE ${key} = ANY($1::int[])`, [ids]);
    await query(`DELETE FROM ${popularity} WHERE ${key} = ANY($1::int[])`, [ids]);
  };

  beforeAll(async () => {
    const started = await startTestApp();
    server = started.server;
    ormContext = started.ormContext;
    if (!ormContext) {
      throw new Error('ORM context required for the stats popularity refresh integration test');
    }
    manager = ormContext.dataSourceReadWrite.manager;

    windowChannel = await seedChannel('window');
    exclusionChannel = await seedChannel('exclusion');
    oldRowsChannel = await seedChannel('old-rows');
    staleAllTimeChannel = await seedChannel('stale-all-time');
    noDailyRowsChannel = await seedChannel('no-daily-rows');
    allTimeOnlyChannel = await seedChannel('all-time-only');

    const owner = await seedAccount('owner');
    profileAccountId = await seedAccount('profile');
    const { PlaylistService } = await import('@podverse/orm');
    const playlist = await new PlaylistService().getOrCreateDefaultLikesPlaylist(
      owner,
      MediumEnum.AV
    );
    playlistId = playlist.id;

    const listenerA = await seedListener('listener-a');
    const listenerB = await seedListener('listener-b');
    const listenerC = await seedListener('listener-c');
    const listenerD = await seedListener('listener-d');
    const listenerE = await seedListener('listener-e');
    const listenerF = await seedListener('listener-f');
    flaggedListenerId = await seedListener('listener-g');
    const staleListener = await seedListener('listener-stale');

    await insertListen(listenerA, windowChannel, '2001-06-30');
    await insertListen(listenerA, windowChannel, '2001-06-29');
    await insertListen(listenerA, windowChannel, '2001-06-05');
    await insertListen(listenerB, windowChannel, '2001-06-30');
    await insertListen(listenerB, windowChannel, '2001-06-30');
    await insertListen(listenerC, windowChannel, '2001-06-25');
    await insertListen(listenerD, windowChannel, '2001-05-20');
    await insertDailyRows('channel', windowChannel.channelId, [
      { day: '2001-06-30', listeners: 2, allTime: 2 },
      { day: '2001-06-29', listeners: 1, allTime: 1 },
      { day: '2001-06-25', listeners: 1, allTime: 1 },
      { day: '2001-06-05', listeners: 1, allTime: 1 },
      { day: '2001-05-20', listeners: 1, allTime: 1 },
      { day: '2001-01-10', listeners: 3, allTime: 3 },
    ]);

    await insertListen(listenerE, exclusionChannel, '2001-06-30');
    await insertListen(listenerF, exclusionChannel, '2001-06-30', false);
    await insertListen(flaggedListenerId, exclusionChannel, '2001-06-30');
    await flagListener(flaggedListenerId, false);
    await insertDailyRows('channel', exclusionChannel.channelId, [
      { day: '2001-06-30', listeners: 3, allTime: 3 },
    ]);

    await insertDailyRows('channel', oldRowsChannel.channelId, [
      { day: '2001-03-01', listeners: 4, allTime: 4 },
      { day: '2001-02-01', listeners: 6, allTime: 6 },
    ]);

    await insertListen(staleListener, staleAllTimeChannel, '2001-06-20');
    await insertDailyRows('channel', staleAllTimeChannel.channelId, [
      { day: '2001-06-20', listeners: 4, allTime: 4 },
      { day: '2001-06-10', listeners: 2, allTime: 2 },
    ]);

    await insertDailyRows('channel', allTimeOnlyChannel.channelId, [
      { day: '2001-06-30', listeners: 5, allTime: 2 },
    ]);

    await insertOpen(listenerA, 'playlist', playlistId, '2001-06-30');
    await insertOpen(listenerB, 'playlist', playlistId, '2001-06-30');
    await insertOpen(listenerC, 'playlist', playlistId, '2001-06-28');
    await insertDailyRows('playlist', playlistId, [
      { day: '2001-06-30', listeners: 2, allTime: 2 },
      { day: '2001-06-28', listeners: 1, allTime: 1 },
      { day: '2001-05-01', listeners: 5, allTime: 5 },
    ]);

    await insertOpen(listenerA, 'account', profileAccountId, '2001-06-29');
    await insertOpen(listenerA, 'account', profileAccountId, '2001-06-15');
    await insertOpen(listenerB, 'account', profileAccountId, '2001-06-15');
    await insertDailyRows('account', profileAccountId, [
      { day: '2001-06-29', listeners: 1, allTime: 1 },
      { day: '2001-06-15', listeners: 2, allTime: 2 },
    ]);
  }, 60000);

  afterAll(async () => {
    if (ormContext) {
      await deleteStatsRows(
        'channel',
        [
          windowChannel,
          exclusionChannel,
          oldRowsChannel,
          staleAllTimeChannel,
          noDailyRowsChannel,
          allTimeOnlyChannel,
        ].map((seeded) => seeded.channelId)
      );
      await deleteStatsRows('playlist', [playlistId]);
      await deleteStatsRows('account', [profileAccountId]);
      const { AccountService } = await import('@podverse/orm');
      const accountService = new AccountService();
      for (const accountId of createdAccountIds) {
        await accountService.delete(accountId);
      }
      if (createdFeedIds.length > 0) {
        await query('DELETE FROM feed WHERE id = ANY($1::int[])', [createdFeedIds]);
      }
      if (createdPersonIds.length > 0) {
        await query('DELETE FROM person WHERE id = ANY($1::int[])', [createdPersonIds]);
      }
    }
    await stopTestApp(server, ormContext);
  });

  it('counts distinct listeners per window, not listener-days', async () => {
    await refresh('2001-06-30', 'recent');

    expect(await popularityRow('channel', windowChannel.channelId)).toEqual({
      day_count: 2,
      week_count: 3,
      month_count: 3,
      all_time_count: 9,
    });
  });

  it('writes no rows when an identical recent run follows', async () => {
    const results = await refresh('2001-06-30', 'recent');

    expect(resultFor(results, 'channel').rowsWritten).toBe(0);
  });

  it('leaves out events that are not popularity-counted and listeners with an uncleared flag, and counts them again after a clear', async () => {
    await refresh('2001-06-30', 'recent');

    expect(await popularityRow('channel', exclusionChannel.channelId)).toEqual({
      day_count: 1,
      week_count: 1,
      month_count: 1,
      all_time_count: 3,
    });

    await flagListener(flaggedListenerId, true);
    await refresh('2001-06-30', 'recent');

    expect(await popularityRow('channel', exclusionChannel.channelId)).toEqual({
      day_count: 2,
      week_count: 2,
      month_count: 2,
      all_time_count: 3,
    });
  });

  it('zeroes the windows and keeps the all-time total once the month window holds no counted events', async () => {
    await refresh('2001-08-15', 'recent');

    expect(await popularityRow('channel', windowChannel.channelId)).toEqual({
      day_count: 0,
      week_count: 0,
      month_count: 0,
      all_time_count: 9,
    });
  });

  it('creates no row in recent mode for an entity with only old daily rows, and full mode creates it', async () => {
    expect(await popularityRow('channel', oldRowsChannel.channelId)).toBeNull();

    await refresh('2001-06-30', 'full');

    expect(await popularityRow('channel', oldRowsChannel.channelId)).toEqual({
      day_count: 0,
      week_count: 0,
      month_count: 0,
      all_time_count: 10,
    });
    expect(await popularityRow('channel', windowChannel.channelId)).toEqual({
      day_count: 2,
      week_count: 3,
      month_count: 3,
      all_time_count: 9,
    });
  });

  it('keeps a stored all-time total in recent mode without a daily row today or yesterday, and full mode corrects it', async () => {
    await setPopularityRow('channel', staleAllTimeChannel.channelId, {
      day_count: 0,
      week_count: 0,
      month_count: 0,
      all_time_count: 999,
    });

    await refresh('2001-06-30', 'recent');

    expect(await popularityRow('channel', staleAllTimeChannel.channelId)).toEqual({
      day_count: 0,
      week_count: 0,
      month_count: 1,
      all_time_count: 999,
    });

    await refresh('2001-06-30', 'full');

    expect(await popularityRow('channel', staleAllTimeChannel.channelId)).toEqual({
      day_count: 0,
      week_count: 0,
      month_count: 1,
      all_time_count: 6,
    });
  });

  it('sets all four counts to zero in full mode on a row whose entity has no daily rows and no counted events', async () => {
    await setPopularityRow('channel', noDailyRowsChannel.channelId, {
      day_count: 1,
      week_count: 2,
      month_count: 3,
      all_time_count: 4,
    });

    const results = await refresh('2001-06-30', 'full');

    expect(resultFor(results, 'channel').rowsZeroed).toBeGreaterThanOrEqual(1);
    expect(await popularityRow('channel', noDailyRowsChannel.channelId)).toEqual({
      day_count: 0,
      week_count: 0,
      month_count: 0,
      all_time_count: 0,
    });
  });

  it('sums all_time_listener_count, not listener_count', async () => {
    await refresh('2001-06-30', 'recent');

    expect(await popularityRow('channel', allTimeOnlyChannel.channelId)).toEqual({
      day_count: 0,
      week_count: 0,
      month_count: 0,
      all_time_count: 2,
    });
  });

  it('refreshes playlist and profile range totals from open events', async () => {
    await refresh('2001-06-30', 'recent');

    expect(await popularityRow('playlist', playlistId)).toEqual({
      day_count: 2,
      week_count: 3,
      month_count: 3,
      all_time_count: 8,
    });
    expect(await popularityRow('account', profileAccountId)).toEqual({
      day_count: 1,
      week_count: 1,
      month_count: 2,
      all_time_count: 3,
    });
  });

  it('adds an all-time mark on an existing person row and counts a person seen for the first time', async () => {
    const existingChannel = await seedChannel('person-existing');
    const newChannel = await seedChannel('person-new');
    const existingListener = await seedListener('person-existing');
    const newListener = await seedListener('person-new');
    const existingPersonId = await seedPerson('ex', 'Existing person');
    const newPersonId = await seedPerson('nw', 'New person');

    await creditItemPerson(existingChannel.itemId, existingPersonId, 'ex');
    await creditItemPerson(newChannel.itemId, newPersonId, 'nw');
    await query(
      `INSERT INTO stats_popularity_person
         (person_id, day_count, week_count, month_count, all_time_count)
       VALUES ($1, 0, 0, 0, 4)`,
      [existingPersonId]
    );
    await insertListen(existingListener, existingChannel, '2001-06-30');
    await insertListen(newListener, newChannel, '2001-06-30');

    await refresh('2001-06-30', 'recent');

    expect(await personPopularity(existingPersonId)).toEqual({
      day_count: 1,
      week_count: 1,
      month_count: 1,
      all_time_count: 5,
    });
    expect(await personPopularity(newPersonId)).toEqual({
      day_count: 1,
      week_count: 1,
      month_count: 1,
      all_time_count: 1,
    });

    await refresh('2001-06-30', 'recent');

    expect(await personPopularity(existingPersonId)).toEqual({
      day_count: 1,
      week_count: 1,
      month_count: 1,
      all_time_count: 5,
    });
    expect(await personPopularity(newPersonId)).toEqual({
      day_count: 1,
      week_count: 1,
      month_count: 1,
      all_time_count: 1,
    });
  });
});
