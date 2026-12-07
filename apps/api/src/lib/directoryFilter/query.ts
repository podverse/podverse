import type { Response } from 'express';

import type {
  DirectoryFilterClause,
  DirectoryFilterEngine,
  DirectoryFilterSearchRequest,
} from '@podverse/directory-filter-engine';
import { browseDirectorySearchTerm } from '@podverse/helpers';

const DIRECTORY_FILTER_HIT_LIMIT = 100;
const DIRECTORY_FILTER_ID_MAX_LENGTH = 512;

export const DIRECTORY_FILTER_INDEX = {
  channels: 'directory-channels',
  items: 'directory-items',
  clips: 'directory-clips',
  playlists: 'directory-playlists',
  accounts: 'directory-accounts',
  people: 'directory-people',
} as const;

export type DirectoryFilterResolution =
  | { mode: 'list' }
  | { mode: 'column'; term: string }
  | { mode: 'hits'; ids: string[]; estimatedTotal: number }
  | { mode: 'error'; status: 400 | 503; message: string };

export function readDirectoryFilterTerm(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  return browseDirectorySearchTerm(value);
}

export function mediumIdClauses(mediumIds: number[] | null): DirectoryFilterClause[] {
  if (mediumIds === null || mediumIds.length === 0) {
    return [];
  }
  if (mediumIds.length === 1) {
    const value = mediumIds[0];
    if (value === undefined) {
      return [];
    }
    return [{ attribute: 'mediumId', op: 'eq', value }];
  }
  return [{ attribute: 'mediumId', op: 'in', value: mediumIds }];
}

export function liveClause(live: boolean): DirectoryFilterClause {
  return { attribute: 'live', op: 'eq', value: live };
}

export function sendDirectoryFilterError(
  res: Response,
  resolution: Extract<DirectoryFilterResolution, { mode: 'error' }>
): void {
  res.status(resolution.status).json({ message: resolution.message });
}

/**
 * No term keeps the caller's list. `column` uses one database column match. `off` and a failed
 * engine search return an error and never run that column match. `ok` keeps accepted hit ids in
 * hit order.
 */
export async function resolveDirectoryFilter(
  engine: DirectoryFilterEngine,
  args: {
    term: string | null;
    indexUid: string;
    filter: DirectoryFilterClause[];
    limit: number;
    offset: number;
  }
): Promise<DirectoryFilterResolution> {
  if (args.term === null) {
    return { mode: 'list' };
  }
  if (engine.mode === 'off') {
    return { mode: 'error', status: 400, message: 'Directory filter is off' };
  }
  if (engine.mode === 'column') {
    return { mode: 'column', term: args.term };
  }
  const request: DirectoryFilterSearchRequest = {
    indexUid: args.indexUid,
    query: args.term,
    limit: args.limit,
    offset: args.offset,
  };
  if (args.filter.length > 0) {
    request.filter = args.filter;
  }
  const result = await engine.search(request);
  if (result.status === 'ok') {
    return {
      mode: 'hits',
      ids: acceptedHitIds(result.hits.map((hit) => hit.id)),
      estimatedTotal: result.estimatedTotal,
    };
  }
  if (result.status === 'rejected') {
    return {
      mode: 'error',
      status: 400,
      message: 'Directory filter request was rejected',
    };
  }
  return {
    mode: 'error',
    status: 503,
    message: 'Directory filter is unavailable',
  };
}

function acceptedHitIds(ids: readonly string[]): string[] {
  const accepted: string[] = [];
  for (const id of ids) {
    if (accepted.length >= DIRECTORY_FILTER_HIT_LIMIT) {
      break;
    }
    if (isAcceptedHitId(id)) {
      accepted.push(id);
    }
  }
  return accepted;
}

function isAcceptedHitId(id: string): boolean {
  if (id.length < 1 || id.length > DIRECTORY_FILTER_ID_MAX_LENGTH) {
    return false;
  }
  for (const char of id) {
    const code = char.codePointAt(0);
    if (code === undefined || code < 0x20) {
      return false;
    }
  }
  return true;
}
