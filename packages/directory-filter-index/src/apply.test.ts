import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { DirectoryFilterNote } from '@podverse/orm';

const { engine, loadMock } = vi.hoisted(() => ({
  engine: {
    enabled: true,
    search: vi.fn(),
    ensureIndex: vi.fn(),
    updateSettings: vi.fn(),
    upsertDocuments: vi.fn(),
    deleteDocuments: vi.fn(),
    waitForTask: vi.fn(),
  },
  loadMock: vi.fn(),
}));

vi.mock('@podverse/directory-filter-engine', () => ({
  getDirectoryFilterEngine: () => engine,
}));

vi.mock('./load.js', () => ({
  loadDirectoryFilterSync: loadMock,
}));

import { applyDirectoryFilterNotes, resetDirectoryFilterIndexForTests } from './apply.js';

const note: DirectoryFilterNote = {
  kind: 'clip',
  id: 'abc',
  op: 'sync',
  wait: false,
};

const channelDocument = {
  id: 'ch1',
  values: { text: 'Show', popularity: 1, mediumId: 2 },
};

describe('applyDirectoryFilterNotes', () => {
  beforeEach(() => {
    resetDirectoryFilterIndexForTests();
    loadMock.mockReset();
    engine.ensureIndex.mockReset();
    engine.updateSettings.mockReset();
    engine.upsertDocuments.mockReset();
    engine.deleteDocuments.mockReset();
    engine.waitForTask.mockReset();
    engine.ensureIndex.mockResolvedValue({ status: 'ready' });
    engine.updateSettings.mockResolvedValue({ status: 'ready' });
    engine.upsertDocuments.mockResolvedValue({ status: 'accepted', taskUid: 1 });
    engine.deleteDocuments.mockResolvedValue({ status: 'accepted', taskUid: 7 });
    engine.waitForTask.mockResolvedValue({ status: 'ready' });
  });

  it('sends channel settings once and does not wait on an accepted upsert', async () => {
    const documents = Array.from({ length: 101 }, (_, index) => ({
      id: `id-${index}`,
      values: { text: 'Show', popularity: 0, mediumId: 2 },
    }));
    loadMock.mockResolvedValue([
      {
        indexUid: 'directory-channels',
        upserts: documents,
        deletes: [],
        wait: false,
      },
    ]);

    await expect(applyDirectoryFilterNotes([note])).resolves.toBe('ok');
    await applyDirectoryFilterNotes([note]);

    expect(engine.updateSettings).toHaveBeenCalledTimes(1);
    expect(engine.updateSettings).toHaveBeenCalledWith('directory-channels', {
      searchableAttributes: ['text'],
      filterableAttributes: ['mediumId'],
      sortableAttributes: ['popularity'],
      rankingRules: [
        'words',
        'typo',
        'proximity',
        'attribute',
        'exactness',
        { attribute: 'popularity', direction: 'desc' },
        'sort',
      ],
    });
    expect(engine.upsertDocuments).toHaveBeenCalledTimes(4);
    expect(engine.upsertDocuments.mock.calls[0]?.[1]).toHaveLength(100);
    expect(engine.upsertDocuments.mock.calls[1]?.[1]).toHaveLength(1);
    expect(engine.waitForTask).not.toHaveBeenCalled();

    resetDirectoryFilterIndexForTests();
    await applyDirectoryFilterNotes([note]);
    expect(engine.updateSettings).toHaveBeenCalledTimes(2);
  });

  it('waits on a delete whose note asked to wait and skips the wait otherwise', async () => {
    loadMock.mockResolvedValue([
      {
        indexUid: 'directory-clips',
        upserts: [],
        deletes: ['wait-me'],
        wait: true,
      },
      {
        indexUid: 'directory-clips',
        upserts: [],
        deletes: ['skip-me'],
        wait: false,
      },
    ]);

    await expect(applyDirectoryFilterNotes([note])).resolves.toBe('ok');

    expect(engine.deleteDocuments).toHaveBeenCalledTimes(2);
    expect(engine.waitForTask).toHaveBeenCalledTimes(1);
    expect(engine.waitForTask).toHaveBeenCalledWith(7, 10000);
    expect(engine.upsertDocuments).not.toHaveBeenCalled();
  });

  it('surfaces unavailable and timeout as retry and rejected as drop', async () => {
    loadMock.mockResolvedValue([
      {
        indexUid: 'directory-channels',
        upserts: [channelDocument],
        deletes: [],
        wait: false,
      },
    ]);

    engine.upsertDocuments.mockResolvedValueOnce({ status: 'unavailable' });
    await expect(applyDirectoryFilterNotes([note])).resolves.toBe('retry');

    resetDirectoryFilterIndexForTests();
    engine.upsertDocuments.mockResolvedValueOnce({ status: 'timeout' });
    await expect(applyDirectoryFilterNotes([note])).resolves.toBe('retry');

    resetDirectoryFilterIndexForTests();
    engine.upsertDocuments.mockResolvedValueOnce({ status: 'rejected' });
    await expect(applyDirectoryFilterNotes([note])).resolves.toBe('drop');
    expect(engine.waitForTask).not.toHaveBeenCalled();
  });

  it('keeps the last operation for an id and sends indexes in a stable order', async () => {
    const order: string[] = [];
    engine.upsertDocuments.mockImplementation(async (indexUid: string) => {
      order.push(indexUid);
      return { status: 'accepted', taskUid: 1 };
    });
    engine.deleteDocuments.mockImplementation(async (indexUid: string) => {
      order.push(`${indexUid}:delete`);
      return { status: 'accepted', taskUid: 3 };
    });
    loadMock.mockResolvedValue([
      {
        indexUid: 'directory-people',
        upserts: [{ id: 'pe1', values: { text: 'Ada', popularity: 1 } }],
        deletes: [],
        wait: false,
      },
      {
        indexUid: 'directory-channels',
        upserts: [channelDocument],
        deletes: [],
        wait: false,
      },
      {
        indexUid: 'directory-channels',
        upserts: [],
        deletes: ['ch1'],
        wait: false,
      },
    ]);

    await applyDirectoryFilterNotes([note]);

    expect(order).toEqual(['directory-channels:delete', 'directory-people']);
    expect(engine.upsertDocuments).toHaveBeenCalledTimes(1);
  });
});
