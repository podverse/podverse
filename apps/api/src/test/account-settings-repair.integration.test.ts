import { randomUUID } from 'node:crypto';

import type { Server } from 'http';
import type { EntityManager } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  AccountNotificationTypeEnum,
  DEFAULT_MEDIA_TYPE_PREFERENCE,
  NOTIFICATION_CATEGORY_VALUES,
  NotificationCategoryEnum,
} from '@podverse/helpers';
import type { Account, ORMContext } from '@podverse/orm';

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

type SettingsRowCounts = {
  settings: number;
  locales: number;
  playback: number;
  notifications: number;
  notificationTypes: number;
  preferences: number;
};

const COMPLETE_ROW_COUNTS: SettingsRowCounts = {
  settings: 1,
  locales: 1,
  playback: 1,
  notifications: 1,
  notificationTypes: 2,
  preferences: NOTIFICATION_CATEGORY_VALUES.length,
};

const DEFAULT_NOTIFICATION_TYPES = [
  AccountNotificationTypeEnum.LivestreamStarting,
  AccountNotificationTypeEnum.NewItem,
].sort();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function countValue(row: Record<string, unknown>, key: string): number {
  const value = row[key];
  if (typeof value === 'number' && Number.isInteger(value)) {
    return value;
  }
  if (typeof value === 'string' && /^-?\d+$/.test(value)) {
    return Number.parseInt(value, 10);
  }
  throw new Error(`expected integer ${key}`);
}

function firstRow(value: unknown): Record<string, unknown> {
  if (!Array.isArray(value) || !isRecord(value[0])) {
    throw new Error('expected one settings count row');
  }
  return value[0];
}

function categoriesFrom(value: unknown): string[] {
  if (!Array.isArray(value)) {
    throw new Error('expected category rows');
  }
  return value.map((row) => {
    if (!isRecord(row) || typeof row.category !== 'string') {
      throw new Error('expected category text');
    }
    return row.category;
  });
}

function notificationTypes(account: Account | null): string[] {
  const types =
    account?.account_settings?.account_settings_notification?.account_settings_notification_types;
  if (!Array.isArray(types)) {
    return [];
  }
  return types.map((row) => row.type).sort();
}

function settingsSnapshot(account: Account | null): {
  allowListenStats: boolean;
  locale: string | undefined;
  preferredMediaType: string | undefined;
  autoEnableOnSubscribe: boolean | undefined;
  notificationTypes: string[];
} {
  const settings = account?.account_settings;
  if (!settings) {
    throw new Error('expected account settings');
  }
  return {
    allowListenStats: settings.allow_listen_stats,
    locale: settings.account_settings_locale?.locale,
    preferredMediaType: settings.account_settings_playback?.preferred_media_type,
    autoEnableOnSubscribe: settings.account_settings_notification?.auto_enable_on_subscribe,
    notificationTypes: notificationTypes(account),
  };
}

describe('account settings repair', () => {
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;

  function requireManager(): EntityManager {
    if (!ormContext) {
      throw new Error('ORM context required');
    }
    return ormContext.dataSourceReadWrite.manager;
  }

  async function createAccount(): Promise<number> {
    const { AccountService } = await import('@podverse/orm');
    const email = `settings-repair-${randomUUID()}@example.com`;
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
    return account.id;
  }

  async function loadAccount(id: number): Promise<Account | null> {
    const { AccountService } = await import('@podverse/orm');
    return new AccountService().get(id);
  }

  async function countSettingsRows(accountId: number): Promise<SettingsRowCounts> {
    const result: unknown = await requireManager().query(
      `SELECT
         (SELECT count(*) FROM account_settings WHERE account_id = $1) AS settings,
         (SELECT count(*)
            FROM account_settings_locale locale_row
            INNER JOIN account_settings settings
              ON settings.id = locale_row.account_settings_id
            WHERE settings.account_id = $1) AS locales,
         (SELECT count(*)
            FROM account_settings_playback playback
            INNER JOIN account_settings settings
              ON settings.id = playback.account_settings_id
            WHERE settings.account_id = $1) AS playback,
         (SELECT count(*)
            FROM account_settings_notification notification
            INNER JOIN account_settings settings
              ON settings.id = notification.account_settings_id
            WHERE settings.account_id = $1) AS notifications,
         (SELECT count(*)
            FROM account_settings_notification_type notification_type
            INNER JOIN account_settings_notification notification
              ON notification.id = notification_type.account_settings_notification_id
            INNER JOIN account_settings settings
              ON settings.id = notification.account_settings_id
            WHERE settings.account_id = $1) AS notification_types,
         (SELECT count(*)
            FROM account_notification_preference
            WHERE account_id = $1) AS preferences`,
      [accountId]
    );
    const row = firstRow(result);
    return {
      settings: countValue(row, 'settings'),
      locales: countValue(row, 'locales'),
      playback: countValue(row, 'playback'),
      notifications: countValue(row, 'notifications'),
      notificationTypes: countValue(row, 'notification_types'),
      preferences: countValue(row, 'preferences'),
    };
  }

  async function preferenceCategories(accountId: number): Promise<string[]> {
    const result: unknown = await requireManager().query(
      `SELECT category::text AS category
       FROM account_notification_preference
       WHERE account_id = $1`,
      [accountId]
    );
    return categoriesFrom(result);
  }

  beforeAll(async () => {
    const started = await startTestApp();
    server = started.server;
    ormContext = started.ormContext;
  }, 120000);

  afterAll(async () => {
    await stopTestApp(server, ormContext);
  });

  it('restores playback settings after the playback row is removed', async () => {
    const id = await createAccount();
    await requireManager().query(
      `DELETE FROM account_settings_playback
       WHERE account_settings_id IN (
         SELECT id FROM account_settings WHERE account_id = $1
       )`,
      [id]
    );
    const removed = await countSettingsRows(id);
    expect(removed.playback).toBe(0);

    const account = await loadAccount(id);

    expect(account?.account_settings?.account_settings_playback?.preferred_media_type).toBe(
      DEFAULT_MEDIA_TYPE_PREFERENCE
    );
    const restored = await countSettingsRows(id);
    expect(restored.playback).toBe(1);
  });

  it('restores both default notification types after they are removed', async () => {
    const id = await createAccount();
    await requireManager().query(
      `DELETE FROM account_settings_notification_type
       WHERE account_settings_notification_id IN (
         SELECT notification.id
         FROM account_settings_notification notification
         INNER JOIN account_settings settings
           ON settings.id = notification.account_settings_id
         WHERE settings.account_id = $1
       )`,
      [id]
    );
    const removed = await countSettingsRows(id);
    expect(removed.notificationTypes).toBe(0);

    const account = await loadAccount(id);

    expect(notificationTypes(account)).toEqual(DEFAULT_NOTIFICATION_TYPES);
    const restored = await countSettingsRows(id);
    expect(restored.notificationTypes).toBe(DEFAULT_NOTIFICATION_TYPES.length);
  });

  it('restores a missing notification preference category', async () => {
    const id = await createAccount();
    const removedCategory = NotificationCategoryEnum.General;
    await requireManager().query(
      `DELETE FROM account_notification_preference
       WHERE account_id = $1
         AND category = $2::notification_category_options`,
      [id, removedCategory]
    );
    const before = await preferenceCategories(id);
    expect(before.includes(removedCategory)).toBe(false);

    await loadAccount(id);

    const after = await preferenceCategories(id);
    expect([...after].sort()).toEqual([...NOTIFICATION_CATEGORY_VALUES].sort());
  });

  it('returns equal settings and unchanged row counts for an untouched account', async () => {
    const id = await createAccount();
    const before = await countSettingsRows(id);
    expect(before).toEqual(COMPLETE_ROW_COUNTS);

    const first = await loadAccount(id);
    const second = await loadAccount(id);

    expect(settingsSnapshot(second)).toEqual(settingsSnapshot(first));
    expect(await countSettingsRows(id)).toEqual(before);
  });
});
