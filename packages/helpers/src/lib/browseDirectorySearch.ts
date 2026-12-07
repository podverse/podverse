import type { BrowseListScreenChip } from './listScreenDefaults.js';

/** List-request parameter for every Browse chip. */
export const BROWSE_DIRECTORY_SEARCH_QUERY_PARAM = 'q';

/**
 * Cap for one directory term. Matches the subscribed podcasts filter cap and stays under
 * varchar_normal (255).
 */
export const BROWSE_DIRECTORY_SEARCH_MAX_LENGTH = 200;

/** Accessible name of the Browse field. */
export const BROWSE_DIRECTORY_SEARCH_LABEL_KEY = 'features.browse.search_label';

export const BROWSE_DIRECTORY_SEARCH_PLACEHOLDER_KEYS = {
  title: 'features.browse.search_by_title',
  name: 'features.browse.search_by_name',
} as const;

/**
 * Trimmed directory term for one Browse chip. An empty trim means the chip shows its current
 * list. People name-key normalization stays in the person list.
 */
export function browseDirectorySearchTerm(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return null;
  }
  return trimmed.slice(0, BROWSE_DIRECTORY_SEARCH_MAX_LENGTH);
}

/**
 * Whether the Browse field is on screen. `categoryListOpen` is the open category list.
 * `categoryChosen` is a non-empty chosen category. The term is left as the screen stored it.
 */
export function isBrowseDirectorySearchVisible(input: {
  categoryListOpen: boolean;
  categoryChosen: boolean;
}): boolean {
  return input.categoryListOpen === false && input.categoryChosen === false;
}

export type BrowseDirectorySearchTextField = 'title' | 'name';

export type BrowseDirectorySearchMatch = 'case-insensitive-substring' | 'person-name-key';

export type BrowseDirectorySearchColumn =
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
export type BrowseDirectorySearchListMedium = 'av' | 'music' | 'publisher-music' | 'all' | null;

type BrowseDirectorySearchPlaceholderMap = typeof BROWSE_DIRECTORY_SEARCH_PLACEHOLDER_KEYS;

type BrowseDirectorySearchPlaceholderKey =
  BrowseDirectorySearchPlaceholderMap[keyof BrowseDirectorySearchPlaceholderMap];

export type BrowseDirectorySearchContract = {
  chip: BrowseListScreenChip;
  queryParam: typeof BROWSE_DIRECTORY_SEARCH_QUERY_PARAM;
  field: BrowseDirectorySearchTextField;
  placeholderKey: BrowseDirectorySearchPlaceholderKey;
  /**
   * The one column the no-engine list compares. Callers add that comparison to the list that
   * already runs for the chip. They do not compare a second column.
   */
  column: BrowseDirectorySearchColumn;
  /** Column copied into the engine document for this chip. */
  documentTextColumn: BrowseDirectorySearchColumn;
  match: BrowseDirectorySearchMatch;
  listMedium: BrowseDirectorySearchListMedium;
};

export const BROWSE_DIRECTORY_SEARCH_BY_CHIP = {
  podcasts: {
    chip: 'podcasts',
    queryParam: BROWSE_DIRECTORY_SEARCH_QUERY_PARAM,
    field: 'title',
    placeholderKey: BROWSE_DIRECTORY_SEARCH_PLACEHOLDER_KEYS.title,
    column: 'channel.title',
    documentTextColumn: 'channel.title',
    match: 'case-insensitive-substring',
    listMedium: 'av',
  },
  episodes: {
    chip: 'episodes',
    queryParam: BROWSE_DIRECTORY_SEARCH_QUERY_PARAM,
    field: 'title',
    placeholderKey: BROWSE_DIRECTORY_SEARCH_PLACEHOLDER_KEYS.title,
    column: 'item.title',
    documentTextColumn: 'item.title',
    match: 'case-insensitive-substring',
    listMedium: 'av',
  },
  clips: {
    chip: 'clips',
    queryParam: BROWSE_DIRECTORY_SEARCH_QUERY_PARAM,
    field: 'title',
    placeholderKey: BROWSE_DIRECTORY_SEARCH_PLACEHOLDER_KEYS.title,
    column: 'clip.title',
    documentTextColumn: 'clip.title',
    match: 'case-insensitive-substring',
    listMedium: 'av',
  },
  artists: {
    chip: 'artists',
    queryParam: BROWSE_DIRECTORY_SEARCH_QUERY_PARAM,
    field: 'name',
    placeholderKey: BROWSE_DIRECTORY_SEARCH_PLACEHOLDER_KEYS.name,
    column: 'channel.title',
    documentTextColumn: 'channel.title',
    match: 'case-insensitive-substring',
    listMedium: 'publisher-music',
  },
  albums: {
    chip: 'albums',
    queryParam: BROWSE_DIRECTORY_SEARCH_QUERY_PARAM,
    field: 'title',
    placeholderKey: BROWSE_DIRECTORY_SEARCH_PLACEHOLDER_KEYS.title,
    column: 'channel.title',
    documentTextColumn: 'channel.title',
    match: 'case-insensitive-substring',
    listMedium: 'music',
  },
  tracks: {
    chip: 'tracks',
    queryParam: BROWSE_DIRECTORY_SEARCH_QUERY_PARAM,
    field: 'title',
    placeholderKey: BROWSE_DIRECTORY_SEARCH_PLACEHOLDER_KEYS.title,
    column: 'item.title',
    documentTextColumn: 'item.title',
    match: 'case-insensitive-substring',
    listMedium: 'music',
  },
  livestreams: {
    chip: 'livestreams',
    queryParam: BROWSE_DIRECTORY_SEARCH_QUERY_PARAM,
    field: 'title',
    placeholderKey: BROWSE_DIRECTORY_SEARCH_PLACEHOLDER_KEYS.title,
    column: 'item.title',
    documentTextColumn: 'item.title',
    match: 'case-insensitive-substring',
    listMedium: 'all',
  },
  playlists: {
    chip: 'playlists',
    queryParam: BROWSE_DIRECTORY_SEARCH_QUERY_PARAM,
    field: 'title',
    placeholderKey: BROWSE_DIRECTORY_SEARCH_PLACEHOLDER_KEYS.title,
    column: 'playlist.title',
    documentTextColumn: 'playlist.title',
    match: 'case-insensitive-substring',
    listMedium: null,
  },
  users: {
    chip: 'users',
    queryParam: BROWSE_DIRECTORY_SEARCH_QUERY_PARAM,
    field: 'name',
    placeholderKey: BROWSE_DIRECTORY_SEARCH_PLACEHOLDER_KEYS.name,
    column: 'account_profile.display_name',
    documentTextColumn: 'account_profile.display_name',
    match: 'case-insensitive-substring',
    listMedium: null,
  },
  people: {
    chip: 'people',
    queryParam: BROWSE_DIRECTORY_SEARCH_QUERY_PARAM,
    field: 'name',
    placeholderKey: BROWSE_DIRECTORY_SEARCH_PLACEHOLDER_KEYS.name,
    column: 'person.name_key',
    documentTextColumn: 'person.display_name',
    match: 'person-name-key',
    listMedium: null,
  },
} satisfies Record<BrowseListScreenChip, BrowseDirectorySearchContract>;

export function browseDirectorySearchForChip(
  chip: BrowseListScreenChip
): BrowseDirectorySearchContract {
  return BROWSE_DIRECTORY_SEARCH_BY_CHIP[chip];
}
