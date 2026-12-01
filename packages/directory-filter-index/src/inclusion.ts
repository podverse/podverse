import type {
  DirectoryFilterDocument,
  DirectoryFilterDocumentValue,
} from '@podverse/directory-filter-engine';
import { SharableStatusEnum } from '@podverse/helpers';
import { ItemFlagStatusStatusEnum } from '@podverse/orm';

import type {
  AccountIndexInput,
  ChannelIndexInput,
  ClipIndexInput,
  ItemIndexInput,
  PersonIndexInput,
  PlaylistIndexInput,
} from './types.js';
import { DIRECTORY_FILTER_TEXT_MAX } from './types.js';

function countOrZero(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    const parsed = Number(value);
    if (Number.isSafeInteger(parsed)) {
      return parsed;
    }
  }
  return 0;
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

function searchText(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed === '') {
    return null;
  }
  if (trimmed.length > DIRECTORY_FILTER_TEXT_MAX) {
    return trimmed.slice(0, DIRECTORY_FILTER_TEXT_MAX);
  }
  return trimmed;
}

function isPublic(value: unknown): boolean {
  return integerOrNull(value) === SharableStatusEnum.Public;
}

function directoryDocument(
  id: string,
  text: string,
  popularity: unknown,
  fields: { mediumId?: number | null; live?: boolean }
): DirectoryFilterDocument {
  const values: Record<string, DirectoryFilterDocumentValue> = {
    text,
    popularity: countOrZero(popularity),
  };
  if (typeof fields.mediumId === 'number') {
    values.mediumId = fields.mediumId;
  }
  if (typeof fields.live === 'boolean') {
    values.live = fields.live;
  }
  return { id, values };
}

export function channelDirectoryDocument(input: ChannelIndexInput): DirectoryFilterDocument | null {
  const text = searchText(input.title);
  const mediumId = integerOrNull(input.mediumId);
  if (!input.hasAbout || !input.publicVisible || text === null || mediumId === null) {
    return null;
  }
  return directoryDocument(input.idText, text, input.popularity, { mediumId });
}

export function itemDirectoryDocument(input: ItemIndexInput): DirectoryFilterDocument | null {
  const text = searchText(input.title);
  const mediumId = integerOrNull(input.mediumId);
  if (
    integerOrNull(input.flagStatusId) !== ItemFlagStatusStatusEnum.Active ||
    !input.hasAbout ||
    !input.publicVisible ||
    text === null ||
    mediumId === null
  ) {
    return null;
  }
  return directoryDocument(input.idText, text, input.popularity, {
    mediumId,
    live: input.hasLiveItem,
  });
}

export function clipDirectoryDocument(input: ClipIndexInput): DirectoryFilterDocument | null {
  const text = searchText(input.title);
  const mediumId = integerOrNull(input.mediumId);
  if (
    !isPublic(input.sharableStatusId) ||
    !input.hasItem ||
    !input.publicVisible ||
    text === null ||
    mediumId === null
  ) {
    return null;
  }
  return directoryDocument(input.idText, text, input.popularity, { mediumId });
}

export function playlistDirectoryDocument(
  input: PlaylistIndexInput
): DirectoryFilterDocument | null {
  const text = searchText(input.title);
  if (!isPublic(input.sharableStatusId) || text === null) {
    return null;
  }
  if (input.mediumId === null || input.mediumId === undefined) {
    return directoryDocument(input.idText, text, input.popularity, {});
  }
  const mediumId = integerOrNull(input.mediumId);
  if (mediumId === null) {
    return null;
  }
  return directoryDocument(input.idText, text, input.popularity, { mediumId });
}

export function accountDirectoryDocument(input: AccountIndexInput): DirectoryFilterDocument | null {
  const text = searchText(input.displayName);
  if (!isPublic(input.sharableStatusId) || text === null) {
    return null;
  }
  return directoryDocument(input.idText, text, input.popularity, {});
}

export function personDirectoryDocument(input: PersonIndexInput): DirectoryFilterDocument | null {
  const text = searchText(input.displayName);
  const appearances = countOrZero(input.itemAppearanceCount);
  const cast = countOrZero(input.channelCastCount);
  if (text === null || (appearances <= 0 && cast <= 0)) {
    return null;
  }
  return directoryDocument(input.idText, text, input.popularity, {});
}
