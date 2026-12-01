import { randomUUID } from 'node:crypto';

import type { Server } from 'http';
import request from 'supertest';
import type { EntityManager } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { MediumEnum, SharableStatusEnum } from '@podverse/helpers';
import type { ORMContext } from '@podverse/orm';
import { AccountService, PlaylistService, PlaylistTagService } from '@podverse/orm';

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

type SeedPlaylistInput = {
  title: string;
  status: SharableStatusEnum;
  mediumId: MediumEnum;
  tag?: string;
};

type ListBody = {
  data?: { id_text?: string }[];
};

const token = randomUUID().replaceAll('-', '').slice(0, 8);
const matchTitle = `Dfpq ${token} List`;
const matchQuery = matchTitle.toLowerCase();
const literalTitle = `Pct ${token} 100%_Ok`;
const wildcardTitle = `Pct ${token} 100XOk`;
const musicTitle = `Music ${token} Reel`;
const avTitle = `Show ${token} Reel`;
const tagTitle = `Both ${token} Yes`;
const tagOnlyTitle = `Bare ${token} Tag`;
const tagName = `dfp${token}`;
const tagQuery = tagTitle.toLowerCase();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function firstRow(value: unknown): Record<string, unknown> {
  const row = Array.isArray(value) ? value.filter(isRecord)[0] : undefined;
  if (row === undefined) {
    throw new Error('expected a row');
  }
  return row;
}

function asId(value: unknown): number {
  if (typeof value === 'number' && Number.isInteger(value)) {
    return value;
  }
  if (typeof value === 'string' && /^[0-9]+$/.test(value)) {
    return Number(value);
  }
  throw new Error('expected an id');
}

function idTexts(body: ListBody): string[] {
  if (!Array.isArray(body.data)) {
    throw new Error('Playlist list response is missing data');
  }
  return body.data.map((row) => {
    if (typeof row.id_text !== 'string') {
      throw new Error('Playlist list row is missing id_text');
    }
    return row.id_text;
  });
}

function tagNames(body: unknown): string[] {
  if (!isRecord(body) || !Array.isArray(body.data) || 'meta' in body) {
    throw new Error('tag search response must be { data: string[] }');
  }
  return body.data.map((item) => {
    if (typeof item !== 'string') {
      throw new Error('tag search data is not strings');
    }
    return item;
  });
}

describe('Directory filter on playlist lists', () => {
  let app: import('express').Express | undefined;
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let accountId = 0;
  let recentUrl = '';
  let tagUrl = '';
  const playlistIds: number[] = [];

  let matchId = '';
  let unlistedId = '';
  let literalId = '';
  let wildcardId = '';
  let musicId = '';
  let avId = '';
  let taggedBothId = '';
  let taggedTitleOnlyId = '';
  let taggedTagOnlyId = '';
  let taggedUnlistedId = '';
  let orderSecond = '';
  let orderFirst = '';
  let orderPrivate = '';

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

  async function seedPlaylist(input: SeedPlaylistInput): Promise<string> {
    if (accountId === 0) {
      throw new Error('expected the seeded account');
    }
    const idText = `p${randomUUID().replaceAll('-', '').slice(0, 10)}`;
    const id = asId(
      firstRow(
        await requireManager().query(
          `INSERT INTO playlist (id_text, account_id, sharable_status_id, title, medium_id)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id`,
          [idText, accountId, input.status, input.title, input.mediumId]
        )
      ).id
    );
    playlistIds.push(id);
    if (input.tag !== undefined) {
      await new PlaylistTagService().replaceForPlaylist(id, [input.tag]);
    }
    return idText;
  }

  beforeAll(async () => {
    const started = await startTestApp();
    app = started.app;
    server = started.server;
    ormContext = started.ormContext;
    if (!ormContext) {
      throw new Error('ORM context required for the playlist directory filter integration test');
    }
    const baseUrl = await getBaseApiUrl();
    recentUrl = `${baseUrl}/playlist/public/recent`;
    tagUrl = `${baseUrl}/playlist/tag`;

    const email = `directory-filter-playlist-${token}@example.com`;
    const accountService = new AccountService();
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

    matchId = await seedPlaylist({
      title: matchTitle,
      status: SharableStatusEnum.Public,
      mediumId: MediumEnum.AV,
    });
    unlistedId = await seedPlaylist({
      title: matchTitle,
      status: SharableStatusEnum.Unlisted,
      mediumId: MediumEnum.AV,
    });
    literalId = await seedPlaylist({
      title: literalTitle,
      status: SharableStatusEnum.Public,
      mediumId: MediumEnum.AV,
    });
    wildcardId = await seedPlaylist({
      title: wildcardTitle,
      status: SharableStatusEnum.Public,
      mediumId: MediumEnum.AV,
    });
    musicId = await seedPlaylist({
      title: musicTitle,
      status: SharableStatusEnum.Public,
      mediumId: MediumEnum.Music,
    });
    avId = await seedPlaylist({
      title: avTitle,
      status: SharableStatusEnum.Public,
      mediumId: MediumEnum.AV,
    });
    taggedBothId = await seedPlaylist({
      title: tagTitle,
      status: SharableStatusEnum.Public,
      mediumId: MediumEnum.AV,
      tag: tagName,
    });
    taggedTitleOnlyId = await seedPlaylist({
      title: tagTitle,
      status: SharableStatusEnum.Public,
      mediumId: MediumEnum.AV,
    });
    taggedTagOnlyId = await seedPlaylist({
      title: tagOnlyTitle,
      status: SharableStatusEnum.Public,
      mediumId: MediumEnum.AV,
      tag: tagName,
    });
    taggedUnlistedId = await seedPlaylist({
      title: tagTitle,
      status: SharableStatusEnum.Unlisted,
      mediumId: MediumEnum.AV,
      tag: tagName,
    });
    orderSecond = await seedPlaylist({
      title: `Order ${token} Second`,
      status: SharableStatusEnum.Public,
      mediumId: MediumEnum.AV,
    });
    orderFirst = await seedPlaylist({
      title: `Order ${token} First`,
      status: SharableStatusEnum.Public,
      mediumId: MediumEnum.AV,
    });
    orderPrivate = await seedPlaylist({
      title: `Order ${token} Private`,
      status: SharableStatusEnum.Private,
      mediumId: MediumEnum.AV,
    });
  }, 120000);

  afterAll(async () => {
    try {
      if (ormContext && playlistIds.length > 0) {
        await ormContext.dataSourceReadWrite.query(
          `DELETE FROM playlist WHERE id = ANY($1::int[])`,
          [playlistIds]
        );
      }
      if (accountId !== 0) {
        await new AccountService().delete(accountId);
      }
    } finally {
      await stopTestApp(server, ormContext);
    }
  });

  it('matches a public title without case and leaves an unlisted playlist out', async () => {
    const res = await request(requireApp())
      .get(recentUrl)
      .query({ medium: 'all', page: 1, q: matchQuery });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const ids = idTexts(res.body);
    expect(ids).toContain(matchId);
    expect(ids).not.toContain(unlistedId);
  });

  it('matches percent and underscore in a playlist title literally', async () => {
    const res = await request(requireApp())
      .get(recentUrl)
      .query({ medium: 'all', page: 1, q: literalTitle });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const ids = idTexts(res.body);
    expect(ids).toContain(literalId);
    expect(ids).not.toContain(wildcardId);
  });

  it('returns a music playlist and leaves out an av playlist with a different title', async () => {
    const res = await request(requireApp())
      .get(recentUrl)
      .query({ medium: 'music', page: 1, q: token });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const ids = idTexts(res.body);
    expect(ids).toContain(musicId);
    expect(ids).not.toContain(avId);
  });

  it('with a tag, returns a public playlist only when the title also matches', async () => {
    const res = await request(requireApp()).get(recentUrl).query({
      medium: 'all',
      page: 1,
      tag: tagName,
      q: tagQuery,
    });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const ids = idTexts(res.body);
    expect(ids).toContain(taggedBothId);
    expect(ids).not.toContain(taggedTitleOnlyId);
    expect(ids).not.toContain(taggedTagOnlyId);
    expect(ids).not.toContain(taggedUnlistedId);
  });

  it('returns tag names and does not return playlists', async () => {
    const res = await request(requireApp()).get(tagUrl).query({ q: tagName });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const names = tagNames(res.body);
    expect(names).toContain(tagName);
    expect(names).not.toContain(taggedBothId);
  });

  it('keeps id order and drops a private playlist', async () => {
    const playlists = await new PlaylistService().getManyPublicForList(
      'all',
      { skip: 5, take: 1 },
      null,
      { idTexts: [orderSecond, orderFirst, orderPrivate] }
    );
    expect(playlists.map((playlist) => playlist.id_text)).toEqual([orderSecond, orderFirst]);

    const empty = await new PlaylistService().getManyPublicForList('all', {}, null, {
      idTexts: [],
    });
    expect(empty).toEqual([]);
  });
});
