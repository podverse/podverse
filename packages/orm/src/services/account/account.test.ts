import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  findOneRead,
  hasEveryCategory,
  readRepository,
  readWriteMethods,
  readWriteRepository,
  rwCreateQueryBuilder,
  rwFindOne,
  seedDefaultsForAccount,
} = vi.hoisted(() => {
  const findOneRead = vi.fn();
  const rwFind = vi.fn();
  const rwFindOne = vi.fn();
  const rwSave = vi.fn();
  const rwCreate = vi.fn();
  const rwRemove = vi.fn();
  const rwUpdate = vi.fn();
  const rwDelete = vi.fn();
  const rwInsert = vi.fn();
  const rwCreateQueryBuilder = vi.fn();
  return {
    findOneRead,
    hasEveryCategory: vi.fn(),
    seedDefaultsForAccount: vi.fn(),
    rwCreateQueryBuilder,
    rwFindOne,
    readRepository: {
      findOne: findOneRead,
    },
    readWriteRepository: {
      create: rwCreate,
      createQueryBuilder: rwCreateQueryBuilder,
      delete: rwDelete,
      find: rwFind,
      findOne: rwFindOne,
      insert: rwInsert,
      remove: rwRemove,
      save: rwSave,
      update: rwUpdate,
    },
    readWriteMethods: [
      rwFind,
      rwFindOne,
      rwSave,
      rwCreate,
      rwRemove,
      rwUpdate,
      rwDelete,
      rwInsert,
      rwCreateQueryBuilder,
    ],
  };
});

vi.mock('@orm/db/index.js', () => ({
  AppDataSourceRead: {
    getRepository: () => readRepository,
  },
  AppDataSourceReadWrite: {
    getRepository: () => readWriteRepository,
  },
}));

vi.mock('@orm/config/index.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@orm/config/index.js')>();
  return {
    ...actual,
    getDefaultLocale: () => 'en-US',
  };
});

vi.mock('./accountNotificationPreference.js', () => {
  const hasEveryCategoryMock = hasEveryCategory;
  const seedDefaultsForAccountMock = seedDefaultsForAccount;
  return {
    AccountNotificationPreferenceService: class AccountNotificationPreferenceService {
      hasEveryCategory = hasEveryCategoryMock;
      seedDefaultsForAccount = seedDefaultsForAccountMock;
    },
  };
});

import { AccountService } from './account.js';

const ACCOUNT_ID = 42;

type InsertBuilder = {
  insert: () => InsertBuilder;
  into: () => InsertBuilder;
  values: () => InsertBuilder;
  orIgnore: () => InsertBuilder;
  execute: () => Promise<void>;
};

const insertBuilder: InsertBuilder = {
  insert() {
    return insertBuilder;
  },
  into() {
    return insertBuilder;
  },
  values() {
    return insertBuilder;
  },
  orIgnore() {
    return insertBuilder;
  },
  async execute(): Promise<void> {},
};

type LoadedAccount = {
  id: number;
  account_settings: {
    id: number;
    account_settings_locale: { locale: string } | null;
    account_settings_playback: { preferred_media_type: string } | null;
    account_settings_notification: {
      id: number;
      account_settings_notification_types: { type: string }[];
    } | null;
  } | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function completeAccount(): LoadedAccount {
  return {
    id: ACCOUNT_ID,
    account_settings: {
      id: 7,
      account_settings_locale: { locale: 'en-US' },
      account_settings_playback: { preferred_media_type: 'video' },
      account_settings_notification: {
        id: 3,
        account_settings_notification_types: [{ type: 'new-item' }, { type: 'livestream-started' }],
      },
    },
  };
}

function findOptionsAt(callIndex: number): Record<string, unknown> {
  const options = findOneRead.mock.calls[callIndex]?.[0];
  if (!isRecord(options)) {
    throw new Error('expected find options');
  }
  return options;
}

function expectNoReadWriteRepositoryUse(): void {
  for (const method of readWriteMethods) {
    expect(method).not.toHaveBeenCalled();
  }
}

describe('AccountService.get', () => {
  beforeEach(() => {
    findOneRead.mockReset();
    hasEveryCategory.mockReset();
    seedDefaultsForAccount.mockReset();
    for (const method of readWriteMethods) {
      method.mockReset();
    }
    rwCreateQueryBuilder.mockReturnValue(insertBuilder);
    rwFindOne.mockResolvedValue({
      id: 3,
      account_settings_notification_types: [{ type: 'new-item' }],
    });
    seedDefaultsForAccount.mockResolvedValue([]);
  });

  it('returns the first load when settings and preference categories are complete', async () => {
    const loaded = completeAccount();
    findOneRead.mockResolvedValueOnce(loaded);
    hasEveryCategory.mockResolvedValue(true);

    const result = await new AccountService().get(ACCOUNT_ID);

    expect(findOneRead).toHaveBeenCalledTimes(1);
    expectNoReadWriteRepositoryUse();
    expect(seedDefaultsForAccount).not.toHaveBeenCalled();
    expect(result).toBe(loaded);
  });

  it('repairs and refetches when a preference category is missing', async () => {
    const loaded = completeAccount();
    const refetched = completeAccount();
    findOneRead.mockResolvedValueOnce(loaded).mockResolvedValueOnce(refetched);
    hasEveryCategory.mockResolvedValue(false);

    const result = await new AccountService().get(ACCOUNT_ID);

    expect(seedDefaultsForAccount).toHaveBeenCalledWith(ACCOUNT_ID);
    expect(findOneRead).toHaveBeenCalledTimes(2);
    expect(findOptionsAt(0)).toBe(findOptionsAt(1));
    expect(result).toBe(refetched);
  });

  it('repairs and refetches when playback settings are missing', async () => {
    const loaded = completeAccount();
    const settings = loaded.account_settings;
    if (!settings) {
      throw new Error('expected settings on the loaded account');
    }
    settings.account_settings_playback = null;
    const refetched = completeAccount();
    findOneRead.mockResolvedValueOnce(loaded).mockResolvedValueOnce(refetched);
    hasEveryCategory.mockResolvedValue(true);

    const result = await new AccountService().get(ACCOUNT_ID);

    expect(seedDefaultsForAccount).toHaveBeenCalledWith(ACCOUNT_ID);
    expect(findOneRead).toHaveBeenCalledTimes(2);
    expect(findOptionsAt(0)).toBe(findOptionsAt(1));
    expect(result).toBe(refetched);
  });

  it('repairs and refetches when notification types are empty', async () => {
    const loaded = completeAccount();
    const notification = loaded.account_settings?.account_settings_notification;
    if (!notification) {
      throw new Error('expected notification settings on the loaded account');
    }
    notification.account_settings_notification_types = [];
    const refetched = completeAccount();
    findOneRead.mockResolvedValueOnce(loaded).mockResolvedValueOnce(refetched);
    hasEveryCategory.mockResolvedValue(true);
    rwFindOne.mockResolvedValue({
      id: 3,
      account_settings_notification_types: [],
    });

    const result = await new AccountService().get(ACCOUNT_ID);

    expect(seedDefaultsForAccount).toHaveBeenCalledWith(ACCOUNT_ID);
    expect(findOneRead).toHaveBeenCalledTimes(2);
    expect(findOptionsAt(0)).toBe(findOptionsAt(1));
    expect(result).toBe(refetched);
  });

  it('returns null without repair when the account is missing', async () => {
    findOneRead.mockResolvedValueOnce(null);
    hasEveryCategory.mockResolvedValue(true);

    const result = await new AccountService().get(ACCOUNT_ID);

    expect(result).toBeNull();
    expect(findOneRead).toHaveBeenCalledTimes(1);
    expect(seedDefaultsForAccount).not.toHaveBeenCalled();
    expectNoReadWriteRepositoryUse();
  });

  it('passes caller options such as relationLoadStrategy to both loads', async () => {
    const loaded = completeAccount();
    const refetched = completeAccount();
    findOneRead.mockResolvedValueOnce(loaded).mockResolvedValueOnce(refetched);
    hasEveryCategory.mockResolvedValue(false);

    const result = await new AccountService().get(ACCOUNT_ID, {
      relationLoadStrategy: 'query',
    });

    expect(result).toBe(refetched);
    expect(findOneRead).toHaveBeenCalledTimes(2);
    const options = findOptionsAt(0);
    expect(options).toBe(findOptionsAt(1));
    expect(options.relationLoadStrategy).toBe('query');
    expect(options.where).toEqual({ id: ACCOUNT_ID });
  });
});
