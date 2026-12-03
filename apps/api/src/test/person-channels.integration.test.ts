import { randomUUID } from 'node:crypto';

import type { Server } from 'http';
import request from 'supertest';
import type { EntityManager } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { MediumEnum } from '@podverse/helpers';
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

const token = randomUUID().replaceAll('-', '').slice(0, 8);
const personIdText = `p${token}`;
const personName = `Channel Host ${token}`;
const channelTitle = `Hosted show ${token}`;

describe('Person channels', () => {
  let app: import('express').Express | undefined;
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let feedId: number | undefined;

  function requireManager(): EntityManager {
    if (ormContext === undefined) {
      throw new Error('Person channels test has no database');
    }
    return ormContext.dataSourceReadWrite.manager;
  }

  beforeAll(async () => {
    const started = await startTestApp();
    app = started.app;
    server = started.server;
    ormContext = started.ormContext;

    const manager = requireManager();
    const { Channel, Feed } = await import('@podverse/orm');
    const feedRepo = manager.getRepository(Feed);
    const feed = await feedRepo.save(
      feedRepo.create({
        podcast_index_id: 1_820_000_000 + (Number.parseInt(token.slice(0, 5), 16) % 20_000_000),
        url: `https://person-channels-${token}.example/feed.xml`,
      })
    );
    feedId = feed.id;
    const channelRepo = manager.getRepository(Channel);
    const channel = await channelRepo.save(
      channelRepo.create({
        feed_id: feed.id,
        medium_id: MediumEnum.Podcast,
        title: channelTitle,
      })
    );
    const personRows: unknown = await manager.query(
      `INSERT INTO person (id_text, name_key, display_name)
       VALUES ($1, public.person_name_key($2), $2)
       RETURNING id`,
      [personIdText, personName]
    );
    const personRow = Array.isArray(personRows) ? personRows[0] : null;
    const personId =
      typeof personRow === 'object' && personRow !== null && 'id' in personRow
        ? personRow.id
        : null;
    if (typeof personId !== 'number' && typeof personId !== 'string') {
      throw new Error('Person channels test did not insert a person');
    }
    await manager.query(
      `INSERT INTO channel_person (channel_id, name, role, person_group, person_id, person_id_text)
       VALUES ($1, $2, 'host', 'cast', $3, $4)`,
      [channel.id, personName, personId, personIdText]
    );
  }, 120000);

  afterAll(async () => {
    if (ormContext !== undefined && feedId !== undefined) {
      await ormContext.dataSourceReadWrite.query(`DELETE FROM feed WHERE id = $1`, [feedId]);
      await ormContext.dataSourceReadWrite.query(`DELETE FROM person WHERE id_text = $1`, [
        personIdText,
      ]);
    }
    await stopTestApp(server, ormContext);
  });

  it('returns the hosted podcast', async () => {
    if (app === undefined) {
      throw new Error('Person channels test app did not start');
    }
    const base = await getBaseApiUrl();
    const response = await request(app).get(
      `${base}/person/${personIdText}/channels?page=1&limit=50&sort=recent&range=week&chip=podcasts`
    );
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      data: [
        {
          role: 'host',
          title: channelTitle,
        },
      ],
      meta: { count: 1 },
    });
  });
});
