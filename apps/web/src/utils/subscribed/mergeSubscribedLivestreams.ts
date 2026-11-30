import type { DTOItem, UpcomingLiveItemSortKey } from '@podverse/helpers';
import {
  compareUpcomingLiveItems,
  isLiveItemPastEndAndStale,
  isPendingLiveItemStale,
  isUpcomingLiveItemStatus,
} from '@podverse/helpers';

import type { AddByRSSLivestreamIndexItem } from '../addByRSS/types';
import { toEpochMsOrNull } from './mergeSubscribedChannels';

export type SubscribedLivestreamEntry =
  { source: 'server'; item: DTOItem } | { source: 'add-by-rss'; item: AddByRSSLivestreamIndexItem };

/** A start time of 0 or less is missing and sorts last in its group. */
const addByRSSUpcomingSortKey = (item: AddByRSSLivestreamIndexItem): UpcomingLiveItemSortKey => ({
  statusId: item.liveItem.live_item_status,
  startTimeMs: item.startTimeMs > 0 ? item.startTimeMs : null,
});

const serverUpcomingSortKey = (item: DTOItem): UpcomingLiveItemSortKey => ({
  statusId: item.live_item?.live_item_status_id,
  startTimeMs: toEpochMsOrNull(item.live_item?.start_time),
});

/**
 * Upcoming live items of the flagged feeds, live by latest start, then scheduled by soonest
 * start. An item from an unflagged feed, an ended item, a scheduled item whose start is more
 * than a day past, and a live item whose end is more than a day past are left out. A live
 * item with no end stays.
 */
export const selectUpcomingAddByRSSLivestreams = (
  items: readonly AddByRSSLivestreamIndexItem[],
  flaggedFeedIdTexts: ReadonlySet<string>,
  now: Date = new Date()
): AddByRSSLivestreamIndexItem[] => {
  const upcoming = items.filter(
    (item) =>
      flaggedFeedIdTexts.has(item.channelIdText) &&
      isUpcomingLiveItemStatus(item.liveItem.live_item_status) &&
      !isPendingLiveItemStale(addByRSSUpcomingSortKey(item), now) &&
      !isLiveItemPastEndAndStale(
        {
          end_time: item.liveItem.end_time,
          live_item_status_id: item.liveItem.live_item_status,
          start_time: item.liveItem.start_time,
        },
        now
      )
  );
  upcoming.sort((a, b) =>
    compareUpcomingLiveItems(addByRSSUpcomingSortKey(a), addByRSSUpcomingSortKey(b))
  );
  return upcoming;
};

/**
 * Page 1 mixes server livestreams with Add by RSS livestreams in the upcoming order (live
 * latest start first, then scheduled soonest start first).
 * Equal sort keys keep the server row, because server rows are listed first and the sort is
 * stable. Any later page, and a page with no Add by RSS items, is the server rows in the order
 * they were given.
 */
export const mergeSubscribedLivestreamEntries = (params: {
  serverItems: readonly DTOItem[];
  addByRSSItems: readonly AddByRSSLivestreamIndexItem[];
  page: number;
}): SubscribedLivestreamEntry[] => {
  const serverEntries = params.serverItems.map((item): SubscribedLivestreamEntry => ({
    source: 'server',
    item,
  }));
  if (params.page !== 1 || params.addByRSSItems.length === 0) {
    return serverEntries;
  }

  const addByRSSEntries = params.addByRSSItems.map((item): SubscribedLivestreamEntry => ({
    source: 'add-by-rss',
    item,
  }));
  const merged = [...serverEntries, ...addByRSSEntries];
  merged.sort((a, b) =>
    compareUpcomingLiveItems(
      a.source === 'server' ? serverUpcomingSortKey(a.item) : addByRSSUpcomingSortKey(a.item),
      b.source === 'server' ? serverUpcomingSortKey(b.item) : addByRSSUpcomingSortKey(b.item)
    )
  );
  return merged;
};
