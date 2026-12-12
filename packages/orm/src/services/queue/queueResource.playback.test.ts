import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getAddByRSSHashId } from '@podverse/helpers';

const {
  applyLinkedPlaybackWriteTransactionalMock,
  getByIdTextMock,
  getRepositoryReadMock,
  getRepositoryReadWriteMock,
  getReplayResourceEventMock,
  managerFindOneMock,
  managerQueryMock,
  repositoryReadCreateQueryBuilderMock,
  repositoryReadFindMock,
  repositoryReadFindOneMock,
  repositoryReadWriteRemoveMock,
  transactionMock,
} = vi.hoisted(() => ({
  applyLinkedPlaybackWriteTransactionalMock: vi.fn(),
  getByIdTextMock: vi.fn(),
  getRepositoryReadMock: vi.fn(),
  getRepositoryReadWriteMock: vi.fn(),
  getReplayResourceEventMock: vi.fn(),
  managerFindOneMock: vi.fn(),
  managerQueryMock: vi.fn(),
  repositoryReadCreateQueryBuilderMock: vi.fn(),
  repositoryReadFindMock: vi.fn(),
  repositoryReadFindOneMock: vi.fn(),
  repositoryReadWriteRemoveMock: vi.fn(),
  transactionMock: vi.fn(),
}));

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
    getByIdText = getByIdTextMock;
  },
}));

vi.mock('../clip.js', () => ({
  ClipService: class ClipServiceMock {
    getByIdText = vi.fn();
  },
}));

vi.mock('../item/item.js', () => ({
  ItemService: class ItemServiceMock {
    getByIdText = vi.fn();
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

import { QueueResourceService } from './queueResource.js';

describe('QueueResourceService playback policy', () => {
  beforeEach(() => {
    applyLinkedPlaybackWriteTransactionalMock.mockReset();
    getByIdTextMock.mockReset();
    getRepositoryReadMock.mockReset();
    getRepositoryReadWriteMock.mockReset();
    getReplayResourceEventMock.mockReset();
    managerFindOneMock.mockReset();
    managerQueryMock.mockReset();
    repositoryReadCreateQueryBuilderMock.mockReset();
    repositoryReadFindMock.mockReset();
    repositoryReadFindOneMock.mockReset();
    repositoryReadWriteRemoveMock.mockReset();
    transactionMock.mockReset();

    const repositoryRead = {
      createQueryBuilder: repositoryReadCreateQueryBuilderMock,
      find: repositoryReadFindMock,
      findOne: repositoryReadFindOneMock,
    };

    const manager = {
      create: vi.fn((_entity: unknown, partial: unknown) => partial),
      createQueryBuilder: vi.fn(),
      find: vi.fn().mockResolvedValue([]),
      findOne: managerFindOneMock,
      getRepository: vi.fn(),
      query: managerQueryMock,
      save: vi.fn(async (entity: unknown) => entity),
      transaction: transactionMock,
    };

    const repositoryReadWrite = { manager, remove: repositoryReadWriteRemoveMock };

    getRepositoryReadMock.mockReturnValue(repositoryRead);
    getRepositoryReadWriteMock.mockReturnValue(repositoryReadWrite);
    transactionMock.mockImplementation(async (handler: (managerArg: typeof manager) => unknown) =>
      handler(manager)
    );
  });

  it('merges playback state with forward-only position and sticky completion', () => {
    const service = new QueueResourceService();
    const buildPlaybackWriteParams = Reflect.get(service, 'buildPlaybackWriteParams');

    if (typeof buildPlaybackWriteParams !== 'function') {
      throw new Error('Expected buildPlaybackWriteParams to be a function');
    }

    const existing = {
      completed: true,
      last_played_at: new Date('2026-09-13T11:00:00.000Z'),
      list_position: '-0.5',
      playback_position: '180',
    };
    const params = {
      completed: false,
      last_played_at: '2026-09-13T11:05:00.000Z',
      playback_event_kind: 'play',
      playback_position: '42',
    };

    const result = buildPlaybackWriteParams.call(
      service,
      existing,
      params,
      'history',
      '2026-09-13T11:06:00.000Z'
    );

    expect(result.isStale).toBe(false);
    expect(result.zone).toBe('now_playing');
    expect(result.persist.playback_position).toBe('180');
    expect(result.persist.completed).toBe(true);
  });

  it('marks writes with older timestamps as stale no-ops', () => {
    const service = new QueueResourceService();
    const buildPlaybackWriteParams = Reflect.get(service, 'buildPlaybackWriteParams');

    if (typeof buildPlaybackWriteParams !== 'function') {
      throw new Error('Expected buildPlaybackWriteParams to be a function');
    }

    const existing = {
      completed: false,
      last_played_at: new Date('2026-09-13T12:00:00.000Z'),
      list_position: '-0.5',
      playback_position: '12',
    };

    const result = buildPlaybackWriteParams.call(
      service,
      existing,
      { last_played_at: '2026-09-13T11:59:59.000Z', playback_event_kind: 'pause' },
      'history',
      '2026-09-13T12:00:05.000Z'
    );

    expect(result.isStale).toBe(true);
  });

  it('orders history reads by last_played_at desc with list_position tiebreaker', async () => {
    getByIdTextMock.mockResolvedValue({ id: 22 });

    const countQb = {
      andWhere: vi.fn().mockReturnThis(),
      getCount: vi.fn().mockResolvedValue(2),
      where: vi.fn().mockReturnThis(),
    };
    const idQb = {
      addOrderBy: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      getMany: vi.fn().mockResolvedValue([{ id: 101 }, { id: 102 }]),
      orderBy: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      take: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
    };

    repositoryReadCreateQueryBuilderMock.mockReturnValueOnce(countQb).mockReturnValueOnce(idQb);
    repositoryReadFindMock.mockResolvedValue([{ id: 101 }, { id: 102 }]);

    const service = new QueueResourceService();
    await service.getHistoryResourcesByQueueIdText('q-history', { skip: 0, take: 2 });

    expect(idQb.orderBy).toHaveBeenCalledWith('qr.last_played_at', 'DESC', 'NULLS LAST');
    expect(idQb.addOrderBy).toHaveBeenCalledWith('qr.list_position', 'DESC');
  });

  it('replays events in clamped timestamp order regardless of input order', async () => {
    const service = new QueueResourceService();
    managerFindOneMock.mockResolvedValue({ id: 44 });
    managerQueryMock.mockResolvedValue(undefined);

    Reflect.set(service, 'getReplayResourceEvent', getReplayResourceEventMock);
    Reflect.set(
      service,
      'applyLinkedPlaybackWriteTransactional',
      applyLinkedPlaybackWriteTransactionalMock
    );

    getReplayResourceEventMock.mockImplementation((event) => ({
      event,
      idText: `id-${event.playback_event_kind}`,
      resourceKey: 'item',
      resourceService: {
        getByIdText: vi.fn().mockResolvedValue({ id: event.playback_event_kind }),
      },
    }));

    const appliedLastPlayedAts: string[] = [];
    applyLinkedPlaybackWriteTransactionalMock.mockImplementation(
      async (_manager, _queueIdText, _queue, _resourceKey, _resourceId, params) => {
        appliedLastPlayedAts.push(String(params.last_played_at));
        return { id: appliedLastPlayedAts.length };
      }
    );

    await service.replayPlaybackEvents('queue-44', [
      {
        item_id_text: 'a',
        last_played_at: '2026-09-13T10:03:00.000Z',
        playback_event_kind: 'seek',
      },
      {
        item_id_text: 'b',
        last_played_at: '2026-09-13T10:01:00.000Z',
        playback_event_kind: 'play',
      },
      {
        item_id_text: 'c',
        last_played_at: '2026-09-13T10:02:00.000Z',
        playback_event_kind: 'pause',
      },
    ]);

    expect(appliedLastPlayedAts).toEqual([
      '2026-09-13T10:01:00.000Z',
      '2026-09-13T10:02:00.000Z',
      '2026-09-13T10:03:00.000Z',
    ]);
  });

  it('skips a missing linked resource and applies the rest of the replay batch', async () => {
    const service = new QueueResourceService();
    managerFindOneMock.mockResolvedValue({ id: 44 });
    managerQueryMock.mockResolvedValue(undefined);

    Reflect.set(service, 'getReplayResourceEvent', getReplayResourceEventMock);
    Reflect.set(
      service,
      'applyLinkedPlaybackWriteTransactional',
      applyLinkedPlaybackWriteTransactionalMock
    );

    getReplayResourceEventMock.mockImplementation((event) => ({
      event,
      idText: event.item_id_text,
      resourceKey: 'item',
      resourceService: {
        getByIdText: vi.fn().mockResolvedValue(event.item_id_text === 'missing' ? null : { id: 7 }),
      },
    }));

    applyLinkedPlaybackWriteTransactionalMock.mockImplementation(
      async (_manager, _queueIdText, _queue, _resourceKey, resourceId) => ({
        id: Number(resourceId),
      })
    );

    const applied = await service.replayPlaybackEvents('queue-44', [
      {
        item_id_text: 'missing',
        last_played_at: '2026-09-13T10:01:00.000Z',
        playback_event_kind: 'play',
      },
      {
        item_id_text: 'kept',
        last_played_at: '2026-09-13T10:02:00.000Z',
        playback_event_kind: 'pause',
      },
    ]);

    expect(applyLinkedPlaybackWriteTransactionalMock).toHaveBeenCalledTimes(1);
    expect(applied).toEqual([{ id: 7 }]);
  });

  it('replayed batch matches one-at-a-time chronological writes', async () => {
    const service = new QueueResourceService();
    const buildPlaybackWriteParams = Reflect.get(service, 'buildPlaybackWriteParams');
    if (typeof buildPlaybackWriteParams !== 'function') {
      throw new Error('Expected buildPlaybackWriteParams to be a function');
    }

    managerFindOneMock.mockResolvedValue({ id: 44 });
    managerQueryMock.mockResolvedValue(undefined);
    Reflect.set(service, 'getReplayResourceEvent', getReplayResourceEventMock);
    Reflect.set(
      service,
      'applyLinkedPlaybackWriteTransactional',
      applyLinkedPlaybackWriteTransactionalMock
    );

    const events = [
      {
        item_id_text: 'a',
        last_played_at: '2026-09-13T10:03:00.000Z',
        playback_event_kind: 'pause',
        playback_position: '42',
      },
      {
        item_id_text: 'a',
        last_played_at: '2026-09-13T10:01:00.000Z',
        playback_event_kind: 'play',
        playback_position: '12',
      },
      {
        item_id_text: 'a',
        last_played_at: '2026-09-13T10:02:00.000Z',
        playback_event_kind: 'seek',
        playback_position: '24',
      },
    ] as const;

    getReplayResourceEventMock.mockImplementation((event) => ({
      event,
      idText: 'item-a',
      resourceKey: 'item',
      resourceService: { getByIdText: vi.fn().mockResolvedValue({ id: 900 }) },
    }));

    const chronologicalEvents = [...events].sort((a, b) =>
      a.last_played_at.localeCompare(b.last_played_at)
    );
    type PlaybackWriteParamsResult = {
      isStale: boolean;
      persist: {
        completed?: boolean;
        last_played_at?: Date | null;
        playback_position?: string;
      };
      zone: 'history' | 'now_playing' | 'upcoming' | 'removed';
    };

    let expectedState: {
      completed: boolean;
      last_played_at: Date | null;
      list_position: string;
      playback_position: string;
    } | null = null;
    for (const event of chronologicalEvents) {
      const write: PlaybackWriteParamsResult = buildPlaybackWriteParams.call(
        service,
        expectedState,
        event,
        'history',
        event.last_played_at
      );
      expectedState = {
        completed: write.persist.completed === true,
        last_played_at:
          write.persist.last_played_at instanceof Date ? write.persist.last_played_at : null,
        list_position: write.zone === 'history' ? '-1' : '0',
        playback_position: String(write.persist.playback_position ?? '0'),
      };
    }

    let replayState: {
      completed: boolean;
      last_played_at: Date | null;
      list_position: string;
      playback_position: string;
    } | null = null;
    applyLinkedPlaybackWriteTransactionalMock.mockImplementation(
      async (_manager, _queueIdText, _queue, _resourceKey, _resourceId, params) => {
        const write: PlaybackWriteParamsResult = buildPlaybackWriteParams.call(
          service,
          replayState,
          params,
          'history',
          String(params.last_played_at)
        );
        replayState = {
          completed: write.persist.completed === true,
          last_played_at:
            write.persist.last_played_at instanceof Date ? write.persist.last_played_at : null,
          list_position: write.zone === 'history' ? '-1' : '0',
          playback_position: String(write.persist.playback_position ?? '0'),
        };
        return { id: 1 };
      }
    );

    await service.replayPlaybackEvents('queue-44', [...events]);

    expect(replayState).toEqual(expectedState);
  });

  it('does not remove a row when tombstone is older than row last_played_at', async () => {
    getByIdTextMock.mockResolvedValue({ id: 9 });
    repositoryReadFindOneMock
      .mockResolvedValueOnce({
        id: 200,
        last_played_at: new Date('2026-09-13T11:00:00.000Z'),
      })
      .mockResolvedValueOnce({
        id: 200,
      });

    const service = new QueueResourceService();
    await service.removeResourceFromQueue(
      'queue-9',
      'item-9',
      {
        getByIdText: vi.fn().mockResolvedValue({ id: 99 }),
      },
      'item',
      { last_played_at: '2026-09-13T10:00:00.000Z' }
    );

    expect(repositoryReadWriteRemoveMock).not.toHaveBeenCalled();
  });

  it('stores last_played_at when an Add by RSS row becomes now-playing', async () => {
    const lastPlayedAt = '2026-09-13T11:05:00.000Z';
    const resourceData = {
      enclosure_url: 'https://example.com/ep.mp3',
      feed_url: 'https://example.com/feed.xml',
      guid: 'episode-guid-1',
      title: 'Add by RSS Episode',
    };
    const queue = { id: 7, id_text: 'queue-abr' };

    managerFindOneMock.mockImplementation(
      async (
        _entity: unknown,
        options: { relations?: unknown; where?: Record<string, unknown> }
      ) => {
        const where = options.where;
        if (where !== undefined && 'id_text' in where) {
          return queue;
        }
        if (where !== undefined && 'list_position' in where) {
          return null;
        }
        return { id: queue.id };
      }
    );

    const service = new QueueResourceService();
    const repositoryReadWrite = getRepositoryReadWriteMock();
    const result = await service.addItemAddByRSSToNowPlaying('queue-abr', resourceData, {
      last_played_at: lastPlayedAt,
      playback_event_kind: 'play',
      playback_position: '12',
    });

    expect(result).toEqual(
      expect.objectContaining({
        last_played_at: new Date(lastPlayedAt),
        last_played_received_at: expect.any(Date),
        list_position: '0',
        playback_position: '12',
      })
    );
    expect(repositoryReadWrite.manager.save).toHaveBeenCalledWith(
      expect.objectContaining({
        add_by_rss_resource_data: resourceData,
        last_played_at: new Date(lastPlayedAt),
        list_position: '0',
      })
    );
  });

  it('updates last_played_at when an existing Add by RSS history row is played again', async () => {
    const resourceData = {
      enclosure_url: 'https://example.com/ep.mp3',
      feed_url: 'https://example.com/feed.xml',
      guid: 'episode-guid-replay',
      title: 'Played again',
    };
    const queue = { id: 7, id_text: 'queue-abr' };
    const previousPlayedAt = new Date('2026-09-13T10:00:00.000Z');
    const nextPlayedAt = '2026-09-13T11:05:00.000Z';
    const existing = {
      add_by_rss_hash_id: getAddByRSSHashId(resourceData),
      add_by_rss_resource_data: resourceData,
      completed: false,
      id: 55,
      last_played_at: previousPlayedAt,
      list_position: '-0.4',
      playback_position: '8',
    };

    managerFindOneMock.mockImplementation(
      async (
        _entity: unknown,
        options: { relations?: unknown; where?: Record<string, unknown> }
      ) => {
        const where = options.where;
        if (where !== undefined && 'id_text' in where) {
          return queue;
        }
        if (where !== undefined && 'list_position' in where) {
          return null;
        }
        return { id: queue.id };
      }
    );
    const repositoryReadWrite = getRepositoryReadWriteMock();
    repositoryReadWrite.manager.find.mockResolvedValue([existing]);

    const service = new QueueResourceService();
    const result = await service.addItemAddByRSSToNowPlaying('queue-abr', resourceData, {
      last_played_at: nextPlayedAt,
      playback_event_kind: 'play',
      playback_position: '12',
    });

    expect(result.last_played_at).toEqual(new Date(nextPlayedAt));
    expect(result.list_position).toBe('0');
    expect(repositoryReadWrite.manager.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 55,
        last_played_at: new Date(nextPlayedAt),
        list_position: '0',
      })
    );
  });

  it('leaves an existing Add by RSS row in place when the play timestamp is older', async () => {
    const resourceData = {
      enclosure_url: 'https://example.com/ep.mp3',
      feed_url: 'https://example.com/feed.xml',
      guid: 'episode-guid-stale',
      title: 'Already later',
    };
    const queue = { id: 7, id_text: 'queue-abr' };
    const previousPlayedAt = new Date('2026-09-13T12:00:00.000Z');
    const existing = {
      add_by_rss_hash_id: getAddByRSSHashId(resourceData),
      add_by_rss_resource_data: resourceData,
      completed: false,
      id: 56,
      last_played_at: previousPlayedAt,
      list_position: '-0.4',
      playback_position: '8',
    };

    managerFindOneMock.mockImplementation(
      async (
        _entity: unknown,
        options: { relations?: unknown; where?: Record<string, unknown> }
      ) => {
        const where = options.where;
        if (where !== undefined && 'id_text' in where) {
          return queue;
        }
        if (where !== undefined && 'list_position' in where) {
          return null;
        }
        return { id: queue.id };
      }
    );
    const repositoryReadWrite = getRepositoryReadWriteMock();
    repositoryReadWrite.manager.find.mockResolvedValue([existing]);

    const service = new QueueResourceService();
    const result = await service.addItemAddByRSSToNowPlaying('queue-abr', resourceData, {
      last_played_at: '2026-09-13T11:00:00.000Z',
      playback_event_kind: 'play',
      playback_position: '4',
    });

    expect(result.last_played_at).toEqual(previousPlayedAt);
    expect(result.list_position).toBe('-0.4');
    expect(repositoryReadWrite.manager.save).not.toHaveBeenCalled();
  });

  it('keeps a newer now-playing row when an older Add by RSS tick arrives', async () => {
    const holder = {
      id: 88,
      last_played_at: new Date('2026-09-13T11:05:00.000Z'),
      list_position: '0',
      playback_position: '12',
    };
    const queue = { id: 7, id_text: 'queue-abr' };
    const resourceData = {
      enclosure_url: 'https://example.com/ep.mp3',
      feed_url: 'https://example.com/feed.xml',
      guid: 'episode-guid-older',
      title: 'Older episode',
    };

    managerFindOneMock.mockImplementation(
      async (_entity: unknown, options: { where?: Record<string, unknown> }) => {
        const where = options.where;
        if (where !== undefined && 'id_text' in where) {
          return queue;
        }
        const listPosition = where?.list_position;
        const operatorType =
          listPosition !== null &&
          listPosition !== undefined &&
          typeof listPosition === 'object' &&
          '_type' in listPosition &&
          typeof listPosition._type === 'string'
            ? listPosition._type
            : undefined;
        if (operatorType === 'between') {
          return holder;
        }
        if (operatorType === 'lessThan') {
          return null;
        }
        return { id: queue.id };
      }
    );

    const service = new QueueResourceService();
    const result = await service.addItemAddByRSSToNowPlaying('queue-abr', resourceData, {
      last_played_at: '2026-09-13T11:00:00.000Z',
      playback_event_kind: 'progress_tick',
      playback_position: '400',
    });

    expect(result.list_position.startsWith('-')).toBe(true);
    expect(holder.list_position).toBe('0');
    expect(result.playback_position).toBe('400');
  });

  describe('promoteFirstUpcomingToNowPlaying', () => {
    it('returns the existing now-playing row without changing last_played_at', async () => {
      const lastPlayedAt = new Date('2026-09-13T10:00:00.000Z');
      const nowPlaying = {
        id: 101,
        last_played_at: lastPlayedAt,
        list_position: '0',
        playback_position: '42',
      };
      managerFindOneMock
        .mockResolvedValueOnce({ id: 22, id_text: 'queue-promote' })
        .mockResolvedValueOnce(nowPlaying);
      repositoryReadFindMock.mockResolvedValue([nowPlaying]);

      const service = new QueueResourceService();
      const repositoryReadWrite = getRepositoryReadWriteMock();
      const result = await service.promoteFirstUpcomingToNowPlaying('queue-promote');

      expect(result).toEqual(nowPlaying);
      expect(repositoryReadWrite.manager.save).not.toHaveBeenCalled();
      expect(result?.last_played_at).toEqual(lastPlayedAt);
    });

    it('moves the first upcoming row to list_position 0 and leaves last_played_at alone', async () => {
      const lastPlayedAt = new Date('2026-09-12T08:00:00.000Z');
      const upcoming = {
        id: 202,
        last_played_at: lastPlayedAt,
        list_position: '1',
        playback_position: '0',
      };
      managerFindOneMock
        .mockResolvedValueOnce({ id: 22, id_text: 'queue-promote' })
        .mockResolvedValueOnce(null);

      const upcomingQb = {
        andWhere: vi.fn().mockReturnThis(),
        getOne: vi.fn().mockResolvedValue(upcoming),
        orderBy: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
      };
      const repositoryReadWrite = getRepositoryReadWriteMock();
      repositoryReadWrite.manager.getRepository.mockReturnValue({
        createQueryBuilder: vi.fn().mockReturnValue(upcomingQb),
      });
      repositoryReadWrite.manager.save.mockImplementation(
        async (entity: typeof upcoming) => entity
      );
      repositoryReadFindMock.mockResolvedValue([
        { ...upcoming, list_position: '0', last_played_at: lastPlayedAt },
      ]);

      const service = new QueueResourceService();
      const result = await service.promoteFirstUpcomingToNowPlaying('queue-promote');

      expect(repositoryReadWrite.manager.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 202,
          last_played_at: lastPlayedAt,
          list_position: '0',
        })
      );
      expect(result?.list_position).toBe('0');
      expect(result?.last_played_at).toEqual(lastPlayedAt);
    });

    it('returns null when there is no now-playing and no upcoming', async () => {
      managerFindOneMock
        .mockResolvedValueOnce({ id: 22, id_text: 'queue-promote' })
        .mockResolvedValueOnce(null);

      const upcomingQb = {
        andWhere: vi.fn().mockReturnThis(),
        getOne: vi.fn().mockResolvedValue(null),
        orderBy: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
      };
      const repositoryReadWrite = getRepositoryReadWriteMock();
      repositoryReadWrite.manager.getRepository.mockReturnValue({
        createQueryBuilder: vi.fn().mockReturnValue(upcomingQb),
      });

      const service = new QueueResourceService();
      const result = await service.promoteFirstUpcomingToNowPlaying('queue-promote');

      expect(result).toBeNull();
      expect(repositoryReadWrite.manager.save).not.toHaveBeenCalled();
    });
  });
});
