import type { Server } from 'http';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { getQueueMediumIdFromType, SharableStatusEnum } from '@podverse/helpers';
import type { DirectoryFilterNote, ORMContext } from '@podverse/orm';

import { IntegrationTestNoopCategoryService, startTestApp, stopTestApp } from './helpers/index.js';

vi.mock('@podverse/orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@podverse/orm')>();

  return {
    ...actual,
    CategoryService: IntegrationTestNoopCategoryService,
  };
});

type OrmModule = typeof import('@podverse/orm');
type LoadDirectoryFilterSync =
  typeof import('@podverse/directory-filter-index').loadDirectoryFilterSync;
type EntityManager = ORMContext['dataSourceReadWrite']['manager'];

const runId = Date.now();
const idSuffix = String(runId % 100_000_000).padStart(8, '0');
const playlistIdText = `pdf${idSuffix}`;
const publicTitle = 'Filter List';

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

function mediumIdFromColumn(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'number' && Number.isInteger(value) && Number.isSafeInteger(value)) {
    return value;
  }
  if (typeof value === 'string' && /^-?\d+$/.test(value)) {
    const parsed = Number(value);
    if (Number.isSafeInteger(parsed)) {
      return parsed;
    }
  }
  throw new Error('expected a medium id');
}

function requireMediumId() {
  const mediumId = getQueueMediumIdFromType('av');
  if (mediumId === null) {
    throw new Error('AV medium id is required');
  }
  return mediumId;
}

function removedPlaylist(idText: string) {
  return {
    indexUid: 'directory-playlists',
    upserts: [],
    deletes: [idText],
    wait: false,
  };
}

describe('directory filter playlist index (real database)', () => {
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let manager: EntityManager | undefined;
  let orm: OrmModule | undefined;
  let loadSync: LoadDirectoryFilterSync | undefined;
  let accountId: number | undefined;
  const playlistIds: number[] = [];
  const accountIds: number[] = [];
  const flushed: DirectoryFilterNote[][] = [];

  const query = async (sql: string, params: unknown[] = []): Promise<unknown> => {
    if (!manager) {
      throw new Error('ORM manager required');
    }
    return manager.query(sql, params);
  };

  const readyOrm = (): OrmModule => {
    if (orm === undefined) {
      throw new Error('ORM is not ready');
    }
    return orm;
  };

  const installBridge = (): void => {
    flushed.length = 0;
    readyOrm().setDirectoryFilterIndexBridge({
      enabled: () => true,
      apply: async (notes) => {
        flushed.push(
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

  const requireAccountId = (): number => {
    if (accountId === undefined) {
      throw new Error('Seeded account required');
    }
    return accountId;
  };

  const playlists = () => {
    return new (readyOrm().PlaylistService)();
  };

  const loadPlaylist = async (idText: string) => {
    if (loadSync === undefined) {
      throw new Error('Directory filter loader is not ready');
    }
    return loadSync([{ kind: 'playlist', id: idText, op: 'sync', wait: false }]);
  };

  const createPlaylist = async (sharableStatusId: SharableStatusEnum, title: string) => {
    const created = await playlists().create(requireAccountId(), {
      title,
      medium_id: requireMediumId(),
      sharable_status_id: sharableStatusId,
    });
    playlistIds.push(created.id);
    return created;
  };

  const setPlaylist = async (
    idText: string,
    sharableStatusId: SharableStatusEnum,
    title: string
  ): Promise<void> => {
    await query(`UPDATE playlist SET sharable_status_id = $2, title = $3 WHERE id_text = $1`, [
      idText,
      sharableStatusId,
      title,
    ]);
  };

  beforeAll(async () => {
    const started = await startTestApp();
    server = started.server;
    ormContext = started.ormContext;
    if (!ormContext) {
      throw new Error('ORM context required for the directory filter playlist integration test');
    }
    manager = ormContext.dataSourceReadWrite.manager;
    orm = await import('@podverse/orm');
    const index = await import('@podverse/directory-filter-index');
    loadSync = index.loadDirectoryFilterSync;
    // Startup registers the real bridge. Replace it before any save in this file.
    installBridge();

    const email = `dir-filter-playlist-${runId}@example.com`;
    const accountService = new (readyOrm().AccountService)();
    await accountService.create({
      email,
      password: 'IntegrationTest1!',
      locale: 'en-US',
      terms_version: '2026-10-15',
    });
    const account = await accountService.getByEmail(email);
    if (!account) {
      throw new Error('Failed to load the directory filter playlist account');
    }
    accountIds.push(account.id);
    accountId = account.id;

    const id = await query(
      `INSERT INTO playlist
         (id_text, account_id, sharable_status_id, medium_id, title, last_updated)
       VALUES ($1, $2, $3, $4, $5, now())
       RETURNING id`,
      [playlistIdText, account.id, SharableStatusEnum.Public, requireMediumId(), publicTitle]
    );
    playlistIds.push(asId(firstRow(id).id));
  }, 120000);

  beforeEach(async () => {
    installBridge();
    await readyOrm().flushDirectoryFilterPending();
    flushed.length = 0;
  });

  afterEach(() => {
    readyOrm().setDirectoryFilterIndexBridge(null);
  });

  afterAll(async () => {
    try {
      if (manager && playlistIds.length > 0) {
        await manager.query(`DELETE FROM playlist WHERE id = ANY($1::int[])`, [playlistIds]);
      }
      if (orm !== undefined && accountIds.length > 0) {
        const accountService = new orm.AccountService();
        for (const id of accountIds) {
          await accountService.delete(id);
        }
      }
    } finally {
      await stopTestApp(server, ormContext);
    }
  });

  it('upserts a public playlist and deletes unlisted, private, and blank rows', async () => {
    const storedMedium = mediumIdFromColumn(
      firstRow(await query(`SELECT medium_id FROM playlist WHERE id_text = $1`, [playlistIdText]))
        .medium_id
    );
    const values: Record<string, string | number> = { text: publicTitle, popularity: 0 };
    if (storedMedium !== null) {
      values.mediumId = storedMedium;
    }
    expect(await loadPlaylist(playlistIdText)).toEqual([
      {
        indexUid: 'directory-playlists',
        upserts: [{ id: playlistIdText, values }],
        deletes: [],
        wait: false,
      },
    ]);

    await setPlaylist(playlistIdText, SharableStatusEnum.Unlisted, publicTitle);
    expect(await loadPlaylist(playlistIdText)).toEqual([removedPlaylist(playlistIdText)]);

    await setPlaylist(playlistIdText, SharableStatusEnum.Private, publicTitle);
    expect(await loadPlaylist(playlistIdText)).toEqual([removedPlaylist(playlistIdText)]);

    await setPlaylist(playlistIdText, SharableStatusEnum.Public, '   ');
    expect(await loadPlaylist(playlistIdText)).toEqual([removedPlaylist(playlistIdText)]);
  });

  it('flushes a sync note when a public playlist is created', async () => {
    const created = await createPlaylist(SharableStatusEnum.Public, 'Public Playlist');
    expect(flushed).toEqual([[{ kind: 'playlist', id: created.id_text, op: 'sync', wait: false }]]);
  });

  it('flushes nothing when a private playlist is created', async () => {
    await createPlaylist(SharableStatusEnum.Private, 'Private Playlist');
    expect(flushed).toEqual([]);
  });

  it('flushes a waited sync when a public playlist becomes unlisted', async () => {
    const created = await createPlaylist(SharableStatusEnum.Public, 'Listed Playlist');
    flushed.length = 0;
    await playlists().update(requireAccountId(), created.id_text, {
      sharable_status_id: SharableStatusEnum.Unlisted,
    });
    expect(flushed).toEqual([[{ kind: 'playlist', id: created.id_text, op: 'sync', wait: true }]]);
  });

  it('flushes nothing when a private playlist stays private', async () => {
    const created = await createPlaylist(SharableStatusEnum.Private, 'Private Playlist');
    await playlists().update(requireAccountId(), created.id_text, {
      title: 'Renamed Private',
      sharable_status_id: SharableStatusEnum.Private,
    });
    expect(flushed).toEqual([]);
  });

  it('flushes a delete when a public playlist is deleted', async () => {
    const created = await createPlaylist(SharableStatusEnum.Public, 'Doomed Playlist');
    flushed.length = 0;
    await playlists().delete(requireAccountId(), created.id_text);
    expect(flushed).toEqual([
      [{ kind: 'playlist', id: created.id_text, op: 'delete', wait: true }],
    ]);
  });

  it('flushes nothing when the item count is refreshed', async () => {
    const created = await createPlaylist(SharableStatusEnum.Public, 'Counted Playlist');
    flushed.length = 0;
    await playlists().updateLastUpdatedAndItemCount(created.id_text);
    expect(flushed).toEqual([]);
  });
});
