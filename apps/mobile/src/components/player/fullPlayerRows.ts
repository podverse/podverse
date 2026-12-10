import type { AddByRSSResourceData } from '@podverse/helpers';
import { MEDIA_JUMP_BACK_SECONDS, MEDIA_JUMP_FORWARD_SECONDS, MediumEnum } from '@podverse/helpers';
import type { DTOPlaybackResourceSummary } from '@podverse/helpers/accountPlaybackStream';
import type { PlaybackTarget } from '@podverse/playback-core';

import type { QueueMutationKind, QueueMutationMediaType } from '../../hooks/useQueueMutations';
import { isAddByRssLivestreamResourceData } from '../../lib/addByRss/resourceData';

export const FULL_PLAYER_JUMP_BACK_SECONDS = MEDIA_JUMP_BACK_SECONDS;
export const FULL_PLAYER_JUMP_FORWARD_SECONDS = MEDIA_JUMP_FORWARD_SECONDS;

export type FullPlayerQueueMutationTarget =
  | { idText: string; kind: QueueMutationKind; mediaType: QueueMutationMediaType }
  | { kind: 'add-by-rss'; medium: 'av' | 'music'; resourceData: AddByRSSResourceData };

export type FullPlayerAddToPlaylistTarget = {
  medium: 'av' | 'music';
} & (
  | {
      idText: string;
      kind: 'clip' | 'item' | 'soundbite';
    }
  | { kind: 'add-by-rss'; resourceData: AddByRSSResourceData }
);

const addToPlaylistMediumFromChannel = (target: PlaybackTarget): 'av' | 'music' => {
  if (target.kind === 'add-by-rss') {
    return target.resourceData.medium_id === MediumEnum.Music ? 'music' : 'av';
  }
  return target.channel.medium_id === MediumEnum.Music ? 'music' : 'av';
};

export const hasNextQueueItem = (
  manualUpcomingCount: number,
  autoUpcomingCount: number
): boolean => {
  return manualUpcomingCount > 0 || autoUpcomingCount > 0;
};

/**
 * `loadActive` returns now-playing + upcoming combined. The items *ahead* of the current row are
 * that list minus the now-playing entry. Read this before a skip so a stale UI count or a
 * server/local queue that another device emptied cannot advance into an empty session.
 */
export const upcomingManualCountFromCombined = (
  combinedLength: number,
  hasNowPlayingResource: boolean
): number => {
  return Math.max(0, combinedLength - (hasNowPlayingResource ? 1 : 0));
};

export const canAdvanceToNextQueueItem = (
  upcomingManualCount: number,
  hasAutoQueueNext: boolean
): boolean => {
  return hasNextQueueItem(upcomingManualCount, hasAutoQueueNext ? 1 : 0);
};

/** A user skip with nothing ahead must leave the current item playing. Natural complete may stop. */
export const shouldClearNowPlayingAfterAdvance = (
  transitionKind: 'complete' | 'skip',
  didStartNextItem: boolean
): boolean => {
  return transitionKind === 'complete' && !didStartNextItem;
};

/**
 * Full player dismisses when the session is gone and this screen is the one in front.
 * Make clip holds the item and stays mounted — do not dismiss that screen, and do not
 * `goBack()` from an unfocused full player (that would pop make clip).
 */
export const shouldDismissFullPlayerOnEmptySession = ({
  hasPlaybackSession,
  isAuthoringHold,
  isFocused,
}: {
  hasPlaybackSession: boolean;
  isAuthoringHold: boolean;
  isFocused: boolean;
}): boolean => {
  return isFocused && !isAuthoringHold && !hasPlaybackSession;
};

export const resolveAddToPlaylistTarget = (
  target: PlaybackTarget | null
): FullPlayerAddToPlaylistTarget | null => {
  if (target === null) {
    return null;
  }
  const medium = addToPlaylistMediumFromChannel(target);
  switch (target.kind) {
    case 'clip':
      return { idText: target.clip.id_text, kind: 'clip', medium };
    case 'soundbite':
      return { idText: target.soundbite.id_text, kind: 'soundbite', medium };
    case 'chapter':
    case 'item-podcast':
    case 'item-video':
    case 'item-music':
      return { idText: target.item.id_text, kind: 'item', medium };
    case 'livestream':
      return target.item !== null ? { idText: target.item.id_text, kind: 'item', medium } : null;
    case 'add-by-rss':
      return { kind: 'add-by-rss', medium, resourceData: target.resourceData };
  }
};

export const resolveRemoteAddToPlaylistTarget = (
  resource: DTOPlaybackResourceSummary,
  addByRssResourceData: AddByRSSResourceData | null
): FullPlayerAddToPlaylistTarget | null => {
  const medium = resource.medium === MediumEnum.Music ? 'music' : 'av';
  switch (resource.ref.kind) {
    case 'item':
      return { idText: resource.ref.item_id_text, kind: 'item', medium };
    case 'clip':
      return { idText: resource.ref.clip_id_text, kind: 'clip', medium };
    case 'soundbite':
      return { idText: resource.ref.item_soundbite_id_text, kind: 'soundbite', medium };
    case 'add_by_rss':
      return addByRssResourceData === null
        ? null
        : { kind: 'add-by-rss', medium, resourceData: addByRssResourceData };
  }
};

export const resolveQueueMutationTarget = (
  target: PlaybackTarget | null
): FullPlayerQueueMutationTarget | null => {
  if (target === null) {
    return null;
  }
  switch (target.kind) {
    case 'clip':
      return { idText: target.clip.id_text, kind: 'clip', mediaType: 'clips' };
    case 'item-music':
      return { idText: target.item.id_text, kind: 'item', mediaType: 'tracks' };
    case 'soundbite':
    case 'chapter':
    case 'item-podcast':
    case 'item-video':
      return { idText: target.item.id_text, kind: 'item', mediaType: 'episodes' };
    case 'livestream':
      return target.item !== null
        ? { idText: target.item.id_text, kind: 'item', mediaType: 'episodes' }
        : null;
    case 'add-by-rss':
      return isAddByRssLivestreamResourceData(target.resourceData)
        ? null
        : {
            kind: 'add-by-rss',
            medium: addToPlaylistMediumFromChannel(target),
            resourceData: target.resourceData,
          };
  }
};
