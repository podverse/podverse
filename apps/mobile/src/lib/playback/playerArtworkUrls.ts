import {
  ARTWORK_LIST_SIZE_FIND_TARGET,
  buildMediaPlayerArtworkImageCandidates,
  getMediaPlayerArtworkSources,
  resolveActiveChapterImageUrl,
  shouldUseChapterArtwork,
} from '@podverse/helpers';
import type { AddByRSSResourceData, DTOItemChapter } from '@podverse/helpers/dto';
import type { PlaybackTarget } from '@podverse/playback-core';

import { addByRssPlaybackMediaId } from '../addByRss/resourceData';

export type PlayerArtworkRole = 'list' | 'hero';

type ArtworkImages = AddByRSSResourceData['item_images'];

const listSize = {
  artworkRole: 'list' as const,
  imageSizeComparison: 'lesser' as const,
  imageSizeTarget: ARTWORK_LIST_SIZE_FIND_TARGET,
};

const heroSize = {
  artworkRole: 'hero' as const,
  imageSizeComparison: 'greater' as const,
  imageSizeTarget: 'largest' as const,
};

/** Episode image, then show image. A chapter image leads when `includeChapterImage` is set. */
export const playerArtworkUrlList = ({
  channelImages,
  chapterImageUrl,
  includeChapterImage,
  itemImages,
  role,
}: {
  channelImages: ArtworkImages;
  chapterImageUrl?: string | null;
  includeChapterImage: boolean;
  itemImages: ArtworkImages;
  role: PlayerArtworkRole;
}): string[] => {
  const size = role === 'list' ? listSize : heroSize;
  return buildMediaPlayerArtworkImageCandidates({
    channelImages,
    chapterImageUrl,
    includeChapterImage,
    itemImages,
    ...size,
  });
};

/** First URL `playerArtworkUrlList` would try, with no chapter image. */
export const firstPlayerArtworkUrl = (
  itemImages: ArtworkImages,
  channelImages: ArtworkImages,
  role: PlayerArtworkRole
): string | null =>
  playerArtworkUrlList({
    channelImages,
    includeChapterImage: false,
    itemImages,
    role,
  })[0] ?? null;

const sourcesFromTarget = (target: PlaybackTarget) => {
  if (target.kind === 'add-by-rss') {
    return getMediaPlayerArtworkSources({
      mpAddByRSSResourceData: target.resourceData,
      mpChannel: null,
      mpItem: null,
    });
  }
  if (target.kind === 'livestream') {
    return getMediaPlayerArtworkSources({
      mpAddByRSSResourceData: null,
      mpChannel: target.channel,
      mpItem: target.item ?? null,
    });
  }
  return getMediaPlayerArtworkSources({
    mpAddByRSSResourceData: null,
    mpChannel: target.channel,
    mpItem: target.item,
  });
};

/** URLs the mini player (`list`) or full player (`hero`) tries, chapter image first when it applies. */
export const playerArtworkUrlsForTarget = ({
  activeChapter,
  chapters,
  role,
  target,
}: {
  activeChapter: DTOItemChapter | null;
  chapters: readonly DTOItemChapter[];
  role: PlayerArtworkRole;
  target: PlaybackTarget;
}): string[] => {
  const sources = sourcesFromTarget(target);
  const includeChapterImage = shouldUseChapterArtwork({
    mpClip: target.kind === 'clip' ? target.clip : null,
    mpItemChapter: activeChapter,
    mpItemSoundbite: target.kind === 'soundbite' ? target.soundbite : null,
  });
  const chapterImageUrl = includeChapterImage
    ? resolveActiveChapterImageUrl(activeChapter, chapters)
    : null;
  return playerArtworkUrlList({
    channelImages: sources.channelImages,
    chapterImageUrl,
    includeChapterImage,
    itemImages: sources.itemImages,
    role,
  });
};

/** Changes when the playing episode, clip, or track changes, including two that share one image URL. */
export const playerArtworkRetryKey = (target: PlaybackTarget): string => {
  switch (target.kind) {
    case 'add-by-rss':
      return `add-by-rss:${addByRssPlaybackMediaId(target.resourceData)}`;
    case 'clip':
      return `clip:${target.clip.id_text}`;
    case 'soundbite':
      return `soundbite:${target.soundbite.id_text}`;
    case 'chapter':
      return `chapter:${target.chapter.id_text}`;
    case 'livestream':
      return `livestream:${target.item?.id_text ?? target.channel.id_text}`;
    case 'item-podcast':
    case 'item-video':
    case 'item-music':
      return `item:${target.item.id_text}`;
  }
};
