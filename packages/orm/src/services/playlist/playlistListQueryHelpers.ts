import { normalizePlaylistTagName } from '@podverse/helpers';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function foldedPlaylistTagName(tagName: string | null): string | null {
  if (tagName === null) {
    return null;
  }
  const normalized = normalizePlaylistTagName(tagName);
  if (!normalized.ok) {
    return null;
  }
  return normalized.name;
}

export function playlistSortDirection(value: unknown, unsupportedMessage: string): 'ASC' | 'DESC' {
  if (value === 'ASC' || value === 'asc' || value === 1) {
    return 'ASC';
  }
  if (value === 'DESC' || value === 'desc' || value === -1) {
    return 'DESC';
  }
  if (isRecord(value)) {
    const direction = value.direction;
    if (direction === 'ASC' || direction === 'asc' || direction === 1) {
      return 'ASC';
    }
    if (direction === 'DESC' || direction === 'desc' || direction === -1) {
      return 'DESC';
    }
  }
  throw new Error(unsupportedMessage);
}

/**
 * Non-negative integer, or a string of digits. `Number` is applied as written; no safe-integer
 * check.
 */
export function playlistRawIntegerId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value)) {
    return value;
  }
  if (typeof value === 'string' && /^[0-9]+$/.test(value)) {
    return Number(value);
  }
  return null;
}
