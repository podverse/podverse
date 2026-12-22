import type {
  DTOAccount,
  DTOChannel,
  DTOClip,
  DTOItem,
  DTOItemChapter,
  DTOItemSoundbite,
  DTOQueue,
} from '@podverse/helpers/dto';

export const fixtureAccount = (overrides: Partial<DTOAccount> = {}): DTOAccount => ({
  id: 1,
  id_text: 'account-1',
  verified: true,
  ...overrides,
});

export const fixtureChannel = (overrides: Partial<DTOChannel> = {}): DTOChannel => ({
  feed_id: 1,
  has_value_time_splits: false,
  id: 1,
  id_text: 'channel-1',
  medium_id: 1,
  podcast_guid: null,
  slug: null,
  sortable_title: null,
  title: null,
  ...overrides,
});

export const fixtureItem = (overrides: Partial<DTOItem> = {}): DTOItem => ({
  channel_id: 1,
  id: 1,
  id_text: 'item-1',
  item_about: { id: 1, item_id: 1 },
  item_chat: { id: 1, item_id: 1, server: '' },
  item_content_links: [],
  item_enclosures: [],
  item_flag_status_id: 1,
  item_fundings: [],
  item_images: [],
  item_license: { id: 1, identifier: '', item_id: 1, url: null },
  item_location: { id: 1, item_id: 1, name: null },
  item_persons: [],
  item_season: { channel_season_id: 1, id: 1, item_id: 1, title: null },
  item_social_interacts: [],
  item_soundbites: [],
  item_transcripts: [],
  item_txts: [],
  item_values: [],
  ...overrides,
});

export const fixtureClip = (overrides: Partial<DTOClip> = {}): DTOClip => ({
  account: fixtureAccount(),
  id: 1,
  id_text: 'clip-1',
  item_id: 'item-1',
  sharable_status: { id: 1, status: 'public' },
  start_time: '0',
  ...overrides,
});

export const fixtureChapter = (overrides: Partial<DTOItemChapter> = {}): DTOItemChapter => ({
  data_hash: 'hash-c1',
  id: 1,
  id_text: 'chapter-1',
  item_chapters_feed_id: 1,
  start_time: '0',
  table_of_contents: true,
  ...overrides,
});

export const fixtureSoundbite = (overrides: Partial<DTOItemSoundbite> = {}): DTOItemSoundbite => ({
  duration: '0',
  id: 1,
  id_text: 'soundbite-1',
  item_id: 1,
  start_time: '0',
  ...overrides,
});

export const fixtureQueue = (overrides: Partial<DTOQueue> = {}): DTOQueue => ({
  id: 1,
  id_text: 'queue-1',
  is_active_queue: true,
  medium_id: 1,
  ...overrides,
});
