/**
 * Add-by-RSS queue and playlist: build minimal hash input and full resource
 * payload for API. Same resource => same add_by_rss_hash_id (matches backend).
 *
 * Hash uses canonical feed_url + guid (or enclosure_url). An index item with no feed URL hashes
 * `channel_id_text` plus guid or enclosure URL. See `extractAddByRSSHashInput` in `@podverse/helpers`.
 */

import type { AddByRSSResourceDataImageEntry } from '@podverse/helpers';
import {
  extractAddByRSSHashInput,
  getAddByRSSHashId as getAddByRSSHashIdFromHelpers,
  getAddByRSSHashIdsForResourceData,
} from '@podverse/helpers';
import { canonicalAddByRSSFeedUrl } from '@podverse/helpers-validation/client';

import type { AddByRSSItemIndexItem, AddByRSSLivestreamIndexItem } from './types.js';

function toIsoString(ms: number): string {
  return ms > 1e12 ? new Date(ms).toISOString() : new Date(ms * 1000).toISOString();
}

function hasLivestreamImageUrl(o: unknown): o is { image: string } {
  return (
    typeof o === 'object' &&
    o !== null &&
    'image' in o &&
    typeof (o as { image: unknown }).image === 'string'
  );
}

function getTitleFromEpisodeItem(
  item: AddByRSSItemIndexItem | AddByRSSLivestreamIndexItem
): string {
  if (
    'bundle' in item &&
    item.bundle?.item?.title !== null &&
    item.bundle?.item?.title !== undefined
  ) {
    const t = item.bundle.item.title;
    return typeof t === 'string' ? t.trim() : '';
  }
  if ('item' in item && item.item) {
    const t = item.item.title;
    return typeof t === 'string' ? t.trim() : '';
  }
  return '';
}

/**
 * Extract enclosure URL from an index item.
 * For episodes: bundle.enclosures[0].item_enclosure_sources[0].uri
 * For livestreams: item.enclosure.url
 */
function getEnclosureUrl(item: AddByRSSItemIndexItem | AddByRSSLivestreamIndexItem): string {
  if ('bundle' in item && item.bundle?.enclosures?.length) {
    const enc = item.bundle.enclosures[0];
    const uri = enc?.item_enclosure_sources?.[0]?.uri;
    return typeof uri === 'string' ? uri.trim() : '';
  }
  if ('item' in item && item.item?.enclosure) {
    const url = item.item.enclosure.url;
    return typeof url === 'string' ? url.trim() : '';
  }
  return '';
}

/** Canonical feed URL (userinfo removed) for an index item, or null when it has none. */
function getCanonicalFeedUrl(
  item: AddByRSSItemIndexItem | AddByRSSLivestreamIndexItem
): string | null {
  const feedUrl = item.feedUrl?.trim() ?? '';
  return feedUrl ? canonicalAddByRSSFeedUrl(feedUrl) : null;
}

function buildHashFields(
  item: AddByRSSItemIndexItem | AddByRSSLivestreamIndexItem,
  feedUrl: string | null
): Record<string, string | null> {
  return {
    feed_url: feedUrl,
    channel_id_text: item.channelIdText ?? null,
    guid: item.itemGuid ?? null,
    enclosure_url: getEnclosureUrl(item),
  };
}

/**
 * Build minimal hash input from an index item, in the same form the API computes from
 * `buildAddByRSSResourceData`.
 */
export function buildAddByRSSHashInput(
  item: AddByRSSItemIndexItem | AddByRSSLivestreamIndexItem
): Record<string, string> {
  return extractAddByRSSHashInput(buildHashFields(item, getCanonicalFeedUrl(item)));
}

/**
 * Shape of add_by_rss_resource_data used by queue/playlist API and modal state.
 * Allows optional medium_id and title for display; other keys allowed for API payload.
 */
export type AddByRSSResourceDataPayload = {
  medium_id?: number | null;
  title?: string;
  channel_images?: AddByRSSResourceDataImageEntry[];
  item_images?: AddByRSSResourceDataImageEntry[];
  [key: string]: unknown;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const finiteNumber = (value: unknown): number | null => {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return null;
    }
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const positiveFiniteNumber = (value: unknown): number | null => {
  const parsed = finiteNumber(value);
  return parsed !== null && parsed > 0 ? parsed : null;
};

const firstEnclosureByteLength = (bundle: Record<string, unknown>): number | null => {
  const enclosures = bundle.enclosures;
  if (!Array.isArray(enclosures) || enclosures.length === 0) {
    return null;
  }
  const first = enclosures[0];
  if (!isRecord(first)) {
    return null;
  }
  const itemEnclosure = first.item_enclosure;
  if (!isRecord(itemEnclosure)) {
    return null;
  }
  return finiteNumber(itemEnclosure.length);
};

/**
 * Episode length in seconds for an Add by RSS queue or playlist payload.
 * Prefers the feed duration. Skips a value that is the enclosure file size.
 */
export function addByRssPlaybackDurationSeconds(resourceData: object): number | null {
  if (!isRecord(resourceData)) {
    return null;
  }

  const bundle = resourceData.bundle;
  if (isRecord(bundle)) {
    const about = bundle.about;
    if (isRecord(about)) {
      const aboutSeconds = positiveFiniteNumber(about.duration);
      if (aboutSeconds !== null) {
        return aboutSeconds;
      }
    }
  }

  const livestreamItem = resourceData.livestream_item;
  if (isRecord(livestreamItem)) {
    const liveSeconds = positiveFiniteNumber(livestreamItem.duration);
    const enclosure = livestreamItem.enclosure;
    const enclosureLength = isRecord(enclosure) ? finiteNumber(enclosure.length) : null;
    if (liveSeconds !== null && liveSeconds !== enclosureLength) {
      return liveSeconds;
    }
  }

  const topLevel = positiveFiniteNumber(resourceData.duration);
  if (topLevel === null) {
    return null;
  }
  if (isRecord(bundle)) {
    const byteLength = firstEnclosureByteLength(bundle);
    if (byteLength !== null && topLevel === byteLength) {
      return null;
    }
  }
  return topLevel;
}

/**
 * Length shown on an Add by RSS row. A measured length greater than 0 replaces the feed duration.
 * Zero and any non-finite value stay unknown, so the feed duration remains.
 */
export function addByRssDisplayedDurationSeconds(
  resourceData: object,
  measuredSeconds: unknown
): number | null {
  const measured = positiveFiniteNumber(measuredSeconds);
  if (measured !== null) {
    return measured;
  }
  return addByRssPlaybackDurationSeconds(resourceData);
}

/**
 * Build full add_by_rss_resource_data payload for queue/playlist API.
 * Includes minimal hash keys (same normalization as hash input) plus id_text,
 * medium_id, enclosure and channel info for playback/display.
 * `duration` is the episode length in seconds.
 */
export function buildAddByRSSResourceData(
  item: AddByRSSItemIndexItem | AddByRSSLivestreamIndexItem
): AddByRSSResourceDataPayload {
  const channel_id_text = item.channelIdText?.trim() ?? '';
  const guid = item.itemGuid?.trim() ?? '';
  const title = getTitleFromEpisodeItem(item);
  const pub_date = 'pubDateMs' in item ? toIsoString(item.pubDateMs) : '';

  const channel_images: AddByRSSResourceDataImageEntry[] = item.channelImageUrl
    ? [{ url: item.channelImageUrl, image_width_size: null }]
    : [];

  let item_images: AddByRSSResourceDataImageEntry[] = [];
  if ('bundle' in item && Array.isArray(item.bundle?.images) && item.bundle.images.length > 0) {
    item_images = item.bundle.images;
  } else if ('item' in item && hasLivestreamImageUrl(item.item)) {
    const episodeImage = item.item.image.trim();
    const channelImage = item.channelImageUrl?.trim() ?? '';
    if (episodeImage.length > 0 && episodeImage !== channelImage) {
      item_images = [{ url: item.item.image, image_width_size: null }];
    }
  }

  const feed_url = getCanonicalFeedUrl(item);

  const payload: AddByRSSResourceDataPayload = {
    ...(feed_url !== null ? { feed_url } : {}),
    channel_id_text,
    guid,
    title,
    pub_date,
    id_text: item.idText ?? '',
    medium_id: item.mediumId ?? null,
    channel_title: item.channelTitle ?? null,
    channel_images,
    item_images,
  };

  if ('startTimeMs' in item && item.startTimeMs !== null && item.startTimeMs !== undefined) {
    payload.start_time = toIsoString(item.startTimeMs);
  }

  if ('bundle' in item && item.bundle?.enclosures?.length) {
    const enc = item.bundle.enclosures[0];
    payload.enclosure_url = enc?.item_enclosure_sources?.[0]?.uri ?? null;
    payload.duration = positiveFiniteNumber(item.bundle.about?.duration);
  }
  if ('item' in item && item.item?.enclosure) {
    const enc = item.item.enclosure;
    payload.enclosure_url = enc.url ?? null;
    payload.duration = positiveFiniteNumber(item.item.duration);
  }

  if ('bundle' in item && item.bundle) {
    payload.bundle = item.bundle;
  }
  if ('liveItem' in item && item.liveItem) {
    payload.liveItem = item.liveItem;
  }
  if ('item' in item && item.item) {
    payload.livestream_item = item.item;
  }

  return payload;
}

/**
 * Compute add_by_rss_hash_id for an index item (matches backend).
 * Use for remove-from-queue/playlist by hash.
 */
export function getAddByRSSHashId(
  item: AddByRSSItemIndexItem | AddByRSSLivestreamIndexItem
): string {
  const minimal = buildAddByRSSHashInput(item);
  return getAddByRSSHashIdFromHelpers(minimal);
}

/**
 * Every add_by_rss_hash_id a server row for this item may carry: the feed form first, then the
 * form with no feed URL when that id differs. One entry when the item has no feed URL.
 */
export function getAddByRSSHashIds(
  item: AddByRSSItemIndexItem | AddByRSSLivestreamIndexItem
): string[] {
  return getAddByRSSHashIdsForResourceData(buildHashFields(item, getCanonicalFeedUrl(item)));
}
