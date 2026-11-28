import type { DTOChannel } from '@podverse/helpers';
import { buildDTOChannelImageLoadCandidates } from '@podverse/helpers';

import { IMAGES } from '../../constants/images';
import { ROUTES } from '../../constants/routes';
import type { AlbumListItem } from '../Common/Artist/Album/types';
import type { ArtistListItem } from '../Common/Artist/types';
import type { PodcastListItem } from '../Common/Podcast/types';

export function toCorePodcastListItem(channel: DTOChannel): PodcastListItem {
  return {
    id: String(channel.id),
    title: channel.title ?? '',
    imageCandidates: buildDTOChannelImageLoadCandidates(
      channel.channel_images,
      IMAGES.LIST.PODCASTS.SIZE_FIND_TARGET,
      'lesser'
    ),
    href: `${ROUTES.PODCAST}/${channel.id_text}`,
    lastPubDate: channel.channel_about?.last_pub_date ?? null,
  };
}

export function toCoreArtistListItem(channel: DTOChannel): ArtistListItem {
  return {
    id: String(channel.id),
    title: channel.title ?? '',
    imageCandidates: buildDTOChannelImageLoadCandidates(
      channel.channel_images,
      IMAGES.LIST.PODCASTS.SIZE_FIND_TARGET,
      'lesser'
    ),
    href: `${ROUTES.ARTIST}/${channel.id_text}`,
    lastPubDate: channel.channel_about?.last_pub_date ?? null,
    showSubtitle: Boolean(channel.channel_about?.last_pub_date),
  };
}

export function toCoreAlbumListItem(channel: DTOChannel): AlbumListItem {
  return {
    id: String(channel.id),
    title: channel.title ?? '',
    imageCandidates: buildDTOChannelImageLoadCandidates(
      channel.channel_images,
      IMAGES.LIST.PODCASTS.SIZE_FIND_TARGET,
      'lesser'
    ),
    href: `${ROUTES.ALBUM}/${channel.id_text}`,
    subtitle: channel.channel_about?.author ?? null,
  };
}
