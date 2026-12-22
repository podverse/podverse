import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  find: vi.fn(async (): Promise<unknown[]> => []),
  findOne: vi.fn(async (): Promise<unknown> => null),
  save: vi.fn(async (entity: unknown) => entity),
}));

vi.mock('@orm/context.js', () => {
  const repository = {
    find: mocks.find,
    findOne: mocks.findOne,
    save: mocks.save,
  };
  return {
    getDataSourceRead: () => ({ getRepository: () => repository }),
    getDataSourceReadWrite: () => ({ getRepository: () => repository }),
    getLoggerService: () => ({ debug: () => undefined }),
  };
});

import type { ItemValueTimeSplit } from '@orm/entities/item/itemValueTimeSplit.js';
import { ItemValueTimeSplitRemoteItem } from '@orm/entities/item/itemValueTimeSplitRemoteItem.js';

import type { RemoteItemDto } from '@podverse/helpers';

import { ItemValueTimeSplitRemoteItemService } from './itemValueTimeSplitRemoteItem.js';

const FEED_GUID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const STORED_GUID = 'g'.repeat(255);
const FULL_GUID = `${STORED_GUID}/rest-of-permalink`;

const split: ItemValueTimeSplit = Object.assign(Object.create(null), {
  duration: '0',
  id: 7,
  remote_percentage: '100',
  remote_start_time: '0',
  start_time: '0',
});

const dto: RemoteItemDto = {
  feed_guid: FEED_GUID,
  feed_url: 'https://example.com/feed.xml',
  item_guid: FULL_GUID,
  title: 'Track',
  medium_id: null,
};

function storedRow(): ItemValueTimeSplitRemoteItem {
  return Object.assign(new ItemValueTimeSplitRemoteItem(), {
    id: 11,
    feed_guid: FEED_GUID,
    feed_url: 'https://example.com/feed.xml',
    item_guid: STORED_GUID,
    title: 'Track',
  });
}

describe('ItemValueTimeSplitRemoteItemService.update', () => {
  beforeEach(() => {
    mocks.find.mockReset();
    mocks.findOne.mockReset();
    mocks.save.mockClear();
    mocks.find.mockResolvedValue([]);
    mocks.findOne.mockResolvedValue(null);
    mocks.save.mockImplementation(async (entity: unknown) => entity);
  });

  it('replaces a stored guid prefix with the full guid on the same row', async () => {
    const existing = storedRow();
    mocks.find.mockResolvedValue([existing]);
    const service = new ItemValueTimeSplitRemoteItemService();

    const saved = await service.update(split, dto);

    expect(saved.id).toBe(11);
    expect(saved.item_guid).toBe(FULL_GUID);
    expect(mocks.save).toHaveBeenCalledWith(existing);
    expect(mocks.findOne).not.toHaveBeenCalled();
  });

  it('inserts a row when the split has no remote item yet', async () => {
    const service = new ItemValueTimeSplitRemoteItemService();

    const saved = await service.update(split, dto);

    expect(saved.item_guid).toBe(FULL_GUID);
    expect(saved.item_value_time_split).toBe(split);
    expect(mocks.save).toHaveBeenCalledOnce();
  });
});
