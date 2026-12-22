import type { Playlist } from '@podverse/orm';

import { accountToJson } from './accountApiSerialization.js';
import { resolveSharableStatusId } from './resolveSharableStatusId.js';

type PlaylistWireInput = {
  sharable_status_id?: number | null;
  sharable_status?: unknown;
  account?: Parameters<typeof accountToJson>[0];
  tags?: string[];
};

/** API wire shape for playlist responses (entity fields minus relation object). */
export type PlaylistApiJson = Omit<Playlist, 'sharable_status'>;

/**
 * Serializes playlist entities for API responses: canonical `sharable_status_id` only,
 * never nested `sharable_status` relation objects.
 */
export function playlistToJson<T extends PlaylistWireInput>(
  playlist: T
): Omit<T, 'sharable_status'> {
  const { sharable_status: _sharableStatus, ...result } = playlist;
  const sharableStatusId = resolveSharableStatusId(playlist);

  if (sharableStatusId !== undefined) {
    Object.assign(result, { sharable_status_id: sharableStatusId });
  }

  if (result.account !== null && result.account !== undefined) {
    Object.assign(result, { account: accountToJson(result.account) });
  }

  if (!Array.isArray(result.tags)) {
    Reflect.deleteProperty(result, 'tags');
  }

  return result;
}

export function playlistsToJson<T extends PlaylistWireInput>(
  playlists: T[]
): Array<Omit<T, 'sharable_status'>> {
  return playlists.map(playlistToJson);
}
