import { FindOperator } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getAddByRSSHashId } from '@podverse/helpers';

const { getRepositoryReadMock, getRepositoryReadWriteMock, itemGetByIdTextMock } = vi.hoisted(
  () => ({
    getRepositoryReadMock: vi.fn(),
    getRepositoryReadWriteMock: vi.fn(),
    itemGetByIdTextMock: vi.fn(),
  })
);

vi.mock('@orm/context.js', () => ({
  getDataSourceRead: () => ({
    getRepository: getRepositoryReadMock,
  }),
  getDataSourceReadWrite: () => ({
    getRepository: getRepositoryReadWriteMock,
  }),
  getLoggerService: () => ({
    debug: vi.fn(),
  }),
}));

vi.mock('@orm/services/queue/queue.js', () => ({
  QueueService: class QueueServiceMock {
    getByIdText = vi.fn();
  },
}));

vi.mock('../clip.js', () => ({
  ClipService: class ClipServiceMock {
    getByIdText = vi.fn();
  },
}));

vi.mock('../item/item.js', () => ({
  ItemService: class ItemServiceMock {
    getByIdText = itemGetByIdTextMock;
  },
}));

vi.mock('../item/itemSoundbite.js', () => ({
  ItemSoundbiteService: class ItemSoundbiteServiceMock {
    getByIdText = vi.fn();
  },
}));

vi.mock('./queueResourceActiveItemFilter.js', () => ({
  applyResolvesToActiveItemOrAddByRss: vi.fn(),
}));

import {
  QueuePlaybackCreateRequiresMembershipError,
  QueueResourceService,
} from './queueResource.js';

type StoredRow = {
  add_by_rss_hash_id?: string;
  add_by_rss_resource_data?: object;
  id?: number;
  item_id?: string;
  last_played_at: Date | null;
  list_position: string;
  playback_position: string;
};

const QUEUE = { id: 7, id_text: 'queue-create' };
const STORED_ITEM_ID = '100';
const NEW_ITEM_ID = '200';
const PLAY_PARAMS = {
  last_played_at: '2026-09-13T10:05:00.000Z',
  playback_event_kind: 'play',
  playback_position: '12',
};
const RESOURCE_DATA = {
  enclosure_url: 'https://example.com/ep.mp3',
  feed_url: 'https://example.com/feed.xml',
  guid: 'episode-guid-create',
  title: 'Add by RSS Episode',
};

/**
 * Rows live in `committed`. A transaction works on a copy and keeps it only when the callback
 * resolves, so a throw part way through a batch leaves `committed` as it was.
 */
function createFakeManager(storedRows: StoredRow[]) {
  let committed = storedRows.map((row) => ({ ...row }));
  let working = committed;

  const manager = {
    create: vi.fn((_entity: unknown, partial: object) => ({ ...partial })),
    delete: vi.fn(async () => ({ affected: 1 })),
    find: vi.fn(async (_entity: unknown, options: { where: Record<string, unknown> }) => {
      const operator = options.where.add_by_rss_hash_id;
      const hashIds: unknown[] =
        operator instanceof FindOperator && Array.isArray(operator.value) ? operator.value : [];
      return working.filter(
        (row) => row.add_by_rss_hash_id !== undefined && hashIds.includes(row.add_by_rss_hash_id)
      );
    }),
    findOne: vi.fn(async (_entity: unknown, options: { where: Record<string, unknown> }) => {
      const { where } = options;
      if ('id_text' in where) {
        return QUEUE;
      }
      if ('item_id' in where) {
        return working.find((row) => row.item_id === where.item_id) ?? null;
      }
      return null;
    }),
    query: vi.fn(async () => undefined),
    save: vi.fn(async (row: StoredRow) => {
      if (!working.includes(row)) {
        working.push(row);
      }
      return row;
    }),
    transaction: vi.fn(async (handler: (transactionManager: object) => Promise<unknown>) => {
      working = committed.map((row) => ({ ...row }));
      try {
        const result = await handler(manager);
        committed = working;
        return result;
      } finally {
        working = committed;
      }
    }),
  };

  return { committedRows: () => committed, manager };
}

function createService(manager: object): QueueResourceService {
  getRepositoryReadWriteMock.mockReturnValue({ manager });
  return new QueueResourceService();
}

function privateWriteHelper(
  service: QueueResourceService,
  name: 'applyLinkedPlaybackWriteTransactional' | 'applyAddByRssPlaybackWriteTransactional'
): (...args: unknown[]) => Promise<unknown> {
  const method: unknown = Reflect.get(service, name);
  if (typeof method !== 'function') {
    throw new Error(`Expected ${name} to be a function`);
  }
  return (...args: unknown[]) => Promise.resolve(method.apply(service, args));
}

function storedItemRow(listPosition: string): StoredRow {
  return {
    id: 55,
    item_id: STORED_ITEM_ID,
    last_played_at: new Date('2026-09-13T09:00:00.000Z'),
    list_position: listPosition,
    playback_position: '4',
  };
}

function storedAddByRssRow(listPosition: string): StoredRow {
  return {
    add_by_rss_hash_id: getAddByRSSHashId(RESOURCE_DATA),
    add_by_rss_resource_data: RESOURCE_DATA,
    id: 56,
    last_played_at: new Date('2026-09-13T09:00:00.000Z'),
    list_position: listPosition,
    playback_position: '4',
  };
}

describe('QueueResourceService playback create guard', () => {
  beforeEach(() => {
    getRepositoryReadMock.mockReset();
    getRepositoryReadWriteMock.mockReset();
    itemGetByIdTextMock.mockReset();
    itemGetByIdTextMock.mockImplementation(async (idText: string) => ({
      id: idText === 'stored-item' ? Number(STORED_ITEM_ID) : Number(NEW_ITEM_ID),
    }));
  });

  describe('linked resource', () => {
    const writeLinked = (manager: object, resourceId: string, allowCreate: boolean) =>
      privateWriteHelper(createService(manager), 'applyLinkedPlaybackWriteTransactional')(
        manager,
        QUEUE.id_text,
        QUEUE,
        'item',
        resourceId,
        PLAY_PARAMS,
        'now_playing',
        allowCreate
      );

    it('refuses to insert a missing row without allowCreate and writes nothing', async () => {
      const { manager } = createFakeManager([]);

      await expect(writeLinked(manager, NEW_ITEM_ID, false)).rejects.toBeInstanceOf(
        QueuePlaybackCreateRequiresMembershipError
      );
      expect(manager.create).not.toHaveBeenCalled();
      expect(manager.save).not.toHaveBeenCalled();
      expect(manager.delete).not.toHaveBeenCalled();
    });

    it('updates a stored history row without allowCreate', async () => {
      const { manager } = createFakeManager([storedItemRow('-0.5')]);

      await writeLinked(manager, STORED_ITEM_ID, false);

      expect(manager.create).not.toHaveBeenCalled();
      expect(manager.save).toHaveBeenCalledWith(
        expect.objectContaining({ id: 55, list_position: '0', playback_position: '12' })
      );
    });

    it('inserts a missing row with allowCreate', async () => {
      const { manager } = createFakeManager([]);

      await writeLinked(manager, NEW_ITEM_ID, true);

      expect(manager.create).toHaveBeenCalledTimes(1);
      expect(manager.save).toHaveBeenCalledWith(
        expect.objectContaining({ item_id: NEW_ITEM_ID, list_position: '0' })
      );
    });
  });

  describe('Add by RSS resource', () => {
    const writeAddByRss = (manager: object, allowCreate: boolean) =>
      privateWriteHelper(createService(manager), 'applyAddByRssPlaybackWriteTransactional')(
        manager,
        QUEUE.id_text,
        QUEUE,
        getAddByRSSHashId(RESOURCE_DATA),
        RESOURCE_DATA,
        PLAY_PARAMS,
        'now_playing',
        allowCreate
      );

    it('refuses to insert a missing row without allowCreate and writes nothing', async () => {
      const { manager } = createFakeManager([]);

      await expect(writeAddByRss(manager, false)).rejects.toBeInstanceOf(
        QueuePlaybackCreateRequiresMembershipError
      );
      expect(manager.create).not.toHaveBeenCalled();
      expect(manager.save).not.toHaveBeenCalled();
      expect(manager.delete).not.toHaveBeenCalled();
    });

    it('updates a stored history row without allowCreate', async () => {
      const { manager } = createFakeManager([storedAddByRssRow('-0.4')]);

      await writeAddByRss(manager, false);

      expect(manager.create).not.toHaveBeenCalled();
      expect(manager.save).toHaveBeenCalledWith(
        expect.objectContaining({ id: 56, list_position: '0', playback_position: '12' })
      );
    });

    it('inserts a missing row with allowCreate', async () => {
      const { manager } = createFakeManager([]);

      await writeAddByRss(manager, true);

      expect(manager.create).toHaveBeenCalledTimes(1);
      expect(manager.save).toHaveBeenCalledWith(
        expect.objectContaining({
          add_by_rss_hash_id: getAddByRSSHashId(RESOURCE_DATA),
          list_position: '0',
        })
      );
    });
  });

  describe('replayPlaybackEvents', () => {
    it('rolls back the whole batch when a later event would insert without allowCreate', async () => {
      const stored = storedItemRow('-1');
      const { committedRows, manager } = createFakeManager([stored]);
      const service = createService(manager);

      await expect(
        service.replayPlaybackEvents(
          QUEUE.id_text,
          [
            {
              item_id_text: 'stored-item',
              last_played_at: '2026-09-13T10:01:00.000Z',
              playback_event_kind: 'play',
            },
            {
              item_id_text: 'new-item',
              last_played_at: '2026-09-13T10:02:00.000Z',
              playback_event_kind: 'play',
            },
          ],
          false
        )
      ).rejects.toBeInstanceOf(QueuePlaybackCreateRequiresMembershipError);

      expect(manager.save).toHaveBeenCalledTimes(1);
      expect(manager.create).not.toHaveBeenCalled();
      expect(committedRows()).toEqual([stored]);
    });

    it('treats queue_remove for a missing row as a no-op without allowCreate', async () => {
      const { manager } = createFakeManager([]);
      const service = createService(manager);

      const touched = await service.replayPlaybackEvents(
        QUEUE.id_text,
        [
          {
            item_id_text: 'new-item',
            last_played_at: '2026-09-13T10:01:00.000Z',
            playback_event_kind: 'queue_remove',
          },
        ],
        false
      );

      expect(touched).toEqual([]);
      expect(manager.create).not.toHaveBeenCalled();
      expect(manager.save).not.toHaveBeenCalled();
    });
  });
});
