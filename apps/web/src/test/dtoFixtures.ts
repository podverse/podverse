import type {
  AddByRSSResourceData,
  DTOChannel,
  DTOClip,
  DTOItem,
  DTOItemChapter,
  DTOItemSoundbite,
  DTOLiveItem,
  DTOQueue,
  DTOQueueResource,
} from '@podverse/helpers';
import { LiveItemStatusEnum, MediumEnum } from '@podverse/helpers';
import type { AddByRSSItemIndexItem, AddByRSSLivestreamIndexItem } from '@podverse/parser-mapping';
import {
  buildMinimalAddByRSSItemFromResourceData,
  Phase4LiveStatus,
} from '@podverse/parser-mapping';

export function makeChannel(overrides: Partial<DTOChannel> = {}): DTOChannel {
  return {
    id: 1,
    id_text: 'channel-1',
    slug: null,
    feed_id: 1,
    podcast_guid: null,
    title: 'Test channel',
    sortable_title: 'Test channel',
    medium_id: MediumEnum.Podcast,
    has_value_time_splits: false,
    ...overrides,
  };
}

export function makeItem(overrides: Partial<DTOItem> = {}): DTOItem {
  const id = overrides.id ?? 1;
  return {
    id,
    id_text: 'item-1',
    channel_id: 1,
    title: 'Track One',
    item_flag_status_id: 1,
    item_about: { id, item_id: id },
    item_chat: { id, item_id: id, server: 'chat.example.com' },
    item_license: { id, item_id: id, identifier: 'CC-BY', url: null },
    item_location: { id, item_id: id, name: null },
    item_season: { id, channel_season_id: 1, item_id: id, title: null },
    item_content_links: [],
    item_enclosures: [],
    item_fundings: [],
    item_images: [],
    item_persons: [],
    item_social_interacts: [],
    item_soundbites: [],
    item_transcripts: [],
    item_txts: [],
    item_values: [],
    ...overrides,
  };
}

export function makeClip(overrides: Partial<DTOClip> = {}): DTOClip {
  const item = overrides.item === undefined ? makeItem() : overrides.item;
  return {
    id: 7,
    id_text: 'clip-7',
    account: { id: 1, id_text: 'account-1', verified: false },
    item_id: item?.id_text ?? null,
    item,
    start_time: '0',
    end_time: '30',
    sharable_status: { id: 1, status: 'public' },
    ...overrides,
  };
}

export function makeChapter(overrides: Partial<DTOItemChapter> = {}): DTOItemChapter {
  return {
    id: 300,
    id_text: 'chapter-1',
    item_chapters_feed_id: 1,
    data_hash: 'hash',
    start_time: '0',
    end_time: '30',
    title: 'Test chapter',
    table_of_contents: false,
    ...overrides,
  };
}

export function makeQueue(overrides: Partial<DTOQueue> = {}): DTOQueue {
  return {
    id: 1,
    id_text: 'queue-1',
    medium_id: MediumEnum.Podcast,
    is_active_queue: true,
    ...overrides,
  };
}

export function makeSoundbite(overrides: Partial<DTOItemSoundbite> = {}): DTOItemSoundbite {
  const item = overrides.item === undefined ? makeItem() : overrides.item;
  return {
    id: 1,
    id_text: 'soundbite-1',
    item_id: item?.id ?? 1,
    start_time: '0',
    duration: '15',
    item,
    ...overrides,
  };
}

/** Queue rows can omit the catalog item when the row is add-by-RSS. */
export type QueueResourceFixture = Omit<DTOQueueResource, 'item'> & {
  item: DTOItem | null;
};

export function makeQueueResource(
  overrides: Partial<QueueResourceFixture> = {}
): QueueResourceFixture {
  const item = overrides.item === undefined ? makeItem() : overrides.item;
  return {
    id: 15,
    playlist_id: 1,
    list_position: '0',
    playback_position: '0',
    last_played_at: null,
    media_file_duration: '0',
    completed: false,
    clip_id: null,
    item,
    item_id: item?.id ?? null,
    item_soundbite_id: null,
    ...overrides,
  };
}

export function makeAddByRSSItemIndexItem(
  overrides: Partial<AddByRSSItemIndexItem> = {}
): AddByRSSItemIndexItem {
  const built = buildMinimalAddByRSSItemFromResourceData({
    feed_url: 'https://feeds.example.com/show.xml',
    channel_id_text: 'phonechan1',
    guid: 'ep-1',
    id_text: 'abr-1',
    title: 'Add by RSS Episode',
    enclosure_url: 'https://cdn.example.com/ep-1.mp3',
  });
  if (built === null) {
    throw new Error('Add by RSS episode fixture needs an enclosure URL');
  }
  return { ...built, mediumId: null, ...overrides };
}

export function makeAddByRSSLivestreamIndexItem(
  overrides: Partial<AddByRSSLivestreamIndexItem> = {}
): AddByRSSLivestreamIndexItem {
  const start = new Date('2026-01-01T00:00:00.000Z');
  return {
    id: 'phonechan1-live-1',
    idText: 'abr-live',
    itemGuid: 'live-1',
    channelIdText: 'phonechan1',
    channelTitle: 'Show',
    mediumId: null,
    liveItem: {
      live_item_status: LiveItemStatusEnum.Live,
      start_time: start,
      end_time: null,
      chat_web_url: null,
    },
    item: {
      guid: 'live-1',
      enclosure: { url: 'https://cdn.example.com/live.mp3', type: 'audio/mpeg', length: 1 },
      status: Phase4LiveStatus.Live,
      start,
      contentLinks: [],
    },
    startTimeMs: start.getTime(),
    ...overrides,
  };
}

export function makeLiveItem(overrides: Partial<DTOLiveItem> = {}): DTOLiveItem {
  return {
    id: 1,
    item_id: 10,
    live_item_status: { id: LiveItemStatusEnum.Live },
    live_item_status_id: LiveItemStatusEnum.Live,
    start_time: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

export function makeAddByRSSPlayerState(
  overrides: { idText?: string; resourceData?: AddByRSSResourceData } = {}
): { idText: string; resourceData: AddByRSSResourceData } {
  return {
    idText: overrides.idText ?? 'arrs-1',
    resourceData: overrides.resourceData ?? { medium_id: MediumEnum.Podcast },
  };
}
