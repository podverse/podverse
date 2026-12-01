import type { BrowseListScreenChip } from './listScreenDefaults.js';

/** List-request parameter for every Browse chip. */
export const BROWSE_DIRECTORY_FILTER_QUERY_PARAM = 'q';

/**
 * Cap for one directory term. Matches the subscribed podcasts filter cap and stays under
 * varchar_normal (255).
 */
export const BROWSE_DIRECTORY_FILTER_MAX_LENGTH = 200;

/** Accessible name of the Browse field. */
export const BROWSE_DIRECTORY_FILTER_LABEL_KEY = 'features.browse.filter_label';

export const BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS = {
  title: 'features.browse.filter_by_title',
  name: 'features.browse.filter_by_name',
} as const;

/**
 * Trimmed directory term for one Browse chip. An empty trim means the chip shows its current
 * list. People name-key normalization stays in the person list.
 */
export function browseDirectoryFilterTerm(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return null;
  }
  return trimmed.slice(0, BROWSE_DIRECTORY_FILTER_MAX_LENGTH);
}

/**
 * Whether the Browse field is on screen. `categoryListOpen` is the open category list.
 * `categoryChosen` is a non-empty chosen category. The term is left as the screen stored it.
 */
export function isBrowseDirectoryFilterVisible(input: {
  categoryListOpen: boolean;
  categoryChosen: boolean;
}): boolean {
  return input.categoryListOpen === false && input.categoryChosen === false;
}

export type BrowseDirectoryFilterField = 'title' | 'name';

export type BrowseDirectoryFilterMatch = 'case-insensitive-substring' | 'person-name-key';

export type BrowseDirectoryFilterColumn =
  | 'channel.title'
  | 'item.title'
  | 'clip.title'
  | 'playlist.title'
  | 'account_profile.display_name'
  | 'person.name_key'
  | 'person.display_name';

/**
 * Medium value the browse loader already sends. `null` when this chip's list has no single
 * medium to add.
 */
export type BrowseDirectoryFilterListMedium = 'av' | 'music' | 'publisher-music' | 'all' | null;

type BrowseDirectoryFilterPlaceholderMap = typeof BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS;

type BrowseDirectoryFilterPlaceholderKey =
  BrowseDirectoryFilterPlaceholderMap[keyof BrowseDirectoryFilterPlaceholderMap];

export type BrowseDirectoryFilterContract = {
  chip: BrowseListScreenChip;
  queryParam: typeof BROWSE_DIRECTORY_FILTER_QUERY_PARAM;
  field: BrowseDirectoryFilterField;
  placeholderKey: BrowseDirectoryFilterPlaceholderKey;
  /**
   * The one column the no-engine list compares. Callers add that comparison to the list that
   * already runs for the chip. They do not compare a second column.
   */
  column: BrowseDirectoryFilterColumn;
  /** Column copied into the engine document for this chip. */
  documentTextColumn: BrowseDirectoryFilterColumn;
  match: BrowseDirectoryFilterMatch;
  listMedium: BrowseDirectoryFilterListMedium;
};

export const BROWSE_DIRECTORY_FILTER_BY_CHIP = {
  podcasts: {
    chip: 'podcasts',
    queryParam: BROWSE_DIRECTORY_FILTER_QUERY_PARAM,
    field: 'title',
    placeholderKey: BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS.title,
    column: 'channel.title',
    documentTextColumn: 'channel.title',
    match: 'case-insensitive-substring',
    listMedium: 'av',
  },
  episodes: {
    chip: 'episodes',
    queryParam: BROWSE_DIRECTORY_FILTER_QUERY_PARAM,
    field: 'title',
    placeholderKey: BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS.title,
    column: 'item.title',
    documentTextColumn: 'item.title',
    match: 'case-insensitive-substring',
    listMedium: 'av',
  },
  clips: {
    chip: 'clips',
    queryParam: BROWSE_DIRECTORY_FILTER_QUERY_PARAM,
    field: 'title',
    placeholderKey: BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS.title,
    column: 'clip.title',
    documentTextColumn: 'clip.title',
    match: 'case-insensitive-substring',
    listMedium: 'av',
  },
  artists: {
    chip: 'artists',
    queryParam: BROWSE_DIRECTORY_FILTER_QUERY_PARAM,
    field: 'name',
    placeholderKey: BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS.name,
    column: 'channel.title',
    documentTextColumn: 'channel.title',
    match: 'case-insensitive-substring',
    listMedium: 'publisher-music',
  },
  albums: {
    chip: 'albums',
    queryParam: BROWSE_DIRECTORY_FILTER_QUERY_PARAM,
    field: 'title',
    placeholderKey: BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS.title,
    column: 'channel.title',
    documentTextColumn: 'channel.title',
    match: 'case-insensitive-substring',
    listMedium: 'music',
  },
  tracks: {
    chip: 'tracks',
    queryParam: BROWSE_DIRECTORY_FILTER_QUERY_PARAM,
    field: 'title',
    placeholderKey: BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS.title,
    column: 'item.title',
    documentTextColumn: 'item.title',
    match: 'case-insensitive-substring',
    listMedium: 'music',
  },
  livestreams: {
    chip: 'livestreams',
    queryParam: BROWSE_DIRECTORY_FILTER_QUERY_PARAM,
    field: 'title',
    placeholderKey: BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS.title,
    column: 'item.title',
    documentTextColumn: 'item.title',
    match: 'case-insensitive-substring',
    listMedium: 'all',
  },
  playlists: {
    chip: 'playlists',
    queryParam: BROWSE_DIRECTORY_FILTER_QUERY_PARAM,
    field: 'title',
    placeholderKey: BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS.title,
    column: 'playlist.title',
    documentTextColumn: 'playlist.title',
    match: 'case-insensitive-substring',
    listMedium: null,
  },
  users: {
    chip: 'users',
    queryParam: BROWSE_DIRECTORY_FILTER_QUERY_PARAM,
    field: 'name',
    placeholderKey: BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS.name,
    column: 'account_profile.display_name',
    documentTextColumn: 'account_profile.display_name',
    match: 'case-insensitive-substring',
    listMedium: null,
  },
  people: {
    chip: 'people',
    queryParam: BROWSE_DIRECTORY_FILTER_QUERY_PARAM,
    field: 'name',
    placeholderKey: BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS.name,
    column: 'person.name_key',
    documentTextColumn: 'person.display_name',
    match: 'person-name-key',
    listMedium: null,
  },
} satisfies Record<BrowseListScreenChip, BrowseDirectoryFilterContract>;

export function browseDirectoryFilterForChip(
  chip: BrowseListScreenChip
): BrowseDirectoryFilterContract {
  return BROWSE_DIRECTORY_FILTER_BY_CHIP[chip];
}
