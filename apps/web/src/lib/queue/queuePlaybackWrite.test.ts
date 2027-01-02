import { describe, expect, it } from 'vitest';

import type { QueueResourcesAbridgedIndex } from '@podverse/helpers';

import {
  emptyQueueResourceStoredKeys,
  queuePlaybackWrite,
  queueResourceAlreadyStored,
  queueResourceStoredKeysFromIndex,
  rememberQueueResourceStoredKey,
} from './queuePlaybackWrite';

const emptyIndex = (): QueueResourcesAbridgedIndex => ({
  add_by_rss_resource_datas: {},
  clips: {},
  item_soundbites: {},
  items: {},
});

describe('queuePlaybackWrite', () => {
  it('returns member_server when sync is allowed, whether or not the row is stored', () => {
    expect(queuePlaybackWrite({ queueSyncAllowed: true, resourceAlreadyStored: true })).toBe(
      'member_server'
    );
    expect(queuePlaybackWrite({ queueSyncAllowed: true, resourceAlreadyStored: false })).toBe(
      'member_server'
    );
  });

  it('returns stored_row_server when sync is denied and the key is present, including a completed row', () => {
    const index = emptyIndex();
    index.items[10] = { d: '30', p: '1', z: true };
    const storedKeys = queueResourceStoredKeysFromIndex(index);

    expect(
      queuePlaybackWrite({
        queueSyncAllowed: false,
        resourceAlreadyStored: queueResourceAlreadyStored(storedKeys, { itemId: 10 }),
      })
    ).toBe('stored_row_server');
  });

  it('returns local_only when sync is denied and the key is absent', () => {
    expect(
      queuePlaybackWrite({
        queueSyncAllowed: false,
        resourceAlreadyStored: queueResourceAlreadyStored(emptyQueueResourceStoredKeys(), {
          itemId: 10,
        }),
      })
    ).toBe('local_only');
  });

  it('lets a clip id win over an item id when both are passed', () => {
    const index = emptyIndex();
    index.items[10] = { d: '30', p: '4' };
    const storedKeys = queueResourceStoredKeysFromIndex(index);

    expect(queueResourceAlreadyStored(storedKeys, { clipId: 4, itemId: 10 })).toBe(false);

    index.clips[4] = { d: '9', p: '0', z: false };
    const withClip = queueResourceStoredKeysFromIndex(index);
    expect(queueResourceAlreadyStored(withClip, { clipId: 4, itemId: 10 })).toBe(true);
    expect(queueResourceAlreadyStored(withClip, { itemId: 10 })).toBe(true);
  });

  it('reads an Add by RSS hash from add_by_rss_resource_datas', () => {
    const index = emptyIndex();
    index.add_by_rss_resource_datas['hash-1'] = { d: '20', p: '2' };
    const storedKeys = queueResourceStoredKeysFromIndex(index);

    expect(queueResourceAlreadyStored(storedKeys, { addByRssHash: 'hash-1' })).toBe(true);
    expect(queueResourceAlreadyStored(storedKeys, { addByRssHash: 'missing' })).toBe(false);
    expect(
      queuePlaybackWrite({
        queueSyncAllowed: false,
        resourceAlreadyStored: queueResourceAlreadyStored(storedKeys, { addByRssHash: 'hash-1' }),
      })
    ).toBe('stored_row_server');
  });

  it('remembers a server-accepted row without changing other buckets', () => {
    const initial = emptyQueueResourceStoredKeys();

    const withItem = rememberQueueResourceStoredKey(initial, { itemId: 10 });
    expect(queueResourceAlreadyStored(withItem, { itemId: 10 })).toBe(true);
    expect(queueResourceAlreadyStored(initial, { itemId: 10 })).toBe(false);

    const withClip = rememberQueueResourceStoredKey(withItem, { clipId: 4 });
    expect(queueResourceAlreadyStored(withClip, { itemId: 10 })).toBe(true);
    expect(queueResourceAlreadyStored(withClip, { clipId: 4 })).toBe(true);
    expect(rememberQueueResourceStoredKey(withClip, { itemId: 10 })).toBe(withClip);
  });
});
