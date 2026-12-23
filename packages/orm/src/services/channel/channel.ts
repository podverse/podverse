import { AppDataSourceRead, AppDataSourceReadWrite } from '@orm/db/index.js';
import type { AccountFollowingChannel } from '@orm/entities/account/accountFollowingChannel.js';
import { Channel } from '@orm/entities/channel/channel.js';
import { Feed } from '@orm/entities/feed/feed.js';
import { applyProperties } from '@orm/lib/applyProperties.js';
import { getChannelCategoryWhere } from '@orm/lib/categoryFilterWhere.js';
import {
  acceptedDirectoryFilterIds,
  orderByIdTexts,
  titleContains,
} from '@orm/lib/directoryFilterTerm.js';
import { findOptionsRelationsFromPaths } from '@orm/lib/findOptionsRelationsFromPaths.js';
import { resolveIdListFilter } from '@orm/lib/listIdFilter.js';
import { noteDirectoryFilter } from '@orm/services/directoryFilter/directoryFilterIndexNote.js';
import type { FindManyOptions, FindOptionsRelations, FindOptionsWhere, Repository } from 'typeorm';
import { Equal, In, IsNull, Not } from 'typeorm';

import type { DTOChannelDownloadFormat, QueryParamsMedium } from '@podverse/helpers';
import { getMediumIdArrayFromType, MediumEnum } from '@podverse/helpers';

import { ChannelCategoryService } from './channelCategory.js';
import { ChannelDescriptionService } from './channelDescription.js';
import { ChannelFundingService } from './channelFunding.js';
import { ChannelImageService } from './channelImage.js';
import { ChannelMetaBoostService } from './channelMetaBoost.js';
import { ChannelPersonService } from './channelPerson.js';
import { ChannelRemoteItemService } from './channelRemoteItem.js';
import { ChannelSeasonService } from './channelSeason.js';
import { ChannelSocialInteractService } from './channelSocialInteract.js';
import { ChannelTrailerService } from './channelTrailer.js';
import { ChannelTxtService } from './channelTxt.js';
import { ChannelValueService } from './channelValue.js';
import { ChannelValueRecipientService } from './channelValueRecipient.js';

type ChannelDto = {
  slug?: string | null;
  podcast_guid?: string | null;
  title?: string | null;
  sortable_title?: string | null;
  medium_id: MediumEnum;
  has_value_time_splits?: boolean;
  may_have_live_items?: boolean;
  available_download_formats?: DTOChannelDownloadFormat[];
};

export const channelGetManyRelations: FindOptionsRelations<Channel> =
  findOptionsRelationsFromPaths<Channel>([
    'channel_about',
    'channel_categories',
    'channel_chat',
    'channel_description',
    'channel_images',
    'channel_internal_settings',
    'channel_license',
    'channel_location',
    'channel_persons',
  ]);

export const subChannelGetManyRelations: FindOptionsRelations<AccountFollowingChannel> =
  findOptionsRelationsFromPaths<AccountFollowingChannel>([
    'channel',
    'channel.channel_about',
    'channel.channel_categories',
    'channel.channel_chat',
    'channel.channel_description',
    'channel.channel_images',
    'channel.channel_internal_settings',
    'channel.channel_license',
    'channel.channel_location',
    'channel.channel_persons',
  ]);

export const channelGetOneRelations: FindOptionsRelations<Channel> = {
  channel_about: true,
  channel_categories: true,
  channel_chat: true,
  channel_description: true,
  channel_fundings: true,
  channel_images: true,
  channel_internal_settings: true,
  channel_license: true,
  channel_location: true,
  channel_meta_boost: true,
  channel_persons: true,
  channel_podroll: true,
  channel_publisher: true,
  channel_remote_items: true,
  channel_seasons: true,
  channel_social_interacts: true,
  channel_trailers: true,
  channel_txts: true,
  channel_values: true,
  feed: true,
};

/** Escapes `\`, `%`, and `_` so a search term matches literally inside a LIKE pattern. */
const escapeLikePattern = (term: string): string => term.replace(/[\\%_]/g, (char) => `\\${char}`);

export type ChannelTitleSearchPage = {
  channels: Channel[];
  count: number;
};

const getChannelOneToOneRelations = (relations: FindOptionsRelations<Channel>) => {
  const oneToOneRelations: FindOptionsRelations<Channel> = {
    ...(relations.channel_about ? { channel_about: { itunes_type: true } } : {}),
    ...(relations.channel_chat ? { channel_chat: true } : {}),
    ...(relations.channel_description ? { channel_description: true } : {}),
    ...(relations.channel_internal_settings ? { channel_internal_settings: true } : {}),
    ...(relations.channel_license ? { channel_license: true } : {}),
    ...(relations.channel_location ? { channel_location: true } : {}),
    ...(relations.channel_meta_boost ? { channel_meta_boost: true } : {}),
    ...(relations.channel_podroll
      ? { channel_podroll: { channel_podroll_remote_items: true } }
      : {}),
    ...(relations.channel_publisher
      ? { channel_publisher: { channel_publisher_remote_items: true } }
      : {}),
  };

  return oneToOneRelations;
};

export type IChannelService = ChannelService;

export class ChannelService {
  protected repositoryRead: Repository<Channel>;
  protected repositoryReadWrite: Repository<Channel>;
  protected feedRepositoryRead: Repository<Feed>;

  constructor() {
    this.repositoryRead = AppDataSourceRead.getRepository(Channel);
    this.repositoryReadWrite = AppDataSourceReadWrite.getRepository(Channel);
    this.feedRepositoryRead = AppDataSourceRead.getRepository(Feed);
  }

  async getChannelWithRelations(
    where: FindOptionsWhere<Channel>,
    relations: FindOptionsRelations<Channel>
  ): Promise<Channel | null> {
    const oneToOneRelations = getChannelOneToOneRelations(relations);

    const channels = await this.repositoryRead.find({
      where,
      relations: oneToOneRelations,
    });

    const channel = channels.length > 0 ? channels[0] : null;

    if (!channel) {
      return null;
    }

    if (relations.channel_description && channel.channel_description) {
      const channelDescriptionService = new ChannelDescriptionService();
      const value = await channelDescriptionService.getValueByParentId(channel.id);
      if (value !== null) {
        channel.channel_description.value = value;
      }
    }

    if (relations.channel_categories) {
      const channelCategoryService = new ChannelCategoryService();
      const channel_categories = await channelCategoryService._getAll(channel, {
        relations: { category: true },
      });
      channel.channel_categories = channel_categories;
    }

    if (relations.channel_fundings) {
      const channelFundingService = new ChannelFundingService();
      const channel_fundings = await channelFundingService._getAll(channel);
      channel.channel_fundings = channel_fundings;
    }

    if (relations.channel_images) {
      const channelImageService = new ChannelImageService();
      const channel_images = await channelImageService._getAll(channel);
      channel.channel_images = channel_images;
    }

    if (relations.channel_persons) {
      const channelPersonService = new ChannelPersonService();
      const channel_persons = await channelPersonService._getAll(channel);
      channel.channel_persons = channel_persons;
    }

    if (relations.channel_remote_items) {
      const channelRemoteItemService = new ChannelRemoteItemService();
      const channel_remote_items = await channelRemoteItemService._getAll(channel);
      channel.channel_remote_items = channel_remote_items;
    }

    if (relations.channel_seasons) {
      const channelSeasonService = new ChannelSeasonService();
      const channel_seasons = await channelSeasonService._getAll(channel);
      channel.channel_seasons = channel_seasons;
    }

    if (relations.channel_social_interacts) {
      const channelSocialInteractService = new ChannelSocialInteractService();
      const channel_social_interacts = await channelSocialInteractService._getAll(channel);
      channel.channel_social_interacts = channel_social_interacts;
    }

    if (relations.channel_trailers) {
      const channelTrailerService = new ChannelTrailerService();
      const channel_trailers = await channelTrailerService._getAll(channel);
      channel.channel_trailers = channel_trailers;
    }

    if (relations.channel_txts) {
      const channelTxtService = new ChannelTxtService();
      const channel_txts = await channelTxtService._getAll(channel);
      channel.channel_txts = channel_txts;
    }

    if (relations.channel_meta_boost) {
      const channelMetaBoostService = new ChannelMetaBoostService();
      const channel_meta_boost = await channelMetaBoostService._get(channel);
      if (channel_meta_boost) {
        channel.channel_meta_boost = channel_meta_boost;
      }
    }

    if (relations.channel_values) {
      const channelValueService = new ChannelValueService();
      const channel_values = await channelValueService._getAll(channel);

      for (const channel_value of channel_values) {
        const channelValueRecipientsService = new ChannelValueRecipientService();
        const channel_value_recipients = await channelValueRecipientsService._getAll(channel_value);
        if (channel_value_recipients) {
          channel_value.channel_value_recipients = channel_value_recipients;
        }
      }

      if (channel_values) {
        channel.channel_values = channel_values;
      }
    }

    if (relations.feed) {
      // can't use Feed service here because of circular dependency
      const feed = await this.feedRepositoryRead.findOne({
        where: { id: Equal(channel.feed_id) },
        relations: {
          feed_log: true,
          feed_policy: true,
          feed_lifecycle_state: { feed_lifecycle_state_type: true },
        },
      });
      if (feed) {
        channel.feed = feed;
      }
    }

    return channel;
  }

  async get(id: number, relations: FindOptionsRelations<Channel> = {}): Promise<Channel | null> {
    if (!id) {
      return null;
    }
    return this.getChannelWithRelations({ id }, relations);
  }

  async getByIdText(
    id_text: string,
    relations: FindOptionsRelations<Channel> = {}
  ): Promise<Channel | null> {
    if (!id_text) {
      return null;
    }
    return this.getChannelWithRelations({ id_text }, relations);
  }

  /**
   * Resolve many channels by `id_text` in one query. Returns only the ones that exist, so callers
   * can report the missing ones rather than failing the whole batch.
   */
  async getManyByIdTexts(id_texts: string[]): Promise<Channel[]> {
    const usable = id_texts.filter((id_text) => id_text !== '');
    if (usable.length === 0) {
      return [];
    }

    return this.repositoryRead.find({
      select: { id: true, id_text: true },
      where: { id_text: In(usable) },
    });
  }

  /**
   * Channels for these id_texts, with the relations the caller names. Missing id_texts are omitted.
   */
  async getManyByIdText(
    idTexts: readonly string[],
    relations: FindOptionsRelations<Channel> = {}
  ): Promise<Channel[]> {
    const usable: string[] = [];
    const seen = new Set<string>();
    for (const idText of idTexts) {
      if (idText === '' || seen.has(idText)) {
        continue;
      }
      seen.add(idText);
      usable.push(idText);
    }
    if (usable.length === 0) {
      return [];
    }

    return this.repositoryRead.find({
      where: { id_text: In(usable) },
      relations,
    });
  }

  async getByIdOrIdText(
    idOrIdText: string,
    relations: FindOptionsRelations<Channel> = {}
  ): Promise<Channel | null> {
    let channel: Channel | null;

    if (isNaN(Number(idOrIdText))) {
      channel = await this.getByIdText(idOrIdText, relations);
    } else {
      const id = parseInt(idOrIdText);
      channel = await this.get(id, relations);
    }

    return channel;
  }

  async getByPodcastIndexId(
    podcast_index_id: number,
    relations: FindOptionsRelations<Channel> = {}
  ) {
    return this.repositoryRead.findOne({
      where: { feed: { podcast_index_id } },
      relations,
    });
  }

  /**
   * Channels whose feed carries one of these Podcast Index ids, with the relations the caller
   * names. A Podcast Index id with no channel is omitted.
   */
  async getManyByPodcastIndexIds(
    podcastIndexIds: readonly number[],
    relations: FindOptionsRelations<Channel> = {}
  ): Promise<Channel[]> {
    const usable: number[] = [];
    const seen = new Set<number>();
    for (const podcastIndexId of podcastIndexIds) {
      if (!Number.isInteger(podcastIndexId) || podcastIndexId <= 0 || seen.has(podcastIndexId)) {
        continue;
      }
      seen.add(podcastIndexId);
      usable.push(podcastIndexId);
    }
    if (usable.length === 0) {
      return [];
    }

    return this.repositoryRead.find({
      where: { feed: { podcast_index_id: In(usable) } },
      relations,
    });
  }

  async getMany(
    config: FindManyOptions<Channel>,
    mediumType: QueryParamsMedium,
    category_id: number | null,
    listOptions?: {
      channelIds?: number[];
      excludeIds?: number[];
      titleTerm?: string;
      idTexts?: string[];
    }
  ): Promise<Channel[]> {
    const titleTerm = listOptions?.titleTerm;
    const idTexts = listOptions?.idTexts;
    const acceptedIds = idTexts === undefined ? undefined : acceptedDirectoryFilterIds(idTexts);
    if (acceptedIds !== undefined && acceptedIds.length === 0) {
      return [];
    }

    const medium_ids = mediumType ? getMediumIdArrayFromType(mediumType) : null;
    const idFilter = resolveIdListFilter(listOptions?.channelIds, listOptions?.excludeIds);
    if (idFilter.empty) {
      return [];
    }

    const where = {
      ...(idFilter.id ? { id: idFilter.id } : {}),
      ...(acceptedIds !== undefined ? { id_text: In(acceptedIds) } : {}),
      channel_about: {
        id: Not(IsNull()),
      },
      feed: {
        feed_policy: {
          public_visible: true,
        },
      },
      ...(medium_ids ? { medium_id: In(medium_ids) } : {}),
      ...getChannelCategoryWhere(category_id),
      ...(acceptedIds === undefined && titleTerm !== undefined
        ? { title: titleContains(titleTerm) }
        : {}),
    };

    if (acceptedIds !== undefined) {
      // These ids are already one page. Skip and take stay off so visibility cannot drop a hit
      // before that id order is applied.
      const { skip: _skip, take: _take, ...idTextConfig } = config;
      const rows = await this.repositoryRead.find({
        ...idTextConfig,
        where,
      });
      return orderByIdTexts(rows, acceptedIds, (channel) => channel.id_text);
    }

    return this.repositoryRead.find({
      ...config,
      where,
    });
  }

  async getManyCount(config: FindManyOptions<Channel>): Promise<number> {
    return this.repositoryRead.count({
      where: {
        channel_about: {
          id: Not(IsNull()),
        },
        feed: {
          feed_policy: {
            public_visible: true,
          },
        },
      },
      ...config,
    });
  }

  /**
   * Directory channels whose title contains the term, case-insensitive. Titles that start with
   * the term come first, then the newest last publish date, then the highest id, so every page
   * is disjoint. The title match has no index; expose it only where the stored set is small.
   */
  async searchByTitle(args: {
    term: string;
    mediumType: QueryParamsMedium;
    offset: number;
    limit: number;
  }): Promise<ChannelTitleSearchPage> {
    const term = args.term.trim();
    if (term === '') {
      return { channels: [], count: 0 };
    }
    const escaped = escapeLikePattern(term);
    const medium_ids = getMediumIdArrayFromType(args.mediumType);

    const matching = this.repositoryRead
      .createQueryBuilder('channel')
      .innerJoin('channel.channel_about', 'channel_about')
      .innerJoin('channel.feed', 'feed')
      .innerJoin('feed.feed_policy', 'feed_policy')
      .where('feed_policy.public_visible = :publicVisible', { publicVisible: true })
      .andWhere('channel.title ILIKE :contains', { contains: `%${escaped}%` });
    if (medium_ids !== null) {
      matching.andWhere('channel.medium_id IN (:...medium_ids)', { medium_ids });
    }

    const count = await matching.clone().getCount();
    if (count === 0 || args.offset >= count) {
      return { channels: [], count };
    }

    const rows = await matching
      .clone()
      .select('channel.id', 'id')
      .addSelect('CASE WHEN channel.title ILIKE :prefix THEN 0 ELSE 1 END', 'title_rank')
      .setParameter('prefix', `${escaped}%`)
      .orderBy('title_rank', 'ASC')
      .addOrderBy('channel_about.last_pub_date', 'DESC', 'NULLS LAST')
      .addOrderBy('channel.id', 'DESC')
      .offset(args.offset)
      .limit(args.limit)
      .getRawMany<{ id: number | string; title_rank: number | string }>();
    const ids = rows.map((row) => Number(row.id));
    if (ids.length === 0) {
      return { channels: [], count };
    }

    const loaded = await this.repositoryRead.find({
      where: { id: In(ids) },
      relations: channelGetManyRelations,
    });
    const byId = new Map(loaded.map((channel) => [channel.id, channel]));
    const channels = ids
      .map((id) => byId.get(id))
      .filter((channel): channel is Channel => channel !== undefined);

    return { channels, count };
  }

  async getAllByPodcastGuids(
    config: FindManyOptions<Channel>,
    podcast_guids: string[]
  ): Promise<Channel[]> {
    return this.repositoryRead.find({
      where: {
        podcast_guid: In(podcast_guids),
      },
      ...config,
    });
  }

  async getByFeedId(feedId: number): Promise<Channel | null> {
    return this.repositoryRead.findOne({
      where: { feed_id: feedId },
    });
  }

  async getOrCreateByFeed(feed: Feed): Promise<Channel> {
    let channel = await this.repositoryRead.findOne({
      where: { feed_id: feed.id },
    });

    if (!channel) {
      channel = new Channel();
      channel.feed = feed;
      channel.feed_id = feed.id;
      channel.medium_id = MediumEnum.Podcast; // default to podcast. This will be overridden after channel is parsed.
      channel.medium = MediumEnum.Podcast; // default to podcast. This will be overridden after channel is parsed.
      channel = await this.repositoryReadWrite.save(channel);
      noteDirectoryFilter({
        kind: 'feed',
        id: String(feed.id),
        op: 'sync',
        wait: false,
      });
    }

    return channel;
  }

  async update(id: number, dto: ChannelDto): Promise<Channel> {
    let channel = await this.get(id);

    if (!channel) {
      channel = new Channel();
    }

    channel = applyProperties(channel, dto);

    const saved = await this.repositoryReadWrite.save(channel);
    // A later flush publishes this with the item notes from the same parse.
    if (typeof saved.feed_id === 'number') {
      noteDirectoryFilter({
        kind: 'feed',
        id: String(saved.feed_id),
        op: 'sync',
        wait: false,
      });
    }
    return saved;
  }
}
