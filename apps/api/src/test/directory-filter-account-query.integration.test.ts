import { randomUUID } from 'node:crypto';

import type { Server } from 'http';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { SharableStatusEnum } from '@podverse/helpers';
import type { ORMContext } from '@podverse/orm';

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

const PASSWORD = 'IntegrationTest1!';
const token = randomUUID().replaceAll('-', '').slice(0, 8);
const matchDisplayName = `Dfaq ${token} List`;
const matchQuery = matchDisplayName.toLowerCase();
const matchUsername = `m${token}`;
const literalDisplayName = `Pct ${token} 100%_Ok`;
const wildcardDisplayName = `Pct ${token} 100XOk`;

type SeedAccountInput = {
  label: string;
  status: SharableStatusEnum;
  displayName: string | null;
  bio?: string | null;
  username?: string;
};

type SeededAccount = {
  id: number;
  idText: string;
  email: string;
};

type ListBody = {
  data?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function idTexts(body: ListBody): string[] {
  if (!Array.isArray(body.data)) {
    throw new Error('Account list response is missing data');
  }
  return body.data.map((row) => {
    if (!isRecord(row) || typeof row.id_text !== 'string') {
      throw new Error('Account list row is missing id_text');
    }
    return row.id_text;
  });
}

function keysOf(value: unknown, found: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const item of value) {
      keysOf(item, found);
    }
    return found;
  }
  if (isRecord(value)) {
    for (const [key, child] of Object.entries(value)) {
      found.push(key);
      keysOf(child, found);
    }
  }
  return found;
}

describe('directory filter on account lists', () => {
  let app: import('express').Express | undefined;
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let recentUrl = '';
  let subscribedRecentUrl = '';
  const createdAccountIds: number[] = [];

  let matchId = '';
  let matchEmail = '';
  let nullNameId = '';
  let privateId = '';
  let bioOnlyId = '';
  let literalId = '';
  let wildcardId = '';
  let orderSecond = '';
  let orderFirst = '';
  let orderPrivate = '';

  const requireOrm = (): ORMContext => {
    if (!ormContext) {
      throw new Error('ORM context required');
    }
    return ormContext;
  };

  const requireApp = (): import('express').Express => {
    if (!app) {
      throw new Error('App required');
    }
    return app;
  };

  const seedAccount = async (input: SeedAccountInput): Promise<SeededAccount> => {
    const { AccountService } = await import('@podverse/orm');
    const email = `directory-filter-account-query-${input.label}-${token}@example.com`;
    const accountService = new AccountService();
    await accountService.create({
      email,
      password: PASSWORD,
      locale: 'en-US',
    });
    const account = await accountService.getByEmail(email);
    if (!account) {
      throw new Error(`Failed to load account ${input.label}`);
    }
    createdAccountIds.push(account.id);
    const db = requireOrm().dataSourceReadWrite;
    await db.query('UPDATE account SET sharable_status_id = $2 WHERE id = $1', [
      account.id,
      input.status,
    ]);
    await db.query('UPDATE account_profile SET display_name = $2, bio = $3 WHERE account_id = $1', [
      account.id,
      input.displayName,
      input.bio ?? null,
    ]);
    if (input.username !== undefined) {
      await db.query('UPDATE account_credentials SET username = $2 WHERE account_id = $1', [
        account.id,
        input.username,
      ]);
    }
    return { id: account.id, idText: account.id_text, email };
  };

  beforeAll(async () => {
    const started = await startTestApp();
    app = started.app;
    server = started.server;
    ormContext = started.ormContext;
    if (!ormContext) {
      throw new Error('ORM context required');
    }
    const baseUrl = await getBaseApiUrl();
    recentUrl = `${baseUrl}/account/recent`;
    subscribedRecentUrl = `${baseUrl}/account/subscribed/recent`;

    const match = await seedAccount({
      label: 'match',
      status: SharableStatusEnum.Public,
      displayName: matchDisplayName,
      bio: `Listener notes ${token}`,
      username: matchUsername,
    });
    matchId = match.idText;
    matchEmail = match.email;
    nullNameId = (
      await seedAccount({
        label: 'null-name',
        status: SharableStatusEnum.Public,
        displayName: null,
      })
    ).idText;
    privateId = (
      await seedAccount({
        label: 'private',
        status: SharableStatusEnum.Private,
        displayName: matchDisplayName,
      })
    ).idText;
    bioOnlyId = (
      await seedAccount({
        label: 'bio',
        status: SharableStatusEnum.Public,
        displayName: `Quiet ${token}`,
        bio: matchDisplayName,
      })
    ).idText;
    literalId = (
      await seedAccount({
        label: 'literal',
        status: SharableStatusEnum.Public,
        displayName: literalDisplayName,
      })
    ).idText;
    wildcardId = (
      await seedAccount({
        label: 'wildcard',
        status: SharableStatusEnum.Public,
        displayName: wildcardDisplayName,
      })
    ).idText;
    orderSecond = (
      await seedAccount({
        label: 'order-second',
        status: SharableStatusEnum.Public,
        displayName: `Order ${token} Second`,
      })
    ).idText;
    orderFirst = (
      await seedAccount({
        label: 'order-first',
        status: SharableStatusEnum.Public,
        displayName: `Order ${token} First`,
      })
    ).idText;
    orderPrivate = (
      await seedAccount({
        label: 'order-private',
        status: SharableStatusEnum.Private,
        displayName: `Order ${token} Private`,
      })
    ).idText;
  }, 120000);

  afterAll(async () => {
    try {
      if (ormContext && createdAccountIds.length > 0) {
        const { AccountService } = await import('@podverse/orm');
        const accountService = new AccountService();
        for (const accountId of createdAccountIds) {
          await accountService.delete(accountId);
        }
      }
    } finally {
      await stopTestApp(server, ormContext);
    }
  });

  it('returns a public display name without case and leaves out private fields', async () => {
    const res = await request(requireApp()).get(recentUrl).query({ page: 1, q: matchQuery });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const ids = idTexts(res.body);
    expect(ids).toContain(matchId);
    expect(ids).not.toContain(nullNameId);
    expect(ids).not.toContain(privateId);
    expect(ids).not.toContain(bioOnlyId);

    const row = Array.isArray(res.body.data)
      ? res.body.data.find((item: unknown) => isRecord(item) && item.id_text === matchId)
      : undefined;
    if (!isRecord(row)) {
      throw new Error('matched account is missing from the list');
    }
    const profile = row.account_profile;
    if (!isRecord(profile) || profile.display_name !== matchDisplayName) {
      throw new Error('matched account is missing its display name');
    }
    const encoded = JSON.stringify(res.body);
    expect(encoded).not.toContain(matchEmail);
    expect(encoded).not.toContain(matchUsername);
    const keys = keysOf(row);
    expect(keys).not.toContain('username');
    expect(keys).not.toContain('email');

    const byUsername = await request(requireApp())
      .get(recentUrl)
      .query({ page: 1, q: matchUsername });
    expect(byUsername.status, JSON.stringify(byUsername.body)).toBe(200);
    expect(idTexts(byUsername.body)).not.toContain(matchId);

    const byEmail = await request(requireApp()).get(recentUrl).query({ page: 1, q: matchEmail });
    expect(byEmail.status, JSON.stringify(byEmail.body)).toBe(200);
    expect(idTexts(byEmail.body)).not.toContain(matchId);
  });

  it('matches percent and underscore in a display name literally', async () => {
    const res = await request(requireApp())
      .get(recentUrl)
      .query({ page: 1, q: literalDisplayName });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const ids = idTexts(res.body);
    expect(ids).toContain(literalId);
    expect(ids).not.toContain(wildcardId);
  });

  it('strips q on the subscribed recent list', async () => {
    const res = await request(requireApp())
      .get(subscribedRecentUrl)
      .query({ page: 1, q: 'a'.repeat(2001) });
    expect(res.status, JSON.stringify(res.body)).toBe(401);
  });

  it('keeps id order and drops a private account', async () => {
    const { AccountService } = await import('@podverse/orm');
    const accounts = await new AccountService().getManyPublic(
      { skip: 5, take: 1 },
      { idTexts: [orderSecond, nullNameId, orderFirst, orderPrivate] }
    );
    expect(accounts.map((account) => account.id_text)).toEqual([orderSecond, orderFirst]);

    const empty = await new AccountService().getManyPublic({}, { idTexts: [] });
    expect(empty).toEqual([]);
  });
});
