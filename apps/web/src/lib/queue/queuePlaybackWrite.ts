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

const bucketHas = (bucket: object, key: number | string): boolean =>
  Object.prototype.hasOwnProperty.call(bucket, key);

/**
 * True when the account abridged index already contains the row this post would update.
 * A history row is a key in that index. The completed flag does not matter.
 */
export function queueResourceAlreadyStored(
  index: QueueResourcesAbridgedIndex,
  lookup: QueueResourceStoredLookup
): boolean {
  if (typeof lookup.clipId === 'number') {
    return bucketHas(index.clips, lookup.clipId);
  }
  if (typeof lookup.soundbiteId === 'number') {
    return bucketHas(index.item_soundbites, lookup.soundbiteId);
  }
  if (typeof lookup.itemId === 'number') {
    return bucketHas(index.items, lookup.itemId);
  }
  if (typeof lookup.addByRssHash === 'string' && lookup.addByRssHash.length > 0) {
    return bucketHas(index.add_by_rss_resource_datas, lookup.addByRssHash);
  }
  return false;
}
