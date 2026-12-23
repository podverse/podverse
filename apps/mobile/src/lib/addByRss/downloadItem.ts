import type { DTOItem } from '@podverse/helpers/dto';
import type { AddByRSSMappedFeed } from '@podverse/parser-mapping';

import { addByRssDownloadItemIdText } from './downloadIdText';

/**
 * The partial item a download of one Add by RSS episode is enqueued with. Its channel id is the
 * feed URL, which is how the download manager recognizes Add by RSS rows.
 */
export const addByRssDownloadItem = (
  feedUrl: string,
  itemBundle: AddByRSSMappedFeed['items'][number],
  index: number
): DTOItem | null => {
  const idText = addByRssDownloadItemIdText(feedUrl, itemBundle.item, index);
  const enclosures = itemBundle.enclosures ?? [];
  if (enclosures.length === 0) {
    return null;
  }

  const pubDate =
    itemBundle.item.pub_date instanceof Date
      ? itemBundle.item.pub_date.toISOString()
      : itemBundle.item.pub_date !== null && itemBundle.item.pub_date !== undefined
        ? String(itemBundle.item.pub_date)
        : null;

  // Required DTO fields are filled with empty values. Download eligibility and the download
  // manager read id_text, pub_date, title, live_item, channel, and enclosure type plus source uri.
  return {
    channel: {
      feed_id: 0,
      has_value_time_splits: false,
      id: 0,
      id_text: feedUrl,
      medium_id: 1,
      podcast_guid: null,
      slug: null,
      sortable_title: null,
      title: null,
    },
    channel_id: 0,
    id: 0,
    id_text: idText,
    item_about: { id: 0, item_id: 0 },
    item_chat: { id: 0, item_id: 0, server: '' },
    item_content_links: [],
    item_enclosures: enclosures.map((enclosure, enclosureIndex) => ({
      id: enclosureIndex,
      item_enclosure_default: enclosure.item_enclosure?.item_enclosure_default ?? false,
      item_enclosure_integrity: null,
      item_enclosure_sources: (enclosure.item_enclosure_sources ?? []).map(
        (source, sourceIndex) => ({
          id: sourceIndex,
          item_enclosure_id: enclosureIndex,
          content_type: source.content_type ?? null,
          uri: source.uri,
        })
      ),
      item_id: 0,
      type: enclosure.item_enclosure?.type ?? '',
      bitrate: enclosure.item_enclosure?.bitrate ?? null,
      height: enclosure.item_enclosure?.height ?? null,
      language: enclosure.item_enclosure?.language ?? null,
      length: enclosure.item_enclosure?.length ?? null,
      title: enclosure.item_enclosure?.title ?? null,
      rel: enclosure.item_enclosure?.rel ?? null,
      codecs: enclosure.item_enclosure?.codecs ?? null,
    })),
    item_flag_status_id: 1,
    item_fundings: [],
    item_images: [],
    item_license: { id: 0, identifier: '', item_id: 0, url: null },
    item_location: { id: 0, item_id: 0, name: null },
    item_persons: [],
    item_season: { channel_season_id: 0, id: 0, item_id: 0, title: null },
    item_social_interacts: [],
    item_soundbites: [],
    item_transcripts: [],
    item_txts: [],
    item_values: [],
    live_item: null,
    pub_date: pubDate,
    title: itemBundle.item.title ?? null,
  };
};
