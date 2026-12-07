import type {
  DTOChannel,
  DTOClip,
  DTOItem,
  DTOItemChapter,
  DTOItemSoundbite,
} from '@podverse/helpers/dto';
import { MediumEnum } from '@podverse/helpers/medium';
import type { MusicItemPlaybackIntent, PlaybackTarget } from '@podverse/playback-core';

import type { MediaEngineSource } from '../../../modules/podverse-media-engine';
import type { MoveNowPlayingToHistoryTarget } from '../../data';
import {
  addByRssPlaybackMediaId,
  isAddByRssLivestreamResourceData,
} from '../addByRss/resourceData';
import { resolveEngineAudioProfile } from './engineAudioProfile';
import { mediaEngineSourceMetaFromTarget } from './mediaEngineSourceMeta';

/**
 * Build the `PlaybackTarget` for an item by medium (audio-first). Mirrors playback-core
 * `playbackTargetFromStandardLoad`, but reimplemented here so mobile imports `MediumEnum` from the
 * mobile-safe `@podverse/helpers/medium` subpath instead of the Node-heavy helpers barrel.
 */
export function buildItemPlaybackTarget(
  item: DTOItem,
  channel: DTOChannel,
  musicIntent: MusicItemPlaybackIntent
): PlaybackTarget {
  if (channel.medium_id === MediumEnum.Music) {
    return { channel, intent: musicIntent, item, kind: 'item-music' };
  }
  if (channel.medium_id === MediumEnum.Video) {
    return { channel, item, kind: 'item-video' };
  }
  return { channel, item, kind: 'item-podcast' };
}

export type ItemPlaybackStart = {
  target: PlaybackTarget;
  explicitPlaybackSeconds?: number;
  mediaFileDurationHintSeconds?: number;
};

/**
 * A Podcasting 2.0 live item has no file position. Playback uses the livestream target so
 * load policy starts at the live edge, and resume seconds plus a file-duration hint are omitted.
 */
export function resolveItemPlaybackStart(params: {
  item: DTOItem;
  channel: DTOChannel;
  intent: MusicItemPlaybackIntent;
  explicitPlaybackSeconds?: number;
  mediaFileDurationHintSeconds?: number;
}): ItemPlaybackStart {
  if (params.item.live_item !== null && params.item.live_item !== undefined) {
    return {
      target: { channel: params.channel, item: params.item, kind: 'livestream' },
    };
  }

  const start: ItemPlaybackStart = {
    target: buildItemPlaybackTarget(params.item, params.channel, params.intent),
  };
  if (params.explicitPlaybackSeconds !== undefined) {
    start.explicitPlaybackSeconds = params.explicitPlaybackSeconds;
  }
  if (params.mediaFileDurationHintSeconds !== undefined) {
    start.mediaFileDurationHintSeconds = params.mediaFileDurationHintSeconds;
  }
  return start;
}

/**
 * Source for a native reload of the current item. Carries the same now-playing meta a play
 * load sends, so the engine keeps the title, artwork, and identity across the swap. A
 * livestream omits a start seek so the engine stays on the live edge instead of restoring a
 * file position.
 */
export function playbackReloadSource(
  target: PlaybackTarget | null,
  url: string,
  positionSeconds: number
): MediaEngineSource {
  const audioProfile = resolveEngineAudioProfile(target);
  const meta = target === null ? null : mediaEngineSourceMetaFromTarget(target, 'js');
  const metaFields = meta === null ? {} : { meta };
  if (target?.kind === 'livestream') {
    return { audioProfile, ...metaFields, url };
  }
  return { audioProfile, initialSeekSeconds: positionSeconds, ...metaFields, url };
}

export function buildClipPlaybackTarget(
  clip: DTOClip,
  item: DTOItem,
  channel: DTOChannel
): PlaybackTarget {
  return { channel, clip, item, kind: 'clip' };
}

export function buildSoundbitePlaybackTarget(
  soundbite: DTOItemSoundbite,
  item: DTOItem,
  channel: DTOChannel
): PlaybackTarget {
  return { channel, item, kind: 'soundbite', soundbite };
}

export function buildChapterPlaybackTarget(
  chapter: DTOItemChapter,
  item: DTOItem,
  channel: DTOChannel
): PlaybackTarget {
  return { channel, chapter, item, kind: 'chapter' };
}

/**
 * Map a playing target to the move-to-history target used on ended/skip. Chapters and item kinds
 * move the underlying item; an Add by RSS episode moves by its resource data. Livestreams, Add by
 * RSS livestreams included, do not participate in the server queue lifecycle, so they return `null`.
 */
export function playbackTargetToHistoryTarget(
  target: PlaybackTarget,
  playbackPositionSeconds: number
): MoveNowPlayingToHistoryTarget | null {
  const playbackPosition = String(Math.max(0, Math.floor(playbackPositionSeconds)));
  switch (target.kind) {
    case 'clip':
      return { completed: true, idText: target.clip.id_text, kind: 'clip', playbackPosition };
    case 'soundbite':
      return {
        completed: true,
        idText: target.soundbite.id_text,
        kind: 'soundbite',
        playbackPosition,
      };
    case 'chapter':
    case 'item-podcast':
    case 'item-video':
    case 'item-music':
      return { completed: true, idText: target.item.id_text, kind: 'item', playbackPosition };
    case 'add-by-rss':
      if (isAddByRssLivestreamResourceData(target.resourceData)) {
        return null;
      }
      return {
        completed: true,
        kind: 'add_by_rss',
        playbackPosition,
        resourceData: target.resourceData,
      };
    case 'livestream':
      return null;
  }
}

/**
 * Stable id for matching a list row to the active playback target (episode/item, clip, soundbite,
 * chapter). Prefixed home-feed ids (`item-` / `clip-` / `soundbite-`) should be normalized with
 * `normalizeHomeFeedPlaybackMediaId` before comparison. An Add by RSS target uses
 * `addByRssPlaybackMediaId`, the same value the engine source records as `meta.idText`. For a
 * chapter this is the chapter id, while the engine names the item it loaded, so compare engine
 * ids with `engineSourceMatchesTarget` instead.
 */
export function playbackTargetRowMediaId(target: PlaybackTarget): string | null {
  switch (target.kind) {
    case 'clip':
      return target.clip.id_text;
    case 'soundbite':
      return target.soundbite.id_text;
    case 'chapter':
      return target.chapter.id_text;
    case 'item-podcast':
    case 'item-video':
    case 'item-music':
      return target.item.id_text;
    case 'add-by-rss':
      return addByRssPlaybackMediaId(target.resourceData);
    case 'livestream':
      return target.item?.id_text ?? target.channel.id_text;
  }
}

/**
 * Strip home-feed / playlist row prefixes so a row id can be compared to `playbackTargetRowMediaId`.
 */
export function normalizeHomeFeedPlaybackMediaId(rowId: string): string {
  if (rowId.startsWith('clip-')) {
    return rowId.slice('clip-'.length);
  }
  if (rowId.startsWith('item-')) {
    return rowId.slice('item-'.length);
  }
  if (rowId.startsWith('soundbite-')) {
    return rowId.slice('soundbite-'.length);
  }
  return rowId;
}
