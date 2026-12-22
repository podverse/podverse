import { beforeEach, describe, expect, it, vi } from 'vitest';

import { isPlainObject } from '@podverse/helpers';

const savedArgs: unknown[] = [];
const saveMock = vi.fn(async (entity: unknown) => {
  savedArgs.push(entity);
});

vi.mock('@management-api/orm/db/index.js', () => ({
  AppDataSourceReadWrite: {
    getRepository: () => ({
      save: saveMock,
    }),
  },
}));

import { AuditLogService } from './auditLog.js';

const readSavedRecord = (): Record<string, unknown> => {
  const saved = savedArgs[0];
  if (!isPlainObject(saved)) {
    throw new Error('Expected saved audit record');
  }
  return saved;
};

const readSnapshot = (saved: Record<string, unknown>, key: string): Record<string, unknown> => {
  const snapshot = saved[key];
  if (!isPlainObject(snapshot)) {
    throw new Error(`Expected ${key} snapshot`);
  }
  return snapshot;
};

describe('AuditLogService', () => {
  let service: AuditLogService;

  beforeEach(() => {
    service = new AuditLogService();
    saveMock.mockClear();
    savedArgs.length = 0;
  });

  it('records an audit entry with all fields', async () => {
    await service.record({
      adminAccountId: 1,
      operation: 'create',
      tableName: 'feed_takedown_reason',
      rowId: 5,
      afterSnapshot: { id: 5, reason: 'spam' },
      requestId: 'req-123',
    });

    expect(saveMock).toHaveBeenCalledTimes(1);
    const saved = readSavedRecord();
    expect(saved.admin_account_id).toBe(1);
    expect(saved.operation).toBe('create');
    expect(saved.table_name).toBe('feed_takedown_reason');
    expect(saved.row_id).toBe(5);
    expect(saved.request_id).toBe('req-123');
  });

  it('redacts password fields in snapshots', async () => {
    await service.record({
      adminAccountId: 1,
      operation: 'update',
      tableName: 'some_table',
      rowId: 10,
      beforeSnapshot: {
        id: 10,
        name: 'visible',
        password: 'secret123',
      },
      afterSnapshot: {
        id: 10,
        name: 'visible-updated',
        password: 'newsecret456',
      },
      requestId: 'req-456',
    });

    const saved = readSavedRecord();
    const before = readSnapshot(saved, 'before_snapshot');
    const after = readSnapshot(saved, 'after_snapshot');

    expect(before.password).toBe('[REDACTED]');
    expect(before.name).toBe('visible');
    expect(after.password).toBe('[REDACTED]');
    expect(after.name).toBe('visible-updated');
  });

  it('redacts api_key, token, secret, credential fields', async () => {
    await service.record({
      adminAccountId: 1,
      operation: 'update',
      tableName: 'credentials',
      rowId: 1,
      beforeSnapshot: {
        api_key: 'key-abc',
        access_token: 'tok-xyz',
        client_secret: 'sec-123',
        user_credentials: 'cred-456',
        refresh_token: 'rt-789',
        private_key: 'pk-000',
        name: 'visible',
      },
      afterSnapshot: null,
      requestId: null,
    });

    const saved = readSavedRecord();
    const before = readSnapshot(saved, 'before_snapshot');

    expect(before.api_key).toBe('[REDACTED]');
    expect(before.access_token).toBe('[REDACTED]');
    expect(before.client_secret).toBe('[REDACTED]');
    expect(before.user_credentials).toBe('[REDACTED]');
    expect(before.refresh_token).toBe('[REDACTED]');
    expect(before.private_key).toBe('[REDACTED]');
    expect(before.name).toBe('visible');
  });

  it('handles null snapshots', async () => {
    await service.record({
      adminAccountId: 1,
      operation: 'delete',
      tableName: 'feed_takedown_reason',
      rowId: 3,
      beforeSnapshot: null,
      requestId: null,
    });

    const saved = readSavedRecord();
    expect(saved.before_snapshot).toBeNull();
    expect(saved.after_snapshot).toBeNull();
    expect(saved.request_id).toBeNull();
  });
});
