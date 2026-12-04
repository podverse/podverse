import { randomUUID } from 'node:crypto';

import type { Server } from 'http';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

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
const accountIdText = `ps${token.slice(0, 8)}`;
const followedIdText = `f${token.slice(0, 9)}`;
const otherIdText = `o${token.slice(0, 9)}`;
const followedName = `Followed Person ${token}`;
const otherName = `Other Person ${token}`;

function insertedId(value: unknown): number {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error('insert returned no row');
  }
  const row: unknown = value[0];
  if (typeof row !== 'object' || row === null || !('id' in row)) {
    throw new Error('insert returned no id');
  }
  const id = row.id;
  if (typeof id === 'number' && Number.isInteger(id)) {
    return id;
  }
  if (typeof id === 'string' && /^\d+$/.test(id)) {
    return Number.parseInt(id, 10);
  }
  throw new Error('insert returned no id');
}

function peopleFrom(body: unknown): { idText: string; isFollowed: boolean | null }[] {
  if (typeof body !== 'object' || body === null || !('data' in body) || !Array.isArray(body.data)) {
    return [];
  }
  return body.data.flatMap((row) => {
    if (typeof row !== 'object' || row === null || !('id_text' in row)) {
      return [];
    }
    if (typeof row.id_text !== 'string') {
      return [];
    }
    const isFollowed =
      'is_followed' in row && (row.is_followed === true || row.is_followed === false)
        ? row.is_followed
        : null;
    return [{ idText: row.id_text, isFollowed }];
  });
}

describe('Followed people', () => {
  let app: import('express').Express | undefined;
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let accountId = 0;
  let listUrl = '';

  beforeAll(async () => {
    const started = await startTestApp();
    app = started.app;
    server = started.server;
    ormContext = started.ormContext;
    listUrl = `${await getBaseApiUrl()}/person/subscribed`;
    const db = ormContext?.dataSourceReadWrite;
    if (db === undefined) {
      throw new Error('Followed people test has no database');
    }
    accountId = insertedId(
      await db.query(
        `INSERT INTO account (id_text, verified, sharable_status_id)
         VALUES ($1, true, 1)
         RETURNING id`,
        [accountIdText]
      )
    );
    const termsVersion = process.env.TERMS_OF_SERVICE_VERSION;
    if (termsVersion !== undefined && termsVersion !== '') {
      await db.query(
        `INSERT INTO account_terms_acceptance (account_id, terms_version, accepted_at)
         VALUES ($1, $2, now())`,
        [accountId, termsVersion]
      );
    }
    const followedPersonId = insertedId(
      await db.query(
        `INSERT INTO person (id_text, name_key, display_name, item_appearance_count)
         VALUES ($1, public.person_name_key($2), $2, 0)
         RETURNING id`,
        [followedIdText, followedName]
      )
    );
    await db.query(
      `INSERT INTO person (id_text, name_key, display_name, item_appearance_count)
       VALUES ($1, public.person_name_key($2), $2, 1)`,
      [otherIdText, otherName]
    );
    await db.query(`INSERT INTO account_following_person (account_id, person_id) VALUES ($1, $2)`, [
      accountId,
      followedPersonId,
    ]);
  }, 120000);

  afterAll(async () => {
    if (ormContext) {
      await ormContext.dataSourceReadWrite.query(
        `DELETE FROM account_following_person WHERE account_id = $1`,
        [accountId]
      );
      await ormContext.dataSourceReadWrite.query(
        `DELETE FROM person WHERE id_text = ANY($1::text[])`,
        [[followedIdText, otherIdText]]
      );
      await ormContext.dataSourceReadWrite.query(`DELETE FROM account WHERE id = $1`, [accountId]);
    }
    await stopTestApp(server, ormContext);
  });

  it('requires a session', async () => {
    if (app === undefined) {
      throw new Error('Followed people test app did not start');
    }
    const response = await request(app).get(listUrl).query({ page: 1 });
    expect(response.status).toBe(401);
  });

  it('lists a followed person with no public credits and leaves out everyone else', async () => {
    if (app === undefined) {
      throw new Error('Followed people test app did not start');
    }
    const response = await request(app)
      .get(listUrl)
      .query({ page: 1, sort: 'recent' })
      .set(authHeaders(accountId, accountIdText));
    expect(response.status).toBe(200);
    const people = peopleFrom(response.body);
    const followed = people.find((person) => person.idText === followedIdText);
    expect(followed?.isFollowed).toBe(true);
    expect(people.some((person) => person.idText === otherIdText)).toBe(false);
  });
});
