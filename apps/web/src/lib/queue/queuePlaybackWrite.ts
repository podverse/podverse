import type { QueueResourcesAbridgedIndex } from '@podverse/helpers';

/**
 * Which server write a playback event may send.
 *
 * A membership account writes the queue. An account that cannot sync still updates a row
 * the server already has. Any other listen stays in this browser.
 */
export type QueuePlaybackWrite = 'member_server' | 'stored_row_server' | 'local_only';

export function queuePlaybackWrite(input: {
  queueSyncAllowed: boolean;
  resourceAlreadyStored: boolean;
}): QueuePlaybackWrite {
  if (input.queueSyncAllowed) {
    return 'member_server';
  }
  if (input.resourceAlreadyStored) {
    return 'stored_row_server';
  }
  return 'local_only';
}

/** Ids for the row a now-playing post would send. Clip wins, then soundbite, then item, then hash. */
export type QueueResourceStoredLookup = {
  clipId?: number | null;
  soundbiteId?: number | null;
  itemId?: number | null;
  addByRssHash?: string | null;
};

/**
 * Rows the server already has. This is separate from the abridged index that local snapshots
 * also update, so a local-only playback stays local on its next event.
 */
export type QueueResourceStoredKeys = {
  clips: ReadonlySet<number>;
  item_soundbites: ReadonlySet<number>;
  items: ReadonlySet<number>;
  add_by_rss_resource_datas: ReadonlySet<string>;
};

export const emptyQueueResourceStoredKeys = (): QueueResourceStoredKeys => ({
  clips: new Set<number>(),
  item_soundbites: new Set<number>(),
  items: new Set<number>(),
  add_by_rss_resource_datas: new Set<string>(),
});

const numericKeys = (bucket: object): Set<number> =>
  new Set(
    Object.keys(bucket)
      .map((key) => Number(key))
      .filter((key) => Number.isFinite(key))
  );

export const queueResourceStoredKeysFromIndex = (
  index: QueueResourcesAbridgedIndex
): QueueResourceStoredKeys => ({
  clips: numericKeys(index.clips),
  item_soundbites: numericKeys(index.item_soundbites),
  items: numericKeys(index.items),
  add_by_rss_resource_datas: new Set(Object.keys(index.add_by_rss_resource_datas)),
});

const selectedLookup = (
  lookup: QueueResourceStoredLookup
):
  | { bucket: 'clips' | 'item_soundbites' | 'items'; id: number }
  | { bucket: 'add_by_rss_resource_datas'; hash: string }
  | null => {
  if (typeof lookup.clipId === 'number') {
    return { bucket: 'clips', id: lookup.clipId };
  }
  if (typeof lookup.soundbiteId === 'number') {
    return { bucket: 'item_soundbites', id: lookup.soundbiteId };
  }
  if (typeof lookup.itemId === 'number') {
    return { bucket: 'items', id: lookup.itemId };
  }
  if (typeof lookup.addByRssHash === 'string' && lookup.addByRssHash.length > 0) {
    return { bucket: 'add_by_rss_resource_datas', hash: lookup.addByRssHash };
  }
  return null;
};

/**
 * True when the server-known keys contain the row this post would update.
 * A history row is a key in that set. The completed flag does not matter.
 */
export function queueResourceAlreadyStored(
  keys: QueueResourceStoredKeys,
  lookup: QueueResourceStoredLookup
): boolean {
  const selected = selectedLookup(lookup);
  if (selected === null) {
    return false;
  }
  if (selected.bucket === 'add_by_rss_resource_datas') {
    return keys.add_by_rss_resource_datas.has(selected.hash);
  }
  return keys[selected.bucket].has(selected.id);
}

/** Remembers the row the server just accepted, so a later lapsed play still updates it. */
export function rememberQueueResourceStoredKey(
  keys: QueueResourceStoredKeys,
  lookup: QueueResourceStoredLookup
): QueueResourceStoredKeys {
  const selected = selectedLookup(lookup);
  if (selected === null) {
    return keys;
  }
  if (selected.bucket === 'add_by_rss_resource_datas') {
    if (keys.add_by_rss_resource_datas.has(selected.hash)) {
      return keys;
    }
    return {
      ...keys,
      add_by_rss_resource_datas: new Set(keys.add_by_rss_resource_datas).add(selected.hash),
    };
  }
  if (keys[selected.bucket].has(selected.id)) {
    return keys;
  }
  if (selected.bucket === 'clips') {
    return { ...keys, clips: new Set(keys.clips).add(selected.id) };
  }
  if (selected.bucket === 'item_soundbites') {
    return { ...keys, item_soundbites: new Set(keys.item_soundbites).add(selected.id) };
  }
  return { ...keys, items: new Set(keys.items).add(selected.id) };
}
