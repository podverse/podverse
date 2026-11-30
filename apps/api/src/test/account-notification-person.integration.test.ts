import { randomUUID } from 'node:crypto';

import type { Server } from 'http';
import request from 'supertest';
import type { EntityManager } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  AccountMembershipEnum,
  AccountNotificationTypeEnum,
  MediumEnum,
  selectPersonAppearanceNotifications,
} from '@podverse/helpers';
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

const token = randomUUID().replaceAll('-', '').slice(0, 8);
const guestIdText = `g${token}`.slice(0, 10);
const hostIdText = `h${token}`.slice(0, 10);
const guestName = `Guest ${token}`;
const hostName = `Host ${token}`;

type SeededAccount = {
  id: number;
  idText: string;
};

describe('person appearance notifications', () => {
  let app: import('express').Express | undefined;
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let accountBase = '';
  let listener: SeededAccount | undefined;
  let covered: SeededAccount | undefined;
  let channelId = 0;
  let feedId = 0;
  let itemId = 0;

  function requireApp(): import('express').Express {
    if (app === undefined) {
      throw new Error('Person notification test app did not start');
    }
    return app;
  }

  function requireManager(): EntityManager {
    if (ormContext === undefined) {
      throw new Error('Person notification test has no database');
    }
    return ormContext.dataSourceReadWrite.manager;
  }

  function requireListener(): SeededAccount {
    if (listener === undefined) {
      throw new Error('Person notification test has no listener');
    }
    return listener;
  }

  async function createAccount(): Promise<SeededAccount> {
    const { AccountService } = await import('@podverse/orm');
    const email = `person-notify-${randomUUID()}@example.com`;
    const accountService = new AccountService();
    await accountService.create({
      email,
      locale: 'en-US',
      password: 'IntegrationTest1!',
      terms_version: '2026-10-15',
    });
    const account = await accountService.getByEmail(email);
    if (account === null || account === undefined) {
      throw new Error('expected the seeded account');
    }
    await requireManager().query(
      `UPDATE account_membership_status
       SET account_membership_id = $2,
           membership_expires_at = now() + interval '30 days'
       WHERE account_id = $1`,
      [account.id, AccountMembershipEnum.Premium]
    );
    return { id: account.id, idText: account.id_text };
  }

  async function notificationCount(accountId: number, personIdText: string): Promise<number> {
    const rows: unknown = await requireManager().query(
      `SELECT COUNT(*)::int AS count
       FROM account_notification_person
       WHERE account_id = $1 AND person_id_text = $2`,
      [accountId, personIdText]
    );
    const row = Array.isArray(rows) ? rows[0] : null;
    const count = typeof row === 'object' && row !== null && 'count' in row ? row.count : null;
    if (typeof count === 'number') {
      return count;
    }
    if (typeof count === 'string' && /^[0-9]+$/.test(count)) {
      return Number(count);
    }
    throw new Error('Person notification count was not a number');
  }

  beforeAll(async () => {
    const started = await startTestApp();
    app = started.app;
    server = started.server;
    ormContext = started.ormContext;
    accountBase = `${await getBaseApiUrl()}/account`;
    listener = await createAccount();
    covered = await createAccount();

    const { Channel, Feed, Item, ItemFlagStatusStatusEnum } = await import('@podverse/orm');
    const manager = requireManager();
    const feed = await manager.getRepository(Feed).save(
      manager.getRepository(Feed).create({
        podcast_index_id: 1_820_000_000 + (Number.parseInt(token, 16) % 1_000_000),
        url: `https://person-notify-${token}.example/feed.xml`,
      })
    );
    feedId = feed.id;
    const channel = await manager.getRepository(Channel).save(
      manager.getRepository(Channel).create({
        feed_id: feed.id,
        medium_id: MediumEnum.Podcast,
        title: `Person notify ${token}`,
      })
    );
    channelId = channel.id;
    const item = await manager.getRepository(Item).save(
      manager.getRepository(Item).create({
        channel_id: String(channel.id),
        guid: `person-notify-${token}`,
        item_flag_status: { id: ItemFlagStatusStatusEnum.Active },
        pub_date: new Date('2026-02-01T00:00:00.000Z'),
        title: `Guest episode ${token}`,
      })
    );
    itemId = item.id;
    const people: unknown = await manager.query(
      `INSERT INTO person (id_text, name_key, display_name)
       VALUES
         ($1, public.person_name_key($3), $3),
         ($2, public.person_name_key($4), $4)
       RETURNING id, id_text`,
      [guestIdText, hostIdText, guestName, hostName]
    );
    const guestRow = Array.isArray(people)
      ? people.find(
          (row) =>
            typeof row === 'object' &&
            row !== null &&
            'id_text' in row &&
            row.id_text === guestIdText
        )
      : null;
    const hostRow = Array.isArray(people)
      ? people.find(
          (row) =>
            typeof row === 'object' &&
            row !== null &&
            'id_text' in row &&
            row.id_text === hostIdText
        )
      : null;
    const guestId =
      typeof guestRow === 'object' && guestRow !== null && 'id' in guestRow ? guestRow.id : null;
    const hostId =
      typeof hostRow === 'object' && hostRow !== null && 'id' in hostRow ? hostRow.id : null;
    await manager.query(
      `INSERT INTO item_person (item_id, name, role, person_group, person_id, person_id_text)
       VALUES ($1, $2, 'guest', 'cast', $3, $4)`,
      [item.id, guestName, guestId, guestIdText]
    );
    await manager.query(
      `INSERT INTO channel_person (channel_id, name, role, person_group, person_id, person_id_text)
       VALUES ($1, $2, 'host', 'cast', $3, $4)`,
      [channel.id, hostName, hostId, hostIdText]
    );
  }, 120000);

  afterAll(async () => {
    if (ormContext !== undefined) {
      if (feedId !== 0) {
        await ormContext.dataSourceReadWrite.query(`DELETE FROM feed WHERE id = $1`, [feedId]);
      }
      await ormContext.dataSourceReadWrite.query(
        `DELETE FROM person WHERE id_text = ANY($1::text[])`,
        [[guestIdText, hostIdText]]
      );
    }
    await stopTestApp(server, ormContext);
  });

  it('allows notifications, stores Their Shows, and unfollow removes the row', async () => {
    const account = requireListener();
    const created = await request(requireApp())
      .post(`${accountBase}/notification/person`)
      .set(authHeaders(account.id, account.idText))
      .send({ person_id_text: guestIdText });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      notify_for_hosted_shows: true,
      person_id_text: guestIdText,
    });

    const hosted = await request(requireApp())
      .post(`${accountBase}/notification/person/hosted-shows`)
      .set(authHeaders(account.id, account.idText))
      .send({ notify_for_hosted_shows: false, person_id_text: guestIdText });
    expect(hosted.status).toBe(200);
    expect(hosted.body.notify_for_hosted_shows).toBe(false);

    const unfollowed = await request(requireApp())
      .post(`${accountBase}/unfollow/person`)
      .set(authHeaders(account.id, account.idText))
      .send({ person_id_text: guestIdText });
    expect(unfollowed.status).toBe(204);
    expect(await notificationCount(account.id, guestIdText)).toBe(0);
  });

  it('turns notifications off after membership expires and refuses a new allow', async () => {
    const account = requireListener();
    const created = await request(requireApp())
      .post(`${accountBase}/notification/person`)
      .set(authHeaders(account.id, account.idText))
      .send({ person_id_text: guestIdText });
    expect(created.status).toBe(201);

    await requireManager().query(
      `UPDATE account_membership_status
       SET membership_expires_at = now() - interval '1 day'
       WHERE account_id = $1`,
      [account.id]
    );
    const refused = await request(requireApp())
      .post(`${accountBase}/notification/person`)
      .set(authHeaders(account.id, account.idText))
      .send({ person_id_text: hostIdText });
    expect(refused.status).toBe(403);

    const removed = await request(requireApp())
      .delete(`${accountBase}/notification/person/${guestIdText}`)
      .set(authHeaders(account.id, account.idText));
    expect(removed.status).toBe(204);
    expect(await notificationCount(account.id, guestIdText)).toBe(0);

    await requireManager().query(
      `UPDATE account_membership_status
       SET membership_expires_at = now() + interval '30 days'
       WHERE account_id = $1`,
      [account.id]
    );
  });

  it('skips an account that already has the show alert and keeps the other', async () => {
    if (covered === undefined) {
      throw new Error('Person notification test has no covered account');
    }
    const account = requireListener();
    const enabled = await request(requireApp())
      .post(`${accountBase}/notification/person`)
      .set(authHeaders(account.id, account.idText))
      .send({ person_id_text: guestIdText });
    expect(enabled.status).toBe(201);
    const coveredEnabled = await request(requireApp())
      .post(`${accountBase}/notification/person`)
      .set(authHeaders(covered.id, covered.idText))
      .send({ person_id_text: guestIdText });
    expect(coveredEnabled.status).toBe(201);

    const channelRows: unknown = await requireManager().query(
      `INSERT INTO account_notification_channel (channel_id, account_id)
       VALUES ($1, $2)
       RETURNING id`,
      [channelId, covered.id]
    );
    const channelRow = Array.isArray(channelRows) ? channelRows[0] : null;
    const notificationChannelId =
      typeof channelRow === 'object' && channelRow !== null && 'id' in channelRow
        ? channelRow.id
        : null;
    await requireManager().query(
      `INSERT INTO account_notification_channel_type (account_notification_channel_id, type)
       VALUES ($1, $2)`,
      [notificationChannelId, AccountNotificationTypeEnum.NewItem]
    );

    const { AccountNotificationPersonService } = await import('@podverse/orm');
    const fanout = await new AccountNotificationPersonService().loadFanout({
      channelId,
      coveringType: AccountNotificationTypeEnum.NewItem,
      defaultLocale: 'en-US',
      itemIds: [itemId],
    });
    expect(fanout).not.toBeNull();
    if (fanout === null) {
      return;
    }
    const selections = selectPersonAppearanceNotifications({
      coveredAccountIds: new Set(fanout.coveredAccountIds),
      items: [
        {
          credits: fanout.creditsByItemId.get(itemId) ?? [],
          itemId,
          pubDateMs: Date.parse('2026-02-01T00:00:00.000Z'),
        },
      ],
      subscriptions: fanout.subscribers.map((subscriber) => ({
        accountId: subscriber.accountId,
        notifyForHostedShows: subscriber.notifyForHostedShows,
        personId: subscriber.personId,
      })),
    });
    expect(selections.map((selection) => selection.accountId)).toEqual([account.id]);
    expect(selections[0]?.people.map((person) => person.personIdText)).toEqual([guestIdText]);
  });
});
