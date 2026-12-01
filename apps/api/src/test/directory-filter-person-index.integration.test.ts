import { randomUUID } from 'node:crypto';

import type { Server } from 'http';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { MediumEnum } from '@podverse/helpers';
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

type OrmModule = typeof import('@podverse/orm');
type LoadDirectoryFilterSync =
  typeof import('@podverse/directory-filter-index').loadDirectoryFilterSync;
type PersonSeed = { id: number; idText: string; displayName: string };

const token = randomUUID().replaceAll('-', '').slice(0, 12);

function personName(role: string): string {
  return `Person ${role} ${token}`;
}

function personPublicId(prefix: string): string {
  return `${prefix}${randomUUID().replaceAll('-', '').slice(0, 9)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function integerId(value: unknown): number {
  if (typeof value === 'number' && Number.isInteger(value)) {
    return value;
  }
  if (typeof value === 'string' && /^[0-9]+$/.test(value)) {
    return Number(value);
  }
  throw new Error('expected an id');
}

function personRows(value: unknown): PersonSeed[] {
  if (!Array.isArray(value)) {
    throw new Error('expected person rows');
  }
  return value.map((row) => {
    if (!isRecord(row) || typeof row.id_text !== 'string' || typeof row.display_name !== 'string') {
      throw new Error('expected a person row');
    }
    return {
      id: integerId(row.id),
      idText: row.id_text,
      displayName: row.display_name,
    };
  });
}

function requirePerson(people: readonly PersonSeed[], idText: string): PersonSeed {
  const person = people.find((row) => row.idText === idText);
  if (person === undefined) {
    throw new Error('expected a seeded person');
  }
  return person;
}

function requirePersonName(people: readonly PersonSeed[], displayName: string): PersonSeed {
  const person = people.find((row) => row.displayName === displayName);
  if (person === undefined) {
    throw new Error('expected a credited person');
  }
  return person;
}

function credit(name: string) {
  return {
    name,
    role: 'host',
    person_group: 'cast',
    img: null,
    href: null,
  };
}

function indexedPerson(person: PersonSeed) {
  return [
    {
      indexUid: 'directory-people',
      upserts: [
        {
          id: person.idText,
          values: { text: person.displayName, popularity: 0 },
        },
      ],
      deletes: [],
      wait: false,
    },
  ];
}

function removedPerson(idText: string) {
  return [
    {
      indexUid: 'directory-people',
      upserts: [],
      deletes: [idText],
      wait: false,
    },
  ];
}

function personSyncNotes(people: readonly PersonSeed[], wait: boolean): DirectoryFilterNote[] {
  return [...people]
    .sort((left, right) => left.id - right.id)
    .map((person) => ({
      kind: 'person',
      id: String(person.id),
      op: 'sync',
      wait,
    }));
}

function sortedNotes(notes: readonly DirectoryFilterNote[]): DirectoryFilterNote[] {
  return [...notes].sort((left, right) => Number(left.id) - Number(right.id));
}

describe('directory filter person index', () => {
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let orm: OrmModule | undefined;
  let loadSync: LoadDirectoryFilterSync | undefined;
  let applied: DirectoryFilterNote[][] = [];
  let podcastIndexSlot = 0;
  const feedIds: number[] = [];
  const personIdTexts: string[] = [];

  const readyOrm = (): OrmModule => {
    if (orm === undefined) {
      throw new Error('ORM is not ready');
    }
    return orm;
  };

  const query = async (sql: string, params: readonly unknown[] = []): Promise<unknown> => {
    if (!ormContext) {
      throw new Error('ORM context required');
    }
    return ormContext.dataSourceReadWrite.query(sql, [...params]);
  };

  const remember = (people: readonly PersonSeed[]): PersonSeed[] => {
    for (const person of people) {
      personIdTexts.push(person.idText);
    }
    return [...people];
  };

  const installBridge = (): void => {
    readyOrm().setDirectoryFilterIndexBridge({
      enabled: () => true,
      apply: async (notes) => {
        applied.push(
          notes.map((note) => ({
            kind: note.kind,
            id: note.id,
            op: note.op,
            wait: note.wait,
          }))
        );
        return 'ok';
      },
    });
  };

  const flush = async (): Promise<void> => {
    await readyOrm().flushDirectoryFilterPending();
  };

  const loadPerson = async (personId: number) => {
    if (loadSync === undefined) {
      throw new Error('Directory filter loader is not ready');
    }
    return loadSync([{ kind: 'person', id: String(personId), op: 'sync', wait: false }]);
  };

  const nextPodcastIndexId = (): number => {
    podcastIndexSlot += 1;
    const hex = randomUUID().replaceAll('-', '').slice(0, 6);
    const parsed = Number.parseInt(hex, 16) % 200_000_000;
    return 1_840_000_000 + parsed + podcastIndexSlot;
  };

  const peopleByDisplayName = async (names: readonly string[]): Promise<PersonSeed[]> => {
    return remember(
      personRows(
        await query(
          `SELECT id, id_text, display_name FROM person WHERE display_name = ANY($1::text[])`,
          [names]
        )
      )
    );
  };

  const seedChannel = async (title: string) => {
    const { Channel, Feed } = readyOrm();
    const manager = ormContext?.dataSourceReadWrite.manager;
    if (manager === undefined) {
      throw new Error('ORM context required');
    }
    const feed = await manager.getRepository(Feed).save(
      manager.getRepository(Feed).create({
        url: `https://directory-filter-person-${randomUUID()}.example.com/feed.xml`,
        podcast_index_id: nextPodcastIndexId(),
      })
    );
    feedIds.push(feed.id);
    const channel = await manager.getRepository(Channel).save(
      manager.getRepository(Channel).create({
        feed_id: feed.id,
        medium_id: MediumEnum.Podcast,
        title,
      })
    );
    await query(
      `INSERT INTO feed_policy (feed_id, parse_allowed, public_visible, add_allowed)
       VALUES ($1, true, true, true)`,
      [feed.id]
    );
    return { feedId: feed.id, channel };
  };

  const seedItem = async (channelId: number, title: string) => {
    const { Item, ItemFlagStatusStatusEnum } = readyOrm();
    const manager = ormContext?.dataSourceReadWrite.manager;
    if (manager === undefined) {
      throw new Error('ORM context required');
    }
    const repo = manager.getRepository(Item);
    return repo.save(
      repo.create({
        channel_id: String(channelId),
        title,
        item_flag_status: { id: ItemFlagStatusStatusEnum.Active },
        guid: `https://directory-filter-person-${randomUUID()}.example.com/item`,
      })
    );
  };

  beforeAll(async () => {
    const started = await startTestApp();
    server = started.server;
    ormContext = started.ormContext;
    if (!ormContext) {
      throw new Error('ORM context required for the directory filter person index test');
    }
    orm = await import('@podverse/orm');
    const index = await import('@podverse/directory-filter-index');
    loadSync = index.loadDirectoryFilterSync;
    // Startup registers the real bridge. Replace it after the app is up.
    installBridge();
    await flush();
    applied = [];
  }, 120000);

  beforeEach(async () => {
    installBridge();
    await flush();
    applied = [];
  });

  afterEach(async () => {
    await flush();
    readyOrm().setDirectoryFilterIndexBridge(null);
  });

  afterAll(async () => {
    try {
      if (orm !== undefined) {
        orm.setDirectoryFilterIndexBridge(null);
      }
      if (ormContext && feedIds.length > 0) {
        await ormContext.dataSourceReadWrite.query(`DELETE FROM feed WHERE id = ANY($1::int[])`, [
          feedIds,
        ]);
      }
      if (ormContext && personIdTexts.length > 0) {
        await ormContext.dataSourceReadWrite.query(
          `DELETE FROM person WHERE id_text = ANY($1::text[])`,
          [personIdTexts]
        );
      }
    } finally {
      await stopTestApp(server, ormContext);
    }
  });

  it('upserts a named public credit and deletes a blank or uncredited person', async () => {
    const listedIdText = personPublicId('p');
    const hiddenIdText = personPublicId('h');
    const castIdText = personPublicId('c');
    const blankIdText = personPublicId('b');
    const listedName = personName('List');
    const hiddenName = personName('Hidden');
    const castName = personName('Cast');
    const blankKey = `blank${token}`;
    const seeded = remember(
      personRows(
        await query(
          `INSERT INTO person
             (id_text, name_key, display_name, item_appearance_count, channel_cast_count)
           VALUES ($1, public.person_name_key($2), $2, 1, 0),
                  ($3, public.person_name_key($4), $4, 0, 0),
                  ($5, public.person_name_key($6), $6, 0, 1),
                  ($7, $8, '   ', 1, 0)
           RETURNING id, id_text, display_name`,
          [
            listedIdText,
            listedName,
            hiddenIdText,
            hiddenName,
            castIdText,
            castName,
            blankIdText,
            blankKey,
          ]
        )
      )
    );
    const listed = requirePerson(seeded, listedIdText);
    const hidden = requirePerson(seeded, hiddenIdText);
    const cast = requirePerson(seeded, castIdText);
    const blank = requirePerson(seeded, blankIdText);

    expect(await loadPerson(listed.id)).toEqual(indexedPerson(listed));
    expect(await loadPerson(cast.id)).toEqual(indexedPerson(cast));
    expect(await loadPerson(hidden.id)).toEqual(removedPerson(hidden.idText));
    expect(await loadPerson(blank.id)).toEqual(removedPerson(blank.idText));
    expect(listed.displayName).toBe(listedName);
    expect(cast.displayName).toBe(castName);
  }, 60000);

  it('records one person note per id and leaves every credit pending until one flush', async () => {
    const ada = personName('Ada');
    const bea = personName('Bea');
    const cam = personName('Cam');
    const show = await seedChannel(`Directory people ${token} items`);
    const first = await seedItem(show.channel.id, `Episode one ${token}`);
    const second = await seedItem(show.channel.id, `Episode two ${token}`);
    const itemPeople = new (readyOrm().ItemPersonService)();

    await itemPeople.updateMany(first, [credit(ada), credit(bea)]);
    expect(applied).toEqual([]);
    await itemPeople.updateMany(second, [credit(ada), credit(cam)]);
    const people = await peopleByDisplayName([ada, bea, cam]);
    expect(applied).toEqual([]);
    expect(people.map((person) => person.displayName).sort()).toEqual([ada, bea, cam].sort());
    await flush();
    expect(applied).toHaveLength(1);
    expect(sortedNotes(applied[0] ?? [])).toEqual(personSyncNotes(people, false));
    for (const person of people) {
      expect(await loadPerson(person.id)).toEqual(indexedPerson(person));
    }
  }, 60000);

  it('notes a removed credit and deletes the person who has no public credit left', async () => {
    const keptName = personName('Kept');
    const droppedName = personName('Dropped');
    const show = await seedChannel(`Directory people ${token} removed`);
    const item = await seedItem(show.channel.id, `Episode removed ${token}`);
    const itemPeople = new (readyOrm().ItemPersonService)();

    await itemPeople.updateMany(item, [credit(keptName), credit(droppedName)]);
    const people = await peopleByDisplayName([keptName, droppedName]);
    await flush();
    applied = [];
    await itemPeople.updateMany(item, [credit(keptName)]);
    expect(applied).toEqual([]);
    await flush();

    expect(people.map((person) => person.displayName).sort()).toEqual(
      [keptName, droppedName].sort()
    );
    expect(applied).toHaveLength(1);
    expect(sortedNotes(applied[0] ?? [])).toEqual(personSyncNotes(people, false));
    const kept = requirePersonName(people, keptName);
    const dropped = requirePersonName(people, droppedName);
    expect(await loadPerson(kept.id)).toEqual(indexedPerson(kept));
    expect(await loadPerson(dropped.id)).toEqual(removedPerson(dropped.idText));
  }, 60000);

  it('records each channel cast note without waiting and flushes them together', async () => {
    const host = personName('Host');
    const cohost = personName('Cohost');
    const show = await seedChannel(`Directory people ${token} cast`);
    const channelPeople = new (readyOrm().ChannelPersonService)();

    await channelPeople.updateMany(show.channel, [credit(host), credit(cohost)]);
    const people = await peopleByDisplayName([host, cohost]);
    expect(applied).toEqual([]);
    expect(people.map((person) => person.displayName).sort()).toEqual([host, cohost].sort());
    await flush();
    expect(applied).toHaveLength(1);
    expect(sortedNotes(applied[0] ?? [])).toEqual(personSyncNotes(people, false));
    for (const person of people) {
      expect(await loadPerson(person.id)).toEqual(indexedPerson(person));
    }
  }, 60000);

  it('waits on a feed recompute and deletes people when the feed is hidden', async () => {
    const guestName = personName('Guest');
    const show = await seedChannel(`Directory people ${token} policy`);
    const item = await seedItem(show.channel.id, `Episode policy ${token}`);
    const { FeedPolicyService, ItemPersonService } = readyOrm();
    await new ItemPersonService().updateMany(item, [credit(guestName)]);
    const guest = requirePersonName(await peopleByDisplayName([guestName]), guestName);
    await flush();
    applied = [];

    const visible = await new FeedPolicyService().recomputePolicy(show.feedId);
    expect(visible.public_visible).toBe(true);
    expect(applied).toEqual([]);
    await flush();
    expect(applied).toEqual([
      [
        { kind: 'person', id: String(guest.id), op: 'sync', wait: true },
        { kind: 'feed', id: String(show.feedId), op: 'sync', wait: false },
      ],
    ]);
    expect(await loadPerson(guest.id)).toEqual(indexedPerson(guest));

    applied = [];
    await query(
      `INSERT INTO feed_condition (feed_id, feed_condition_type_id, is_active, source)
       SELECT $1, id, true, 'auto'
       FROM feed_condition_type
       WHERE condition_key = 'manual_block'`,
      [show.feedId]
    );
    const hidden = await new FeedPolicyService().recomputePolicy(show.feedId);
    expect(hidden.public_visible).toBe(false);
    expect(applied).toEqual([]);
    await flush();
    expect(applied).toEqual([
      [
        { kind: 'person', id: String(guest.id), op: 'sync', wait: true },
        { kind: 'feed', id: String(show.feedId), op: 'sync', wait: true },
      ],
    ]);
    expect(await loadPerson(guest.id)).toEqual(removedPerson(guest.idText));
  }, 60000);
});
