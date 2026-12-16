import AsyncStorage from '@react-native-async-storage/async-storage';

import { isPlainObject } from '@podverse/helpers/guards';
import type { PlaybackTarget } from '@podverse/playback-core';

import {
  addByRssPlaybackMediaId,
  isAddByRssLivestreamResourceData,
} from '../addByRss/resourceData';

/**
 * Device-local now-playing snapshot for every user, signed in or not. Lives outside the
 * account queue / history system: cold start restores the last episode, clip, soundbite, or
 * Add by RSS item paused so the mini player returns without a network round-trip. Cleared when
 * that item finishes, and when a signed-in account that can sync the queue signs in. An account
 * that cannot sync the queue keeps the snapshot.
 *
 * The row stores the playback id, position, optional file duration, and `updated_at`. An Add by
 * RSS row stores the playback media id. The feed stays in SQLite. A livestream, directory or
 * Add by RSS, stores `is_live` at position 0 and no file duration.
 */
export const LAST_PLAYBACK_SNAPSHOT_VERSION = 1 as const;

/** Near-end window matching `clampNearEndSeconds` in `@podverse/playback-core`. */
const NEAR_END_SECONDS = 5;

// Mobile-only key (device storage is not shared with web).
const LAST_PLAYBACK_KEY = 'pv_mobile_last_playback';

export type LastPlaybackKind = 'item' | 'clip' | 'item_soundbite' | 'add_by_rss';

export type LastPlaybackSnapshotV1 = {
  v: typeof LAST_PLAYBACK_SNAPSHOT_VERSION;
  kind: LastPlaybackKind;
  id_text: string;
  playback_position_seconds: number;
  media_file_duration_seconds?: number;
  /** The item was playing as a livestream, so the stored position is 0. */
  is_live?: true;
  updated_at: string;
};

export type LastPlaybackSnapshot = LastPlaybackSnapshotV1;

export function parseLastPlaybackSnapshot(raw: string | null): LastPlaybackSnapshot | null {
  if (raw === null || raw === '') {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) {
      return null;
    }
    if (parsed.v !== 1) {
      return null;
    }
    if (
      parsed.kind !== 'item' &&
      parsed.kind !== 'clip' &&
      parsed.kind !== 'item_soundbite' &&
      parsed.kind !== 'add_by_rss'
    ) {
      return null;
    }
    if (typeof parsed.id_text !== 'string' || parsed.id_text.length === 0) {
      return null;
    }
    if (
      typeof parsed.playback_position_seconds !== 'number' ||
      !Number.isFinite(parsed.playback_position_seconds) ||
      parsed.playback_position_seconds < 0
    ) {
      return null;
    }
    if (parsed.media_file_duration_seconds !== undefined) {
      if (
        typeof parsed.media_file_duration_seconds !== 'number' ||
        !Number.isFinite(parsed.media_file_duration_seconds)
      ) {
        return null;
      }
    }
    if (parsed.is_live !== undefined && parsed.is_live !== true) {
      return null;
    }
    if (typeof parsed.updated_at !== 'string' || parsed.updated_at.length === 0) {
      return null;
    }
    return {
      id_text: parsed.id_text,
      kind: parsed.kind,
      playback_position_seconds: parsed.playback_position_seconds,
      updated_at: parsed.updated_at,
      v: LAST_PLAYBACK_SNAPSHOT_VERSION,
      ...(parsed.media_file_duration_seconds !== undefined
        ? { media_file_duration_seconds: parsed.media_file_duration_seconds }
        : {}),
      ...(parsed.is_live === true ? { is_live: true } : {}),
    };
  } catch {
    return null;
  }
}

export async function readLastPlaybackSnapshot(): Promise<LastPlaybackSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(LAST_PLAYBACK_KEY);
    return parseLastPlaybackSnapshot(raw);
  } catch {
    return null;
  }
}

export async function writeLastPlaybackSnapshot(snapshot: LastPlaybackSnapshotV1): Promise<void> {
  try {
    await AsyncStorage.setItem(LAST_PLAYBACK_KEY, JSON.stringify(snapshot));
  } catch {
    // Best-effort; a failed write only loses the restore convenience.
  }
}

export async function clearLastPlaybackSnapshot(): Promise<void> {
  try {
    await AsyncStorage.removeItem(LAST_PLAYBACK_KEY);
  } catch {
    // Best-effort.
  }
}

/**
 * Resolve the snapshot `kind` + `id_text` for a playback target. Clip and soundbite targets snapshot
 * their own id (so the restore reloads the bounded segment); item and chapter targets snapshot the
 * item. Add by RSS targets snapshot the playback media id. A livestream snapshots with `is_live`:
 * a directory livestream uses its item id, and an Add by RSS livestream uses that same media id.
 */
export function lastPlaybackIdentityFromTarget(
  target: PlaybackTarget
): { kind: LastPlaybackKind; id_text: string; is_live?: true } | null {
  switch (target.kind) {
    case 'clip':
      return { id_text: target.clip.id_text, kind: 'clip' };
    case 'soundbite':
      return { id_text: target.soundbite.id_text, kind: 'item_soundbite' };
    case 'chapter':
    case 'item-podcast':
    case 'item-video':
    case 'item-music':
      return { id_text: target.item.id_text, kind: 'item' };
    case 'add-by-rss': {
      const idText = addByRssPlaybackMediaId(target.resourceData);
      if (idText.length === 0) {
        return null;
      }
      if (isAddByRssLivestreamResourceData(target.resourceData)) {
        return { id_text: idText, is_live: true, kind: 'add_by_rss' };
      }
      return { id_text: idText, kind: 'add_by_rss' };
    }
    case 'livestream':
      if (target.item === null) {
        return null;
      }
      return { id_text: target.item.id_text, is_live: true, kind: 'item' };
  }
}

/**
 * Build a snapshot from the active target + position. A position inside the near-end window means
 * the item is finished, so there is nothing to resume — callers must clear storage instead of
 * writing a clamped `0` that would reload the finished item on the next cold start. A livestream,
 * directory or Add by RSS, records `is_live` at position 0 with no file duration, and a near-end
 * position does not finish it.
 */
export function lastPlaybackSnapshotFromTarget(
  target: PlaybackTarget,
  positionSeconds: number,
  durationSeconds: number | undefined
): LastPlaybackSnapshotV1 | 'finished' | null {
  const identity = lastPlaybackIdentityFromTarget(target);
  if (identity === null) {
    return null;
  }

  if (identity.is_live === true) {
    return {
      id_text: identity.id_text,
      is_live: true,
      kind: identity.kind,
      playback_position_seconds: 0,
      updated_at: new Date().toISOString(),
      v: LAST_PLAYBACK_SNAPSHOT_VERSION,
    };
  }

  const safePosition =
    Number.isFinite(positionSeconds) && positionSeconds > 0 ? positionSeconds : 0;
  const safeDuration =
    durationSeconds !== undefined && Number.isFinite(durationSeconds) && durationSeconds > 0
      ? durationSeconds
      : undefined;

  if (safeDuration !== undefined && safePosition >= safeDuration - NEAR_END_SECONDS) {
    return 'finished';
  }

  return {
    id_text: identity.id_text,
    kind: identity.kind,
    playback_position_seconds: safePosition,
    updated_at: new Date().toISOString(),
    v: LAST_PLAYBACK_SNAPSHOT_VERSION,
    ...(safeDuration !== undefined ? { media_file_duration_seconds: safeDuration } : {}),
  };
}
