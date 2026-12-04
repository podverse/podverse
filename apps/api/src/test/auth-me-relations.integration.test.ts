import { randomUUID } from 'node:crypto';

import type { Server } from 'http';
import request from 'supertest';
import type { EntityManager } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { AccountNotificationTypeEnum, MediumEnum, SharableStatusEnum } from '@podverse/helpers';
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

type AccountFixture = { id: number; idText: string };

type SeededShow = { channelId: number };

const defaultNotificationTypes = [
  AccountNotificationTypeEnum.NewItem,
  AccountNotificationTypeEnum.LivestreamStarting,
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function recordsFrom(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter(isRecord);
}

function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error(`expected ${label}`);
  }
  return value;
}

function requiredInt(row: Record<string, unknown> | undefined, key: string): number {
  const value = row?.[key];
  if (typeof value === 'number' && Number.isInteger(value)) {
    return value;
  }
  if (typeof value === 'string' && /^-?\d+$/.test(value)) {
    return Number.parseInt(value, 10);
  }
  throw new Error(`expected integer ${key}`);
}

function numberValues(value: unknown, key: string): number[] {
  return recordsFrom(value).flatMap((row) => {
    const id = row[key];
    if (typeof id === 'number' && Number.isInteger(id)) {
      return [id];
    }
    if (typeof id === 'string' && /^-?\d+$/.test(id)) {
      return [Number.parseInt(id, 10)];
    }
    return [];
  });
}

function textValues(value: unknown, key: string): string[] {
  return recordsFrom(value).flatMap((row) => {
    const text = row[key];
    return typeof text === 'string' ? [text] : [];
  });
}

describe('GET /auth/me relations', () => {
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let app: import('express').Express | undefined;
  let authMeUrl = '';

  function requireApp(): import('express').Express {
    if (!app) {
      throw new Error('test app required');
    }
    return app;
  }

  function requireManager(): EntityManager {
    if (!ormContext) {
      throw new Error('ORM context required');
    }
    return ormContext.dataSourceReadWrite.manager;
  }

  async function createAccount(): Promise<AccountFixture> {
    const { AccountService } = await import('@podverse/orm');
    const email = `auth-me-relations-${randomUUID()}@example.com`;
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
    return { id: account.id, idText: account.id_text };
  }

  async function seedShows(count: number): Promise<SeededShow[]> {
    const token = randomUUID();
    const base = 2_000_000_000 + (Number.parseInt(token.slice(0, 6), 16) % 100_000_000);
    const rows = recordsFrom(
      await requireManager().query(
        `WITH series AS (
           SELECT generate_series(1, $1::int) AS n
         ),
         feeds AS (
           INSERT INTO feed (url, podcast_index_id, created_at, updated_at)
           SELECT
             'https://auth-me-relations.example/' || $2 || '/' || n::text,
             $3::int + n,
             now(),
             now()
           FROM series
           RETURNING id, podcast_index_id
         )
         INSERT INTO channel (id_text, feed_id, medium_id, title)
         SELECT
           substr(md5($2 || ':' || (podcast_index_id - $3)::text), 1, 10),
           id,
           $4,
           'Auth me relations'
         FROM feeds
         RETURNING id, id_text`,
        [count, token, base, MediumEnum.Podcast]
      )
    );
    return rows.map((row) => ({
      channelId: requiredInt(row, 'id'),
    }));
  }

  async function followSeeded(accountId: number, channelIds: number[]): Promise<void> {
    if (channelIds.length === 0) {
      return;
    }
    await requireManager().query(
      `INSERT INTO account_following_channel (account_id, channel_id)
       SELECT $1, channel_id
       FROM unnest($2::int[]) AS channel_id`,
      [accountId, channelIds]
    );
  }

  async function enableChannelNotifications(accountId: number, channelId: number): Promise<void> {
    const rows = recordsFrom(
      await requireManager().query(
        `INSERT INTO account_notification_channel (channel_id, account_id)
         VALUES ($1, $2)
         RETURNING id`,
        [channelId, accountId]
      )
    );
    const notificationChannelId = requiredInt(rows[0], 'id');
    await requireManager().query(
      `INSERT INTO account_notification_channel_type (account_notification_channel_id, type)
       VALUES ($1, $2), ($1, $3)`,
      [
        notificationChannelId,
        AccountNotificationTypeEnum.NewItem,
        AccountNotificationTypeEnum.LivestreamScheduled,
      ]
    );
  }

  async function followPlaylist(accountId: number): Promise<void> {
    const idText = randomUUID().replace(/-/g, '').slice(0, 10);
    const rows = recordsFrom(
      await requireManager().query(
        `INSERT INTO playlist (id_text, account_id, sharable_status_id, title, medium_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [idText, accountId, SharableStatusEnum.Private, 'Auth me relations', MediumEnum.Podcast]
      )
    );
    const playlistId = requiredInt(rows[0], 'id');
    await requireManager().query(
      `INSERT INTO account_following_playlist (account_id, playlist_id) VALUES ($1, $2)`,
      [accountId, playlistId]
    );
  }

  beforeAll(async () => {
    const started = await startTestApp();
    app = started.app;
    server = started.server;
    ormContext = started.ormContext;
    authMeUrl = `${await getBaseApiUrl()}/auth/me`;
  }, 120000);

  afterAll(async () => {
    await stopTestApp(server, ormContext);
  });

  it('returns each followed list, the notification defaults, and the sender id', async () => {
    const account = await createAccount();
    const shows = await seedShows(3);
    const first = shows[0];
    const second = shows[1];
    if (shows.length !== 3 || first === undefined || second === undefined) {
      throw new Error('expected 3 seeded shows');
    }
    await followSeeded(
      account.id,
      shows.map((show) => show.channelId)
    );
    await enableChannelNotifications(account.id, first.channelId);
    await enableChannelNotifications(account.id, second.channelId);
    await followPlaylist(account.id);

    const res = await request(requireApp())
      .get(authMeUrl)
      .set(authHeaders(account.id, account.idText));

    expect(res.status).toBe(200);
    const body = requireRecord(res.body, 'body');
    expect(body.id_text).toBe(account.idText);

    const followedChannelIds = numberValues(body.account_following_channels, 'channel_id');
    expect(followedChannelIds).toHaveLength(3);
    expect(new Set(followedChannelIds)).toEqual(new Set(shows.map((show) => show.channelId)));

    const notificationChannels = recordsFrom(body.account_notification_channels);
    expect(notificationChannels).toHaveLength(2);
    for (const channel of notificationChannels) {
      expect(recordsFrom(channel.account_notification_channel_types)).toHaveLength(2);
    }

    expect(recordsFrom(body.account_following_playlists)).toHaveLength(1);

    const settings = requireRecord(body.account_settings, 'account_settings');
    const notification = requireRecord(
      settings.account_settings_notification,
      'account_settings_notification'
    );
    const defaultTypes = textValues(notification.account_settings_notification_types, 'type');
    expect(defaultTypes).toHaveLength(2);
    expect(new Set(defaultTypes)).toEqual(new Set(defaultNotificationTypes));

    expect(isRecord(body.account_profile)).toBe(true);
    const membershipStatus = requireRecord(
      body.account_membership_status,
      'account_membership_status'
    );
    expect(isRecord(membershipStatus.account_membership)).toBe(true);
    expect(isRecord(settings.account_settings_playback)).toBe(true);
    const credentials = requireRecord(body.account_credentials, 'account_credentials');
    expect(credentials).not.toHaveProperty('password');
    expect(typeof body.sender_guid).toBe('string');
    expect(body.sender_guid).not.toBe('');
  });
});
