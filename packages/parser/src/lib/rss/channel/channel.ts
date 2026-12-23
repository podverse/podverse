import { loggerService } from '@parser/factories/loggerService.js';
import { timerManager } from '@parser/factories/timerManager.js';
import { handleParsedChannelAbout } from '@parser/lib/rss/channel/channelAbout.js';
import { handleParsedChannelCategory } from '@parser/lib/rss/channel/channelCategory.js';
import { handleParsedChannelChat } from '@parser/lib/rss/channel/channelChat.js';
import { handleParsedChannelDescription } from '@parser/lib/rss/channel/channelDescription.js';
import { handleParsedChannelFunding } from '@parser/lib/rss/channel/channelFunding.js';
import { handleParsedChannelImage } from '@parser/lib/rss/channel/channelImage.js';
import { handleParsedChannelLicense } from '@parser/lib/rss/channel/channelLicense.js';
import { handleParsedChannelLocation } from '@parser/lib/rss/channel/channelLocation.js';
import { handleParsedChannelMetaBoost } from '@parser/lib/rss/channel/channelMetaBoost.js';
import { handleParsedChannelPerson } from '@parser/lib/rss/channel/channelPerson.js';
import { handleParsedChannelPodroll } from '@parser/lib/rss/channel/channelPodroll.js';
import { handleParsedChannelPublisher } from '@parser/lib/rss/channel/channelPublisher.js';
import { handleParsedChannelRemoteItem } from '@parser/lib/rss/channel/channelRemoteItem.js';
import { handleParsedChannelSocialInteract } from '@parser/lib/rss/channel/channelSocialInteract.js';
import { handleParsedChannelTrailer } from '@parser/lib/rss/channel/channelTrailer.js';
import { handleParsedChannelTxt } from '@parser/lib/rss/channel/channelTxt.js';
import { handleParsedChannelValue } from '@parser/lib/rss/channel/channelValue.js';
import { handleParsedChannelVerifiedPublisher } from '@parser/lib/rss/channel/channelVerifiedPublisher.js';
import type { DescriptionIngestContext } from '@parser/lib/rss/descriptionIngestContext.js';
import type { FeedObject } from 'podverse-partytime/core';

import type { RemoteItemDto } from '@podverse/helpers';
import type { Channel, ChannelSeasonIndex, EntityManager } from '@podverse/orm';
import {
  AppDataSourceReadWrite,
  ChannelMergeService,
  ChannelService,
  FeedService,
  isPodcastGuidUniqueViolation,
} from '@podverse/orm';
import { compatChannelDto } from '@podverse/parser-mapping';

export type ParsedChannelResult = {
  newRemoteItems: RemoteItemDto[];
};

export const handleParsedChannel = async (
  parsedFeed: FeedObject,
  channel: Channel,
  channelSeasonIndex: ChannelSeasonIndex,
  descriptionContext: DescriptionIngestContext
): Promise<ParsedChannelResult> => {
  timerManager.start('handleParsedChannel');

  await updateParsedChannel(channel, parsedFeed);

  const newRemoteItems = timerManager.shouldLogTimer
    ? await handleParsingTables(parsedFeed, channel, channelSeasonIndex, descriptionContext)
    : await AppDataSourceReadWrite.manager.transaction(
        async (transactionalEntityManager: EntityManager) => {
          return handleParsingTables(
            parsedFeed,
            channel,
            channelSeasonIndex,
            descriptionContext,
            transactionalEntityManager
          );
        }
      );

  await handleParsedChannelVerifiedPublisher(channel);

  timerManager.end('handleParsedChannel');
  return { newRemoteItems };
};

async function clearArchivedSlimmedAt(channel: Channel): Promise<void> {
  if (channel.archived_slimmed_at === null || channel.archived_slimmed_at === undefined) {
    return;
  }
  await AppDataSourceReadWrite.manager.query(
    `UPDATE channel
     SET archived_slimmed_at = NULL
     WHERE id = $1 AND archived_slimmed_at IS NOT NULL`,
    [channel.id]
  );
  channel.archived_slimmed_at = null;
}

async function updateParsedChannel(channel: Channel, parsedFeed: FeedObject): Promise<void> {
  const channelService = new ChannelService();
  const channelDto = compatChannelDto(parsedFeed);
  try {
    await channelService.update(channel.id, channelDto);
    await clearArchivedSlimmedAt(channel);
    return;
  } catch (error) {
    const collidingGuid = channelDto.podcast_guid;
    if (
      !isPodcastGuidUniqueViolation(error) ||
      collidingGuid === null ||
      collidingGuid === undefined ||
      collidingGuid === ''
    ) {
      throw error;
    }
    await channelService.update(channel.id, {
      available_download_formats: channelDto.available_download_formats,
      title: channelDto.title,
      sortable_title: channelDto.sortable_title,
      medium_id: channelDto.medium_id,
    });
    await clearArchivedSlimmedAt(channel);
    await recordPodcastGuidCollision(channel, collidingGuid);
  }
}

async function recordPodcastGuidCollision(channel: Channel, podcastGuid: string): Promise<void> {
  const holders = await new ChannelService().getAllByPodcastGuids({ relations: { feed: true } }, [
    podcastGuid,
  ]);
  const ownerIds = holders.map((holder) => holder.id).filter((id) => id !== channel.id);
  loggerService.warn(
    `podcast_guid collision on channel ${channel.id}; left podcast_guid unset. Existing channel ids: ${
      ownerIds.length > 0 ? ownerIds.join(', ') : 'unknown'
    }`
  );

  const ownFeed = await new FeedService().get(channel.feed_id);
  const podcastIndexIds: number[] = [];
  if (
    ownFeed !== null &&
    ownFeed.podcast_index_id !== null &&
    ownFeed.podcast_index_id !== undefined
  ) {
    podcastIndexIds.push(ownFeed.podcast_index_id);
  }
  for (const holder of holders) {
    if (holder.id === channel.id) {
      continue;
    }
    const holderPodcastIndexId = holder.feed?.podcast_index_id;
    if (holderPodcastIndexId !== null && holderPodcastIndexId !== undefined) {
      podcastIndexIds.push(holderPodcastIndexId);
    }
  }
  await new ChannelMergeService().markGuidCollision(podcastIndexIds);
}

const handleParsingTables = async (
  parsedFeed: FeedObject,
  channel: Channel,
  channelSeasonIndex: ChannelSeasonIndex,
  descriptionContext: DescriptionIngestContext,
  transactionalEntityManager?: EntityManager
): Promise<RemoteItemDto[]> => {
  await handleParsedChannelAbout(parsedFeed, channel, transactionalEntityManager);
  await handleParsedChannelCategory(parsedFeed, channel, transactionalEntityManager);
  await handleParsedChannelChat(parsedFeed, channel, transactionalEntityManager);
  await handleParsedChannelDescription(
    parsedFeed,
    channel,
    descriptionContext,
    transactionalEntityManager
  );
  await handleParsedChannelFunding(parsedFeed, channel, transactionalEntityManager);
  await handleParsedChannelImage(parsedFeed, channel, transactionalEntityManager);
  await handleParsedChannelLicense(parsedFeed, channel, transactionalEntityManager);
  await handleParsedChannelLocation(parsedFeed, channel, transactionalEntityManager);
  await handleParsedChannelPerson(parsedFeed, channel, transactionalEntityManager);
  await handleParsedChannelPodroll(parsedFeed, channel, transactionalEntityManager);
  await handleParsedChannelPublisher(parsedFeed, channel, transactionalEntityManager);
  const newRemoteItems = await handleParsedChannelRemoteItem(
    parsedFeed,
    channel,
    transactionalEntityManager
  );
  await handleParsedChannelSocialInteract(parsedFeed, channel, transactionalEntityManager);
  await handleParsedChannelTrailer(
    parsedFeed,
    channel,
    channelSeasonIndex,
    transactionalEntityManager
  );
  await handleParsedChannelTxt(parsedFeed, channel, transactionalEntityManager);
  await handleParsedChannelMetaBoost(parsedFeed, channel, transactionalEntityManager);
  await handleParsedChannelValue(parsedFeed, channel, transactionalEntityManager);
  return newRemoteItems;
};
