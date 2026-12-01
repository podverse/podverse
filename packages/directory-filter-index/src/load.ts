import type { DirectoryFilterNote } from '@podverse/orm';
import { AppDataSourceRead, AppDataSourceReadWrite } from '@podverse/orm';

import {
  accountDirectoryDocument,
  channelDirectoryDocument,
  clipDirectoryDocument,
  itemDirectoryDocument,
  personDirectoryDocument,
  playlistDirectoryDocument,
} from './inclusion.js';
import type {
  AccountIndexInput,
  ChannelIndexInput,
  ClipIndexInput,
  DirectoryFilterIndexUid,
  DirectoryFilterReconcilePage,
  DirectoryFilterSyncChange,
  ItemIndexInput,
  PersonIndexInput,
  PlaylistIndexInput,
} from './types.js';

type SqlSourceName = 'read' | 'read_write';

const CHANNEL_COLUMNS = `
  channel.id_text AS id_text,
  channel.title AS title,
  channel.medium_id AS medium_id,
  (channel_about.channel_id IS NOT NULL) AS has_about,
  COALESCE(feed_policy.public_visible, false) AS public_visible,
  popularity.all_time_count AS popularity
`;

const CHANNEL_JOINS = `
  FROM channel
  LEFT JOIN channel_about ON channel_about.channel_id = channel.id
  LEFT JOIN feed_policy ON feed_policy.feed_id = channel.feed_id
  LEFT JOIN stats_popularity_channel popularity ON popularity.channel_id = channel.id
`;

const ITEM_COLUMNS = `
  item.id_text AS id_text,
  item.title AS title,
  item.item_flag_status_id AS item_flag_status_id,
  channel.medium_id AS medium_id,
  (channel_about.channel_id IS NOT NULL) AS has_about,
  COALESCE(feed_policy.public_visible, false) AS public_visible,
  EXISTS (SELECT 1 FROM live_item WHERE live_item.item_id = item.id) AS has_live_item,
  popularity.all_time_count AS popularity
`;

const ITEM_JOINS = `
  FROM item
  INNER JOIN channel ON channel.id = item.channel_id
  LEFT JOIN channel_about ON channel_about.channel_id = channel.id
  LEFT JOIN feed_policy ON feed_policy.feed_id = channel.feed_id
  LEFT JOIN stats_popularity_item popularity ON popularity.item_id = item.id
`;

const CLIP_COLUMNS = `
  clip.id_text AS id_text,
  clip.title AS title,
  clip.sharable_status_id AS sharable_status_id,
  (item.id IS NOT NULL) AS has_item,
  channel.medium_id AS medium_id,
  COALESCE(feed_policy.public_visible, false) AS public_visible,
  popularity.all_time_count AS popularity
`;

const CLIP_JOINS = `
  FROM clip
  LEFT JOIN item ON item.id = clip.item_id
  LEFT JOIN channel ON channel.id = item.channel_id
  LEFT JOIN feed_policy ON feed_policy.feed_id = channel.feed_id
  LEFT JOIN stats_popularity_clip popularity ON popularity.clip_id = clip.id
`;

const PLAYLIST_COLUMNS = `
  playlist.id_text AS id_text,
  playlist.title AS title,
  playlist.sharable_status_id AS sharable_status_id,
  playlist.medium_id AS medium_id,
  popularity.all_time_count AS popularity
`;

const PLAYLIST_JOINS = `
  FROM playlist
  LEFT JOIN stats_popularity_playlist popularity ON popularity.playlist_id = playlist.id
`;

const ACCOUNT_COLUMNS = `
  account.id_text AS id_text,
  account.sharable_status_id AS sharable_status_id,
  account_profile.display_name AS display_name,
  popularity.all_time_count AS popularity
`;

const ACCOUNT_JOINS = `
  FROM account
  LEFT JOIN account_profile ON account_profile.account_id = account.id
  LEFT JOIN stats_popularity_account popularity ON popularity.account_id = account.id
`;

const PERSON_COLUMNS = `
  person.id_text AS id_text,
  person.display_name AS display_name,
  person.item_appearance_count AS item_appearance_count,
  person.channel_cast_count AS channel_cast_count,
  popularity.all_time_count AS popularity
`;

const PERSON_JOINS = `
  FROM person
  LEFT JOIN stats_popularity_person popularity ON popularity.person_id = person.id
`;

function sqlSource(name: SqlSourceName) {
  return name === 'read' ? AppDataSourceRead : AppDataSourceReadWrite;
}

function rowObject(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  return Object.fromEntries(Object.entries(value));
}

function integerOrNull(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value) && Number.isSafeInteger(value)) {
    return value;
  }
  if (typeof value === 'string' && /^-?\d+$/.test(value)) {
    const parsed = Number(value);
    if (Number.isSafeInteger(parsed)) {
      return parsed;
    }
  }
  return null;
}

function isTrue(value: unknown): boolean {
  return value === true;
}

function textId(value: unknown): string | null {
  if (typeof value !== 'string' || value === '') {
    return null;
  }
  return value;
}

function positiveId(value: string): number | null {
  if (!/^\d+$/.test(value)) {
    return null;
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

async function queryRows(
  source: SqlSourceName,
  sql: string,
  params: ReadonlyArray<string | number>
): Promise<Record<string, unknown>[]> {
  const result: unknown = await sqlSource(source).manager.query(sql, [...params]);
  if (!Array.isArray(result)) {
    return [];
  }
  return result.flatMap((row) => {
    const record = rowObject(row);
    return record === null ? [] : [record];
  });
}

function change(
  indexUid: DirectoryFilterIndexUid,
  upserts: DirectoryFilterSyncChange['upserts'],
  deletes: string[],
  wait: boolean
): DirectoryFilterSyncChange | null {
  if (upserts.length === 0 && deletes.length === 0) {
    return null;
  }
  return { indexUid, upserts, deletes, wait };
}

function pushChange(
  changes: DirectoryFilterSyncChange[],
  next: DirectoryFilterSyncChange | null
): void {
  if (next !== null) {
    changes.push(next);
  }
}

function channelInput(row: Record<string, unknown>): ChannelIndexInput | null {
  const idText = textId(row.id_text);
  if (idText === null) {
    return null;
  }
  return {
    idText,
    title: row.title,
    hasAbout: isTrue(row.has_about),
    publicVisible: isTrue(row.public_visible),
    mediumId: row.medium_id,
    popularity: row.popularity,
  };
}

function itemInput(row: Record<string, unknown>): ItemIndexInput | null {
  const idText = textId(row.id_text);
  if (idText === null) {
    return null;
  }
  return {
    idText,
    title: row.title,
    flagStatusId: row.item_flag_status_id,
    hasAbout: isTrue(row.has_about),
    publicVisible: isTrue(row.public_visible),
    mediumId: row.medium_id,
    hasLiveItem: isTrue(row.has_live_item),
    popularity: row.popularity,
  };
}

function clipInput(row: Record<string, unknown>): ClipIndexInput | null {
  const idText = textId(row.id_text);
  if (idText === null) {
    return null;
  }
  return {
    idText,
    title: row.title,
    sharableStatusId: row.sharable_status_id,
    hasItem: isTrue(row.has_item),
    publicVisible: isTrue(row.public_visible),
    mediumId: row.medium_id,
    popularity: row.popularity,
  };
}

function playlistInput(row: Record<string, unknown>): PlaylistIndexInput | null {
  const idText = textId(row.id_text);
  if (idText === null) {
    return null;
  }
  return {
    idText,
    title: row.title,
    sharableStatusId: row.sharable_status_id,
    mediumId: row.medium_id,
    popularity: row.popularity,
  };
}

function accountInput(row: Record<string, unknown>): AccountIndexInput | null {
  const idText = textId(row.id_text);
  if (idText === null) {
    return null;
  }
  return {
    idText,
    sharableStatusId: row.sharable_status_id,
    displayName: row.display_name,
    popularity: row.popularity,
  };
}

function personInput(row: Record<string, unknown>): PersonIndexInput | null {
  const idText = textId(row.id_text);
  if (idText === null) {
    return null;
  }
  return {
    idText,
    displayName: row.display_name,
    itemAppearanceCount: row.item_appearance_count,
    channelCastCount: row.channel_cast_count,
    popularity: row.popularity,
  };
}

function splitRows<T extends { idText: string }>(
  rows: Record<string, unknown>[],
  toInput: (row: Record<string, unknown>) => T | null,
  toDocument: (input: T) => DirectoryFilterSyncChange['upserts'][number] | null
): { upserts: DirectoryFilterSyncChange['upserts']; deletes: string[] } {
  const upserts: DirectoryFilterSyncChange['upserts'] = [];
  const deletes: string[] = [];
  for (const row of rows) {
    const input = toInput(row);
    if (input === null) {
      continue;
    }
    const document = toDocument(input);
    if (document === null) {
      deletes.push(input.idText);
    } else {
      upserts.push(document);
    }
  }
  return { upserts, deletes };
}

function deleteChange(note: DirectoryFilterNote): DirectoryFilterSyncChange | null {
  if (note.id === '') {
    return null;
  }
  switch (note.kind) {
    case 'item':
      return change('directory-items', [], [note.id], note.wait);
    case 'clip':
      return change('directory-clips', [], [note.id], note.wait);
    case 'playlist':
      return change('directory-playlists', [], [note.id], note.wait);
    case 'account':
      return change('directory-accounts', [], [note.id], note.wait);
    case 'feed':
    case 'person':
      // These notes name a numeric row id. The document id is the row's id_text, which a
      // sync re-reads. A delete for these kinds has no document id to send.
      return null;
    default: {
      const unexpected: never = note.kind;
      throw new Error(`Unhandled directory filter note ${String(unexpected)}`);
    }
  }
}

async function loadFeed(
  note: DirectoryFilterNote,
  source: SqlSourceName
): Promise<DirectoryFilterSyncChange[]> {
  const feedId = positiveId(note.id);
  if (feedId === null) {
    return [];
  }
  const [channels, items, clips] = await Promise.all([
    queryRows(source, `SELECT ${CHANNEL_COLUMNS} ${CHANNEL_JOINS} WHERE channel.feed_id = $1`, [
      feedId,
    ]),
    queryRows(
      source,
      `SELECT ${ITEM_COLUMNS} ${ITEM_JOINS} WHERE channel.feed_id = $1 ORDER BY item.id ASC`,
      [feedId]
    ),
    queryRows(
      source,
      `SELECT ${CLIP_COLUMNS} ${CLIP_JOINS}
       WHERE channel.feed_id = $1 AND item.id IS NOT NULL
       ORDER BY clip.id ASC`,
      [feedId]
    ),
  ]);
  const changes: DirectoryFilterSyncChange[] = [];
  const channelSplit = splitRows(channels, channelInput, channelDirectoryDocument);
  const itemSplit = splitRows(items, itemInput, itemDirectoryDocument);
  const clipSplit = splitRows(clips, clipInput, clipDirectoryDocument);
  pushChange(
    changes,
    change('directory-channels', channelSplit.upserts, channelSplit.deletes, note.wait)
  );
  pushChange(changes, change('directory-items', itemSplit.upserts, itemSplit.deletes, note.wait));
  pushChange(changes, change('directory-clips', clipSplit.upserts, clipSplit.deletes, note.wait));
  return changes;
}

async function loadOne(
  source: SqlSourceName,
  sql: string,
  params: ReadonlyArray<string | number>
): Promise<Record<string, unknown> | null> {
  const rows = await queryRows(source, sql, params);
  return rows[0] ?? null;
}

async function loadClip(
  note: DirectoryFilterNote,
  source: SqlSourceName
): Promise<DirectoryFilterSyncChange[]> {
  const row = await loadOne(
    source,
    `SELECT ${CLIP_COLUMNS} ${CLIP_JOINS} WHERE clip.id_text = $1`,
    [note.id]
  );
  if (row === null) {
    return missingDocument('directory-clips', note);
  }
  const split = splitRows([row], clipInput, clipDirectoryDocument);
  const next = change('directory-clips', split.upserts, split.deletes, note.wait);
  return next === null ? [] : [next];
}

async function loadPlaylist(
  note: DirectoryFilterNote,
  source: SqlSourceName
): Promise<DirectoryFilterSyncChange[]> {
  const row = await loadOne(
    source,
    `SELECT ${PLAYLIST_COLUMNS} ${PLAYLIST_JOINS} WHERE playlist.id_text = $1`,
    [note.id]
  );
  if (row === null) {
    return missingDocument('directory-playlists', note);
  }
  const split = splitRows([row], playlistInput, playlistDirectoryDocument);
  const next = change('directory-playlists', split.upserts, split.deletes, note.wait);
  return next === null ? [] : [next];
}

async function loadAccount(
  note: DirectoryFilterNote,
  source: SqlSourceName
): Promise<DirectoryFilterSyncChange[]> {
  const row = await loadOne(
    source,
    `SELECT ${ACCOUNT_COLUMNS} ${ACCOUNT_JOINS} WHERE account.id_text = $1`,
    [note.id]
  );
  if (row === null) {
    return missingDocument('directory-accounts', note);
  }
  const split = splitRows([row], accountInput, accountDirectoryDocument);
  const next = change('directory-accounts', split.upserts, split.deletes, note.wait);
  return next === null ? [] : [next];
}

async function loadPerson(
  note: DirectoryFilterNote,
  source: SqlSourceName
): Promise<DirectoryFilterSyncChange[]> {
  const personId = positiveId(note.id);
  if (personId === null) {
    return [];
  }
  const row = await loadOne(
    source,
    `SELECT ${PERSON_COLUMNS} ${PERSON_JOINS} WHERE person.id = $1`,
    [personId]
  );
  if (row === null) {
    return [];
  }
  const split = splitRows([row], personInput, personDirectoryDocument);
  const next = change('directory-people', split.upserts, split.deletes, note.wait);
  return next === null ? [] : [next];
}

function missingDocument(
  indexUid: DirectoryFilterIndexUid,
  note: DirectoryFilterNote
): DirectoryFilterSyncChange[] {
  const next = change(indexUid, [], [note.id], note.wait);
  return next === null ? [] : [next];
}

async function changesForNote(
  note: DirectoryFilterNote,
  source: SqlSourceName
): Promise<DirectoryFilterSyncChange[]> {
  if (note.op === 'delete') {
    const next = deleteChange(note);
    return next === null ? [] : [next];
  }
  switch (note.kind) {
    case 'feed':
      return loadFeed(note, source);
    case 'item':
      return [];
    case 'clip':
      return loadClip(note, source);
    case 'playlist':
      return loadPlaylist(note, source);
    case 'account':
      return loadAccount(note, source);
    case 'person':
      return loadPerson(note, source);
    default: {
      const unexpected: never = note.kind;
      throw new Error(`Unhandled directory filter note ${String(unexpected)}`);
    }
  }
}

export async function loadDirectoryFilterSync(
  notes: readonly DirectoryFilterNote[]
): Promise<DirectoryFilterSyncChange[]> {
  const changes: DirectoryFilterSyncChange[] = [];
  for (const note of notes) {
    const next = await changesForNote(note, 'read_write');
    changes.push(...next);
  }
  return changes;
}

function pageSql(indexUid: DirectoryFilterIndexUid): string {
  switch (indexUid) {
    case 'directory-channels':
      return `SELECT channel.id AS id, ${CHANNEL_COLUMNS} ${CHANNEL_JOINS}
        WHERE channel.id > $1 ORDER BY channel.id ASC LIMIT $2`;
    case 'directory-items':
      return `SELECT item.id AS id, ${ITEM_COLUMNS} ${ITEM_JOINS}
        WHERE item.id > $1 ORDER BY item.id ASC LIMIT $2`;
    case 'directory-clips':
      return `SELECT clip.id AS id, ${CLIP_COLUMNS} ${CLIP_JOINS}
        WHERE clip.id > $1 ORDER BY clip.id ASC LIMIT $2`;
    case 'directory-playlists':
      return `SELECT playlist.id AS id, ${PLAYLIST_COLUMNS} ${PLAYLIST_JOINS}
        WHERE playlist.id > $1 ORDER BY playlist.id ASC LIMIT $2`;
    case 'directory-accounts':
      return `SELECT account.id AS id, ${ACCOUNT_COLUMNS} ${ACCOUNT_JOINS}
        WHERE account.id > $1 ORDER BY account.id ASC LIMIT $2`;
    case 'directory-people':
      return `SELECT person.id AS id, ${PERSON_COLUMNS} ${PERSON_JOINS}
        WHERE person.id > $1 ORDER BY person.id ASC LIMIT $2`;
    default: {
      const unexpected: never = indexUid;
      throw new Error(`Unhandled directory filter index ${String(unexpected)}`);
    }
  }
}

function pageSplit(
  indexUid: DirectoryFilterIndexUid,
  rows: Record<string, unknown>[]
): { upserts: DirectoryFilterSyncChange['upserts']; deletes: string[] } {
  switch (indexUid) {
    case 'directory-channels':
      return splitRows(rows, channelInput, channelDirectoryDocument);
    case 'directory-items':
      return splitRows(rows, itemInput, itemDirectoryDocument);
    case 'directory-clips':
      return splitRows(rows, clipInput, clipDirectoryDocument);
    case 'directory-playlists':
      return splitRows(rows, playlistInput, playlistDirectoryDocument);
    case 'directory-accounts':
      return splitRows(rows, accountInput, accountDirectoryDocument);
    case 'directory-people':
      return splitRows(rows, personInput, personDirectoryDocument);
    default: {
      const unexpected: never = indexUid;
      throw new Error(`Unhandled directory filter index ${String(unexpected)}`);
    }
  }
}

export async function readDirectoryFilterReconcilePage(
  indexUid: DirectoryFilterIndexUid,
  afterId: number,
  limit: number
): Promise<DirectoryFilterReconcilePage> {
  const rows = await queryRows('read', pageSql(indexUid), [afterId, limit]);
  let lastId: number | null = null;
  for (const row of rows) {
    const id = integerOrNull(row.id);
    if (id !== null) {
      lastId = id;
    }
  }
  const split = pageSplit(indexUid, rows);
  return {
    lastId,
    rowCount: rows.length,
    upserts: split.upserts,
    deletes: split.deletes,
  };
}
