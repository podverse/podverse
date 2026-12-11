/**
 * POST /playlist/private/contains returns the caller's playlist ids that hold one resource.
 */
import type { Server } from 'http';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  COOKIE_WRITE_INTENT_HEADER,
  COOKIE_WRITE_INTENT_VALUE,
  getAddByRSSHashIdsForResourceData,
  getLegacyAddByRSSHashId,
  MediumEnum,
  SharableStatusEnum,
} from '@podverse/helpers';
import type { ORMContext } from '@podverse/orm';

import { createApiKeyTestAccount } from './helpers/apiKeyTestAccounts.js';
import {
  getBaseApiUrl,
  IntegrationTestNoopCategoryService,
  startTestApp,
  stopTestApp,
} from './helpers/index.js';

vi.mock('@podverse/orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@podverse/orm')>();

  return {
    ...actual,
    CategoryService: IntegrationTestNoopCategoryService,
  };
});

type EntityManager = ORMContext['dataSourceReadWrite']['manager'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function rowsOf(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter(isRecord);
}

function asId(value: unknown): number {
  if (typeof value === 'number' && Number.isInteger(value)) {
    return value;
  }
  if (typeof value === 'string' && value !== '') {
    const parsed = Number(value);
    if (Number.isInteger(parsed)) {
      return parsed;
    }
  }
  throw new Error('expected an integer id');
}

async function insertReturningId(
  manager: EntityManager,
  sql: string,
  params: unknown[]
): Promise<number> {
  const result: unknown = await manager.query(sql, params);
  return asId(rowsOf(result)[0]?.id);
}

function jwtCookie(setCookie: string | string[] | undefined): string {
  const cookies = Array.isArray(setCookie) ? setCookie : setCookie === undefined ? [] : [setCookie];
  const jwt = cookies.find((cookie) => cookie.startsWith('jwt='));
  if (jwt === undefined) {
    throw new Error('login did not set a jwt cookie');
  }
  const pair = jwt.split(';')[0];
  if (pair === undefined || pair.length === 0) {
    throw new Error('login did not set a jwt cookie');
  }
  return pair;
}

function playlistIdTexts(body: unknown): string[] {
  if (!isRecord(body) || !Array.isArray(body.playlist_id_texts)) {
    throw new Error('contains response missing playlist_id_texts');
  }
  return body.playlist_id_texts.filter((value): value is string => typeof value === 'string');
}

describe('POST /playlist/private/contains', () => {
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let manager: EntityManager | undefined;
  let apiBase = '';
  let ownerCookie = '';
  let ownerId = 0;
  let otherId = 0;
  let itemIdText = '';
  let clipIdText = '';
  let soundbiteIdText = '';
  let containingIdText = '';
  let emptyIdText = '';
  let musicIdText = '';
  let likesIdText = '';
  let otherIdText = '';
  const addByRssPayload = {
    title: 'Contains add by rss',
    feed_url: 'https://contains-add-by-rss.example.com/feed.xml',
    guid: '',
  };

  const app = () => {
    if (server === undefined) {
      throw new Error('test app is not started');
    }
    return server;
  };

  beforeAll(async () => {
    const started = await startTestApp({ accountSessions: 'real' });
    server = started.server;
    ormContext = started.ormContext;
    manager = ormContext?.dataSourceReadWrite.manager;
    if (manager === undefined || ormContext === undefined) {
      throw new Error('ORM context required for the playlist contains integration test');
    }
    apiBase = await getBaseApiUrl();

    const owner = await createApiKeyTestAccount('playlist-contains-owner-');
    const other = await createApiKeyTestAccount('playlist-contains-other-');
    ownerId = owner.id;
    otherId = other.id;
    const login = await request(app()).post(`${apiBase}/auth/login`).send({
      email: owner.email,
      password: owner.password,
    });
    expect(login.status, JSON.stringify(login.body)).toBe(200);
    ownerCookie = jwtCookie(login.headers['set-cookie']);

    const runId = Date.now();
    const suffix = String(runId).slice(-8);
    addByRssPayload.guid = `contains-${runId}`;
    const { Channel, Feed, Item } = await import('@podverse/orm');
    const feed = await manager.getRepository(Feed).save(
      manager.getRepository(Feed).create({
        url: `https://playlist-contains-${runId}.example.com/feed.xml`,
        podcast_index_id: 830_000_000 + (runId % 90_000_000),
      })
    );
    const channel = await manager.getRepository(Channel).save(
      manager.getRepository(Channel).create({
        feed_id: feed.id,
        medium_id: MediumEnum.AV,
        title: `Contains show ${runId}`,
      })
    );
    const item = await manager.getRepository(Item).save(
      manager.getRepository(Item).create({
        channel_id: String(channel.id),
        title: `Contains episode ${runId}`,
        item_flag_status: { id: 1 },
        guid: `playlist-contains-${runId}@example.com`,
      })
    );
    itemIdText = item.id_text;

    clipIdText = `cncl${suffix}`;
    const clipId = await insertReturningId(
      manager,
      `INSERT INTO clip (id_text, account_id, item_id, start_time, created_at, sharable_status_id)
       VALUES ($1, $2, $3, 0, now(), $4) RETURNING id`,
      [clipIdText, ownerId, item.id, SharableStatusEnum.Public]
    );
    soundbiteIdText = `cnsb${suffix}`;
    const soundbiteId = await insertReturningId(
      manager,
      `INSERT INTO item_soundbite (id_text, item_id, start_time, duration, title)
       VALUES ($1, $2, 5, 15, $3) RETURNING id`,
      [soundbiteIdText, item.id, 'Contains soundbite']
    );

    containingIdText = `cnpl${suffix}`;
    emptyIdText = `cnem${suffix}`;
    musicIdText = `cnmu${suffix}`;
    otherIdText = `cnot${suffix}`;
    const containingId = await insertReturningId(
      manager,
      `INSERT INTO playlist (id_text, account_id, sharable_status_id, title, medium_id)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [containingIdText, ownerId, SharableStatusEnum.Private, 'Contains mix', MediumEnum.AV]
    );
    await insertReturningId(
      manager,
      `INSERT INTO playlist (id_text, account_id, sharable_status_id, title, medium_id)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [emptyIdText, ownerId, SharableStatusEnum.Private, 'Empty mix', MediumEnum.AV]
    );
    const musicId = await insertReturningId(
      manager,
      `INSERT INTO playlist (id_text, account_id, sharable_status_id, title, medium_id)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [musicIdText, ownerId, SharableStatusEnum.Private, 'Music mix', MediumEnum.Music]
    );
    const otherPlaylistId = await insertReturningId(
      manager,
      `INSERT INTO playlist (id_text, account_id, sharable_status_id, title, medium_id)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [otherIdText, otherId, SharableStatusEnum.Private, 'Other mix', MediumEnum.AV]
    );

    const likesRows: unknown = await manager.query(
      `SELECT id, id_text FROM playlist
       WHERE account_id = $1 AND is_default_likes = true AND medium_id = $2`,
      [ownerId, MediumEnum.AV]
    );
    const existingLikes = rowsOf(likesRows)[0];
    let likesId: number;
    if (existingLikes !== undefined && typeof existingLikes.id_text === 'string') {
      likesId = asId(existingLikes.id);
      likesIdText = existingLikes.id_text;
    } else {
      likesIdText = `cnlk${suffix}`;
      likesId = await insertReturningId(
        manager,
        `INSERT INTO playlist (id_text, account_id, sharable_status_id, title, medium_id, is_default_likes)
         VALUES ($1, $2, $3, $4, $5, true) RETURNING id`,
        [likesIdText, ownerId, SharableStatusEnum.Private, 'Likes', MediumEnum.AV]
      );
    }

    const legacyHash = getLegacyAddByRSSHashId(addByRssPayload);
    await manager.query(
      `INSERT INTO playlist_resource (playlist_id, list_position, item_id) VALUES ($1, '1', $2)`,
      [containingId, item.id]
    );
    await manager.query(
      `INSERT INTO playlist_resource (playlist_id, list_position, clip_id) VALUES ($1, '2', $2)`,
      [containingId, clipId]
    );
    await manager.query(
      `INSERT INTO playlist_resource (playlist_id, list_position, item_soundbite_id) VALUES ($1, '3', $2)`,
      [containingId, soundbiteId]
    );
    await manager.query(
      `INSERT INTO playlist_resource (playlist_id, list_position, add_by_rss_hash_id) VALUES ($1, '4', $2)`,
      [containingId, legacyHash]
    );
    await manager.query(
      `INSERT INTO playlist_resource (playlist_id, list_position, item_id) VALUES ($1, '1', $2)`,
      [musicId, item.id]
    );
    await manager.query(
      `INSERT INTO playlist_resource (playlist_id, list_position, item_id) VALUES ($1, '1', $2)`,
      [otherPlaylistId, item.id]
    );
    await manager.query(
      `INSERT INTO playlist_resource (playlist_id, list_position, item_id) VALUES ($1, '1', $2)`,
      [likesId, item.id]
    );
  }, 120000);

  afterAll(async () => {
    try {
      const { AccountService } = await import('@podverse/orm');
      const accountService = new AccountService();
      if (ownerId !== 0) {
        await accountService.delete(ownerId);
      }
      if (otherId !== 0) {
        await accountService.delete(otherId);
      }
    } finally {
      await stopTestApp(server, ormContext);
    }
  });

  async function contains(body: Record<string, unknown>) {
    return request(app())
      .post(`${apiBase}/playlist/private/contains`)
      .set('Cookie', ownerCookie)
      .set(COOKIE_WRITE_INTENT_HEADER, COOKIE_WRITE_INTENT_VALUE)
      .send(body);
  }

  it('returns the owner playlists that hold the resource, including likes, and leaves other accounts out', async () => {
    const itemResponse = await contains({ item_id_text: itemIdText });
    expect(itemResponse.status, JSON.stringify(itemResponse.body)).toBe(200);
    const itemPlaylists = playlistIdTexts(itemResponse.body);
    expect(itemPlaylists).toContain(containingIdText);
    expect(itemPlaylists).toContain(likesIdText);
    expect(itemPlaylists).not.toContain(emptyIdText);
    expect(itemPlaylists).not.toContain(musicIdText);
    expect(itemPlaylists).not.toContain(otherIdText);

    const clipResponse = await contains({ clip_id_text: clipIdText });
    expect(clipResponse.status, JSON.stringify(clipResponse.body)).toBe(200);
    expect(playlistIdTexts(clipResponse.body)).toEqual([containingIdText]);

    const soundbiteResponse = await contains({ item_soundbite_id_text: soundbiteIdText });
    expect(soundbiteResponse.status, JSON.stringify(soundbiteResponse.body)).toBe(200);
    expect(playlistIdTexts(soundbiteResponse.body)).toEqual([containingIdText]);

    const addByRssResponse = await contains({ add_by_rss_resource_data: addByRssPayload });
    expect(addByRssResponse.status, JSON.stringify(addByRssResponse.body)).toBe(200);
    const hashes = getAddByRSSHashIdsForResourceData(addByRssPayload);
    expect(hashes.length).toBe(2);
    expect(playlistIdTexts(addByRssResponse.body)).toEqual([containingIdText]);

    const missing = await contains({ item_id_text: 'missing-item-id-text' });
    expect(missing.status, JSON.stringify(missing.body)).toBe(200);
    expect(playlistIdTexts(missing.body)).toEqual([]);
  });

  it('rejects a body that names more than one resource', async () => {
    const response = await contains({
      item_id_text: itemIdText,
      clip_id_text: clipIdText,
    });
    expect(response.status).toBe(400);
  });
});
