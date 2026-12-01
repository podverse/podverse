import type { Server } from 'http';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { SharableStatusEnum } from '@podverse/helpers';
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

const PASSWORD = 'IntegrationTest1!';
const PUBLIC_DISPLAY_NAME = 'Directory Ada';
const PUBLIC_BIO = 'Listener biography stays off the document';

type SeededAccount = { id: number; idText: string; email: string };

type DirectoryFilterBridge = {
  enabled: () => boolean;
  apply: (notes: readonly DirectoryFilterNote[]) => Promise<'ok' | 'retry' | 'drop'>;
};

describe('directory filter account index', () => {
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let applied: DirectoryFilterNote[][] = [];
  const createdAccountIds: number[] = [];
  const runId = Date.now();

  const requireOrm = (): ORMContext => {
    if (!ormContext) {
      throw new Error('ORM context required');
    }
    return ormContext;
  };

  const useDirectoryFilterBridge = async (bridge: DirectoryFilterBridge | null): Promise<void> => {
    const { setDirectoryFilterIndexBridge } = await import('@podverse/orm');
    setDirectoryFilterIndexBridge(bridge);
  };

  const createAccount = async (label: string): Promise<SeededAccount> => {
    const { AccountService } = await import('@podverse/orm');
    const email = `directory-filter-account-${label}-${runId}@example.com`;
    const accountService = new AccountService();
    await accountService.create({
      email,
      password: PASSWORD,
      locale: 'en-US',
    });
    const account = await accountService.getByEmail(email);
    if (!account) {
      throw new Error(`Failed to load account ${label}`);
    }
    createdAccountIds.push(account.id);
    return { id: account.id, idText: account.id_text, email };
  };

  const setAccountIndexRow = async (
    accountId: number,
    status: SharableStatusEnum,
    displayName: string | null,
    bio: string | null
  ): Promise<void> => {
    const db = requireOrm().dataSourceReadWrite;
    await db.query('UPDATE account SET sharable_status_id = $2 WHERE id = $1', [accountId, status]);
    await db.query('UPDATE account_profile SET display_name = $2, bio = $3 WHERE account_id = $1', [
      accountId,
      displayName,
      bio,
    ]);
  };

  const updateAccount = async (
    accountId: number,
    input: {
      displayName: string | null;
      status: SharableStatusEnum;
      locale: string;
      bio?: string | null;
    }
  ): Promise<void> => {
    const { AccountService } = await import('@podverse/orm');
    await new AccountService().update(accountId, {
      display_name: input.displayName,
      bio: input.bio ?? null,
      sharable_status: input.status,
      locale: input.locale,
    });
  };

  beforeAll(async () => {
    const started = await startTestApp();
    server = started.server;
    ormContext = started.ormContext;
    if (!ormContext) {
      throw new Error('ORM context required');
    }
  }, 30000);

  // Startup registers the directory filter bridge. Install the test bridge after that.
  beforeEach(async () => {
    applied = [];
    await useDirectoryFilterBridge({
      enabled: () => true,
      apply: async (notes) => {
        applied.push([...notes]);
        return 'ok';
      },
    });
  });

  afterEach(async () => {
    await useDirectoryFilterBridge(null);
  });

  afterAll(async () => {
    if (ormContext) {
      const { AccountService } = await import('@podverse/orm');
      const accountService = new AccountService();
      for (const accountId of createdAccountIds) {
        await accountService.delete(accountId);
      }
    }
    await stopTestApp(server, ormContext);
  });

  it('upserts a public display name and deletes every other account row', async () => {
    const named = await createAccount('public-named');
    await setAccountIndexRow(named.id, SharableStatusEnum.Public, PUBLIC_DISPLAY_NAME, PUBLIC_BIO);
    const hidden = await createAccount('private-named');
    await setAccountIndexRow(hidden.id, SharableStatusEnum.Private, 'Hidden Ada', null);
    const unlisted = await createAccount('unlisted-named');
    await setAccountIndexRow(unlisted.id, SharableStatusEnum.Unlisted, 'Unlisted Ada', null);
    const noName = await createAccount('public-null');
    await setAccountIndexRow(noName.id, SharableStatusEnum.Public, null, PUBLIC_BIO);
    const blank = await createAccount('public-blank');
    await setAccountIndexRow(blank.id, SharableStatusEnum.Public, '   ', null);

    const { loadDirectoryFilterSync } = await import('@podverse/directory-filter-index');
    const upserts = await loadDirectoryFilterSync([
      { kind: 'account', id: named.idText, op: 'sync', wait: false },
    ]);
    expect(upserts).toHaveLength(1);
    const change = upserts[0];
    if (change === undefined) {
      throw new Error('expected an account index change');
    }
    expect(change.indexUid).toBe('directory-accounts');
    expect(change.deletes).toEqual([]);
    expect(change.wait).toBe(false);
    expect(change.upserts).toHaveLength(1);
    const document = change.upserts[0];
    if (document === undefined) {
      throw new Error('expected an account document');
    }
    expect(document.id).toBe(named.idText);
    expect(document.values.text).toBe(PUBLIC_DISPLAY_NAME);
    expect(document.values).not.toHaveProperty('username');
    expect(document.values).not.toHaveProperty('email');
    expect(document.values).not.toHaveProperty('bio');
    const encoded = JSON.stringify(document.values);
    expect(encoded).not.toContain(named.email);
    expect(encoded).not.toContain(PUBLIC_BIO);
    expect(encoded).not.toContain('Anonymous');
    for (const value of Object.values(document.values)) {
      if (typeof value === 'string') {
        expect(value).toBe(PUBLIC_DISPLAY_NAME);
      }
    }

    for (const idText of [hidden.idText, unlisted.idText, noName.idText, blank.idText]) {
      const deleted = await loadDirectoryFilterSync([
        { kind: 'account', id: idText, op: 'sync', wait: false },
      ]);
      expect(deleted).toEqual([
        {
          indexUid: 'directory-accounts',
          upserts: [],
          deletes: [idText],
          wait: false,
        },
      ]);
    }
  }, 60000);

  it('flushes a waiting note when a named public account becomes private', async () => {
    const account = await createAccount('to-private');
    await updateAccount(account.id, {
      displayName: PUBLIC_DISPLAY_NAME,
      status: SharableStatusEnum.Public,
      locale: 'en-US',
    });
    applied.length = 0;
    await updateAccount(account.id, {
      displayName: PUBLIC_DISPLAY_NAME,
      status: SharableStatusEnum.Private,
      locale: 'en-US',
    });
    expect(applied).toEqual([[{ kind: 'account', id: account.idText, op: 'sync', wait: true }]]);
  }, 60000);

  it('does not flush a private account whose display name stays empty', async () => {
    const account = await createAccount('stay-private');
    applied.length = 0;
    await updateAccount(account.id, {
      displayName: null,
      status: SharableStatusEnum.Private,
      locale: 'es-ES',
    });
    expect(applied).toEqual([]);
  }, 60000);

  it('flushes when a public profile gains or loses its display name', async () => {
    const account = await createAccount('profile');
    await setAccountIndexRow(account.id, SharableStatusEnum.Public, null, null);
    const { Account, AccountProfileService } = await import('@podverse/orm');
    const row = await requireOrm()
      .dataSourceReadWrite.getRepository(Account)
      .findOne({ where: { id: account.id } });
    if (!row || row.sharable_status_id !== SharableStatusEnum.Public) {
      throw new Error('expected a public account');
    }

    applied.length = 0;
    const profileService = new AccountProfileService();
    await profileService.update(row, { display_name: 'Directory Bea', bio: null });
    expect(applied).toEqual([[{ kind: 'account', id: account.idText, op: 'sync', wait: false }]]);

    applied.length = 0;
    await profileService.update(row, { display_name: '   ', bio: null });
    expect(applied).toEqual([[{ kind: 'account', id: account.idText, op: 'sync', wait: true }]]);
  }, 60000);
});
