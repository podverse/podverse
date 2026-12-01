import type { DirectoryFilterDocument } from '@podverse/directory-filter-engine';

export const DIRECTORY_FILTER_BATCH_SIZE = 100;

export const DIRECTORY_FILTER_TASK_WAIT_MS = 10000;

export const DIRECTORY_FILTER_TEXT_MAX = 10000;

export const DIRECTORY_FILTER_INDEX_UIDS = [
  'directory-channels',
  'directory-items',
  'directory-clips',
  'directory-playlists',
  'directory-accounts',
  'directory-people',
] as const;

export type DirectoryFilterIndexUid = (typeof DIRECTORY_FILTER_INDEX_UIDS)[number];

export type DirectoryFilterSyncChange = {
  indexUid: DirectoryFilterIndexUid;
  upserts: DirectoryFilterDocument[];
  deletes: string[];
  wait: boolean;
};

export type DirectoryFilterReconcilePage = {
  lastId: number | null;
  rowCount: number;
  upserts: DirectoryFilterDocument[];
  deletes: string[];
};

export type ChannelIndexInput = {
  idText: string;
  title: unknown;
  hasAbout: boolean;
  publicVisible: boolean;
  mediumId: unknown;
  popularity: unknown;
};

export type ItemIndexInput = {
  idText: string;
  title: unknown;
  flagStatusId: unknown;
  hasAbout: boolean;
  publicVisible: boolean;
  mediumId: unknown;
  hasLiveItem: boolean;
  popularity: unknown;
};

export type ClipIndexInput = {
  idText: string;
  title: unknown;
  sharableStatusId: unknown;
  hasItem: boolean;
  publicVisible: boolean;
  mediumId: unknown;
  popularity: unknown;
};

export type PlaylistIndexInput = {
  idText: string;
  title: unknown;
  sharableStatusId: unknown;
  mediumId: unknown;
  popularity: unknown;
};

export type AccountIndexInput = {
  idText: string;
  sharableStatusId: unknown;
  displayName: unknown;
  popularity: unknown;
};

export type PersonIndexInput = {
  idText: string;
  displayName: unknown;
  itemAppearanceCount: unknown;
  channelCastCount: unknown;
  popularity: unknown;
};
