import { beforeEach, describe, expect, it, vi } from 'vitest';

const { upsertByDedupeKeyMock } = vi.hoisted(() => ({
  upsertByDedupeKeyMock: vi.fn(async (dto: Record<string, unknown>) => ({
    id: 1,
    status: 'pending',
    ...dto,
  })),
}));

vi.mock('@orm/services/account/scheduledJob.js', () => ({
  ScheduledJobService: class MockScheduledJobService {
    upsertByDedupeKey = upsertByDedupeKeyMock;
  },
}));

vi.mock('@orm/context.js', () => ({
  getLoggerService: () => {
    throw new Error('ORM context is not set');
  },
}));

import type {
  DirectoryFilterApplyStatus,
  DirectoryFilterNote,
} from './directoryFilterIndexNote.js';
import {
  flushDirectoryFilterPending,
  noteDirectoryFilter,
  setDirectoryFilterIndexBridge,
} from './directoryFilterIndexNote.js';

const clipDelete: DirectoryFilterNote = {
  kind: 'clip',
  id: 'abc',
  op: 'delete',
  wait: true,
};

const personSync: DirectoryFilterNote = {
  kind: 'person',
  id: '42',
  op: 'sync',
  wait: false,
};

describe('directory filter index notes', () => {
  beforeEach(async () => {
    upsertByDedupeKeyMock.mockClear();
    setDirectoryFilterIndexBridge({
      enabled: () => false,
      apply: async () => 'ok',
    });
    await flushDirectoryFilterPending();
    setDirectoryFilterIndexBridge(null);
  });

  it('drops pending notes when the bridge is disabled and writes no job', async () => {
    const apply = vi.fn(async (): Promise<DirectoryFilterApplyStatus> => 'ok');
    setDirectoryFilterIndexBridge({
      enabled: () => false,
      apply,
    });
    noteDirectoryFilter(clipDelete);

    await flushDirectoryFilterPending();
    setDirectoryFilterIndexBridge(null);
    await flushDirectoryFilterPending();

    expect(apply).not.toHaveBeenCalled();
    expect(upsertByDedupeKeyMock).not.toHaveBeenCalled();
  });

  it('enqueues one job per note when no bridge is registered', async () => {
    noteDirectoryFilter(clipDelete);
    noteDirectoryFilter(personSync);

    await flushDirectoryFilterPending();

    expect(upsertByDedupeKeyMock).toHaveBeenCalledTimes(2);
    expect(upsertByDedupeKeyMock).toHaveBeenCalledWith({
      dedupe_key: 'directory-filter:clip:abc',
      job_type: 'directory-filter-sync',
      payload: { kind: 'clip', id: 'abc', op: 'delete', wait: true },
      run_after: expect.any(Date),
    });
    expect(upsertByDedupeKeyMock).toHaveBeenCalledWith({
      dedupe_key: 'directory-filter:person:42',
      job_type: 'directory-filter-sync',
      payload: { kind: 'person', id: '42', op: 'sync', wait: false },
      run_after: expect.any(Date),
    });
  });

  it('writes no job when an enabled bridge returns ok', async () => {
    const apply = vi.fn(async (): Promise<DirectoryFilterApplyStatus> => 'ok');
    setDirectoryFilterIndexBridge({
      enabled: () => true,
      apply,
    });
    noteDirectoryFilter(clipDelete);

    await flushDirectoryFilterPending();

    expect(apply).toHaveBeenCalledWith([clipDelete]);
    expect(upsertByDedupeKeyMock).not.toHaveBeenCalled();
  });

  it('enqueues the job when an enabled bridge returns retry and does not throw', async () => {
    setDirectoryFilterIndexBridge({
      enabled: () => true,
      apply: async () => 'retry',
    });
    noteDirectoryFilter(clipDelete);

    await expect(flushDirectoryFilterPending()).resolves.toBeUndefined();

    expect(upsertByDedupeKeyMock).toHaveBeenCalledTimes(1);
  });

  it('keeps the later note for the same kind and id', async () => {
    noteDirectoryFilter({ ...clipDelete, op: 'sync', wait: false });
    noteDirectoryFilter(clipDelete);

    await flushDirectoryFilterPending();

    expect(upsertByDedupeKeyMock).toHaveBeenCalledTimes(1);
    expect(upsertByDedupeKeyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        dedupe_key: 'directory-filter:clip:abc',
        payload: { kind: 'clip', id: 'abc', op: 'delete', wait: true },
      })
    );
  });

  it('does not throw when the ORM logger is missing', async () => {
    setDirectoryFilterIndexBridge({
      enabled: () => true,
      apply: async () => 'drop',
    });
    noteDirectoryFilter(clipDelete);

    await expect(flushDirectoryFilterPending()).resolves.toBeUndefined();
    expect(upsertByDedupeKeyMock).not.toHaveBeenCalled();
  });

  it('logs one line when a flush of several notes is dropped', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    setDirectoryFilterIndexBridge({
      enabled: () => true,
      apply: async () => 'drop',
    });
    noteDirectoryFilter(clipDelete);
    noteDirectoryFilter(personSync);

    await flushDirectoryFilterPending();

    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy.mock.calls[0]?.[0]).toContain('count=2');
    expect(errorSpy.mock.calls[0]?.[0]).toContain('status=drop');
    errorSpy.mockRestore();
  });
});
