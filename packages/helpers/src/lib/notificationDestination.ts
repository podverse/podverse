import type { NotificationLinkMessageType } from './appRoutes.js';
import {
  APP_ROUTES,
  buildAlbumPath,
  buildAppRoutePath,
  buildChannelPath,
  buildEpisodePath,
  buildMobileHomeAlbumTrackPath,
  buildMobileHomePodcastEpisodePath,
  buildMobileHomeScopedPath,
  buildMobileSearchResultPath,
  buildNotificationLinkPath,
  buildPodcastIndexFeedPath,
  buildPodcastLivestreamPath,
  buildPodcastPath,
  buildTrackPath,
  buildVideoPath,
  MOBILE_HOME_TAB_PATH,
  NOTIFICATION_LINK_MESSAGE_TYPES,
  podcastIndexIdFromFeedPath,
} from './appRoutes.js';
import { toNonEmptyTrimmedString } from './guards.js';
import { MediumEnum } from './medium.js';

export type NotificationDestinationKind =
  'album' | 'channel' | 'episode' | 'home' | 'livestream' | 'path' | 'podcast' | 'track' | 'video';

export type NotificationDestination = {
  kind: NotificationDestinationKind;
  /**
   * Web app path (or `/` for Home). Campaigns and unknown types keep whatever
   * explicit path they already carry.
   */
  webPath: string;
  /**
   * Home-tab stack path for mobile (`/home/podcast/:channel/episode/:item`).
   * Campaign / unknown destinations leave this null so mobile can map `webPath`.
   */
  mobileStackPath: string | null;
  channelIdText: string | null;
  itemIdText: string | null;
};

const RESOURCE_TYPE_DESTINATIONS = {
  album: { kind: 'album', mobileRoute: APP_ROUTES.ALBUM, webRoute: APP_ROUTES.ALBUM },
  artist: { kind: 'channel', mobileRoute: APP_ROUTES.ARTIST, webRoute: APP_ROUTES.ARTIST },
  channel: { kind: 'channel', mobileRoute: APP_ROUTES.PODCAST, webRoute: APP_ROUTES.CHANNEL },
  clip: { kind: 'path', mobileRoute: APP_ROUTES.CLIP, webRoute: APP_ROUTES.CLIP },
  episode: { kind: 'episode', mobileRoute: APP_ROUTES.EPISODE, webRoute: APP_ROUTES.EPISODE },
  playlist: { kind: 'path', mobileRoute: null, webRoute: APP_ROUTES.PLAYLIST },
  podcast: { kind: 'podcast', mobileRoute: APP_ROUTES.PODCAST, webRoute: APP_ROUTES.PODCAST },
  profile: { kind: 'path', mobileRoute: null, webRoute: APP_ROUTES.PROFILE },
  track: { kind: 'track', mobileRoute: APP_ROUTES.TRACK, webRoute: APP_ROUTES.TRACK },
  video: { kind: 'video', mobileRoute: APP_ROUTES.EPISODE, webRoute: APP_ROUTES.VIDEO },
} as const;

type ResourceTypeKey = keyof typeof RESOURCE_TYPE_DESTINATIONS;

const isResourceTypeKey = (value: string): value is ResourceTypeKey => {
  return Object.prototype.hasOwnProperty.call(RESOURCE_TYPE_DESTINATIONS, value);
};

const asMediumId = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
};

export const isNotificationLinkMessageType = (
  value: string
): value is NotificationLinkMessageType => {
  for (const messageType of NOTIFICATION_LINK_MESSAGE_TYPES) {
    if (value === messageType) {
      return true;
    }
  }
  return false;
};

const HOME_DESTINATION: NotificationDestination = {
  channelIdText: null,
  itemIdText: null,
  kind: 'home',
  mobileStackPath: MOBILE_HOME_TAB_PATH,
  webPath: '/',
};

const withWebPath = (
  destination: Omit<NotificationDestination, 'webPath'>,
  messageType: NotificationLinkMessageType,
  mediumId: number,
  fallbackPath: string
): NotificationDestination => {
  const built = buildNotificationLinkPath({
    channelIdText: destination.channelIdText ?? '',
    itemIdText: destination.itemIdText ?? '',
    mediumId,
    messageType,
  });
  return {
    ...destination,
    webPath: built ?? fallbackPath,
  };
};

export const resolveNotificationDestination = (params: {
  messageType?: string | null;
  mediumId?: number | null;
  itemIdText?: string | null;
  channelIdText?: string | null;
  linkPath?: string | null;
  podcastIndexId?: string | null;
}): NotificationDestination => {
  const messageType = toNonEmptyTrimmedString(params.messageType);
  const itemIdText = toNonEmptyTrimmedString(params.itemIdText);
  const channelIdText = toNonEmptyTrimmedString(params.channelIdText);
  const linkPath = toNonEmptyTrimmedString(params.linkPath);
  const podcastIndexId = toNonEmptyTrimmedString(params.podcastIndexId);
  const mediumId = params.mediumId ?? MediumEnum.Podcast;

  const podcastIndexFeedId =
    (messageType === 'podcast-index-feed' ? (podcastIndexId ?? itemIdText) : null) ??
    (linkPath !== null ? podcastIndexIdFromFeedPath(linkPath) : null);

  if (podcastIndexFeedId !== null) {
    return {
      channelIdText,
      itemIdText: podcastIndexFeedId,
      kind: 'path',
      mobileStackPath: buildMobileSearchResultPath(podcastIndexFeedId),
      webPath: buildPodcastIndexFeedPath(podcastIndexFeedId),
    };
  }

  if (messageType !== null && isNotificationLinkMessageType(messageType)) {
    if (messageType === 'new-episode' || messageType === 'new-video') {
      if (itemIdText !== null && channelIdText !== null) {
        return withWebPath(
          {
            channelIdText,
            itemIdText,
            kind: messageType === 'new-video' ? 'video' : 'episode',
            mobileStackPath: buildMobileHomePodcastEpisodePath(channelIdText, itemIdText),
          },
          messageType,
          mediumId,
          messageType === 'new-video' ? buildVideoPath(itemIdText) : buildEpisodePath(itemIdText)
        );
      }
      if (itemIdText !== null) {
        return withWebPath(
          {
            channelIdText: null,
            itemIdText,
            kind: messageType === 'new-video' ? 'video' : 'episode',
            mobileStackPath: buildMobileHomeScopedPath(APP_ROUTES.EPISODE, itemIdText),
          },
          messageType,
          mediumId,
          messageType === 'new-video' ? buildVideoPath(itemIdText) : buildEpisodePath(itemIdText)
        );
      }
    }

    if (messageType === 'livestream-started' || messageType === 'livestream-scheduled') {
      if (itemIdText !== null && channelIdText !== null) {
        return withWebPath(
          {
            channelIdText,
            itemIdText,
            kind: 'livestream',
            mobileStackPath: buildMobileHomePodcastEpisodePath(channelIdText, itemIdText),
          },
          messageType,
          mediumId,
          buildPodcastLivestreamPath(itemIdText)
        );
      }
      if (itemIdText !== null) {
        return withWebPath(
          {
            channelIdText: null,
            itemIdText,
            kind: 'livestream',
            mobileStackPath: buildMobileHomeScopedPath(APP_ROUTES.EPISODE, itemIdText),
          },
          messageType,
          mediumId,
          buildPodcastLivestreamPath(itemIdText)
        );
      }
    }

    if (messageType === 'new-podcast' || messageType === 'new-video-channel') {
      const podcastId = itemIdText ?? channelIdText;
      if (podcastId !== null) {
        return withWebPath(
          {
            channelIdText: podcastId,
            itemIdText: itemIdText,
            kind: messageType === 'new-video-channel' ? 'channel' : 'podcast',
            mobileStackPath: buildMobileHomeScopedPath(APP_ROUTES.PODCAST, podcastId),
          },
          messageType,
          mediumId,
          messageType === 'new-video-channel'
            ? buildChannelPath(podcastId)
            : buildPodcastPath(podcastId)
        );
      }
    }

    if (messageType === 'new-track') {
      if (itemIdText !== null && channelIdText !== null) {
        return withWebPath(
          {
            channelIdText,
            itemIdText,
            kind: 'track',
            mobileStackPath: buildMobileHomeAlbumTrackPath(channelIdText, itemIdText),
          },
          messageType,
          mediumId,
          buildTrackPath(itemIdText)
        );
      }
      if (itemIdText !== null) {
        return withWebPath(
          {
            channelIdText: null,
            itemIdText,
            kind: 'track',
            mobileStackPath: buildMobileHomeScopedPath(APP_ROUTES.TRACK, itemIdText),
          },
          messageType,
          mediumId,
          buildTrackPath(itemIdText)
        );
      }
    }

    if (messageType === 'new-album' && itemIdText !== null) {
      return withWebPath(
        {
          channelIdText: channelIdText,
          itemIdText,
          kind: 'album',
          mobileStackPath: buildMobileHomeScopedPath(APP_ROUTES.ALBUM, itemIdText),
        },
        messageType,
        mediumId,
        buildAlbumPath(itemIdText)
      );
    }
  }

  if (messageType !== null && isResourceTypeKey(messageType) && itemIdText !== null) {
    const resource = RESOURCE_TYPE_DESTINATIONS[messageType];
    return {
      channelIdText,
      itemIdText,
      kind: resource.kind,
      mobileStackPath:
        resource.mobileRoute === null
          ? null
          : buildMobileHomeScopedPath(resource.mobileRoute, itemIdText),
      webPath: buildAppRoutePath(resource.webRoute, itemIdText),
    };
  }

  if (linkPath !== null) {
    return {
      channelIdText,
      itemIdText,
      kind: 'path',
      mobileStackPath: null,
      webPath: linkPath,
    };
  }

  return HOME_DESTINATION;
};

/**
 * Resolve a destination from an in-app row payload or a push data bag. Accepts the field names
 * senders actually use (`type` / `itemIdText` / `channelIdText` / `link` / `link_path`).
 */
export const resolveNotificationDestinationFromPayload = (
  data: Record<string, unknown> | null | undefined
): NotificationDestination => {
  if (data === null || data === undefined) {
    return HOME_DESTINATION;
  }

  const messageType =
    toNonEmptyTrimmedString(data.type) ?? toNonEmptyTrimmedString(data.messageType);
  const itemIdText =
    toNonEmptyTrimmedString(data.itemIdText) ??
    toNonEmptyTrimmedString(data.id_text) ??
    toNonEmptyTrimmedString(data.item_id_text);
  const channelIdText =
    toNonEmptyTrimmedString(data.channelIdText) ??
    toNonEmptyTrimmedString(data.channel_id_text) ??
    toNonEmptyTrimmedString(data.podcastId);
  const linkPath =
    toNonEmptyTrimmedString(data.link_path) ??
    toNonEmptyTrimmedString(data.link) ??
    toNonEmptyTrimmedString(data.url);
  const podcastIndexId =
    toNonEmptyTrimmedString(data.podcastIndexId) ?? toNonEmptyTrimmedString(data.podcast_index_id);

  return resolveNotificationDestination({
    channelIdText,
    itemIdText,
    linkPath,
    mediumId: asMediumId(data.mediumId) ?? asMediumId(data.medium_id),
    messageType,
    podcastIndexId,
  });
};
