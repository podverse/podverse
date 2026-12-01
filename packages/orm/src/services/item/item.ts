import { AppDataSourceRead, AppDataSourceReadWrite } from '@orm/db/index.js';
import type { Channel } from '@orm/entities/channel/channel.js';
import { Item } from '@orm/entities/item/item.js';
import { ItemFlagStatusStatusEnum } from '@orm/entities/item/itemFlagStatus.js';
import type { ItemValueTimeSplit } from '@orm/entities/item/itemValueTimeSplit.js';
import type { LiveItem } from '@orm/entities/liveItem/liveItem.js';
import {
  getLiveItemStatusEnumValue,
  LiveItemStatusEnum,
} from '@orm/entities/liveItem/liveItemStatus.js';
import type { StatsPopularityItem } from '@orm/entities/stats/statsPopularityItem.js';
import { applyProperties } from '@orm/lib/applyProperties.js';
import { getChannelCategoryWhere } from '@orm/lib/categoryFilterWhere.js';
import {
  acceptedDirectoryFilterIds,
  orderByIdTexts,
  titleContains,
} from '@orm/lib/directoryFilterTerm.js';
import { enclosureUrlDigest } from '@orm/lib/enclosureUrlDigest.js';
import {
  findOptionsRelationsFromPaths,
  mergeFindOptionsRelations,
} from '@orm/lib/findOptionsRelationsFromPaths.js';
import { resolveIdListFilter } from '@orm/lib/listIdFilter.js';
import {
  buildCurrentLiveItemTimeVariants,
  buildEndedLiveItemTimeVariants,
  buildPendingLiveItemTimeWhere,
} from '@orm/lib/liveItemWhere.js';
import { readTypeOrmQueryRows } from '@orm/lib/queryResultRows.js';
import { splitUpcomingLiveItemsPage } from '@orm/lib/upcomingLiveItemsPage.js';
import {
  flushDirectoryFilterPending,
  noteDirectoryFilter,
} from '@orm/services/directoryFilter/directoryFilterIndexNote.js';
import type {
  EntityManager,
  FindManyOptions,
  FindOptionsRelations,
  FindOptionsWhere,
  Repository,
} from 'typeorm';
import { Brackets, Equal, In, IsNull, LessThan, MoreThan, Not } from 'typeorm';

import type { QueryParamsMedium } from '@podverse/helpers';
import { getMediumIdArrayFromType, PAGINATION } from '@podverse/helpers';

import { captureRemovedReferences } from '../removedReferences.js';
import { ItemChaptersFeedService } from './itemChaptersFeed.js';
import { ItemContentLinkService } from './itemContentLink.js';
import { ItemDescriptionService } from './itemDescription.js';
import { ItemEnclosureService } from './itemEnclosure.js';
import { ItemFlagStatusService } from './itemFlagStatus.js';
import { ItemFundingService } from './itemFunding.js';
import { ItemImageService } from './itemImage.js';
import { ItemPersonService } from './itemPerson.js';
import { ItemSocialInteractService } from './itemSocialInteract.js';
import { ItemSoundbiteService } from './itemSoundbite.js';
import { ItemTranscriptService } from './itemTranscript.js';
import { ItemTxtService } from './itemTxt.js';
import { ItemValueService } from './itemValue.js';
import { ItemValueRecipientService } from './itemValueRecipient.js';
import { ItemValueTimeSplitService } from './itemValueTimeSplit.js';
import { ItemValueTimeSplitRecipientService } from './itemValueTimeSplitRecipient.js';
import { ItemValueTimeSplitRemoteItemService } from './itemValueTimeSplitRemoteItem.js';

type ItemDto = {
  title: string | null;
  pub_date: Date | null;
  guid: string | null;
  guid_enclosure_url: string | null;
};

type ItemGetByDto = {
  guid: string | null;
  guid_enclosure_url: string | null;
};

/** TypeORM v1 rejects nullable columns (e.g. channel.slug) in relation-object where clauses. */
function findWhereChannelId(channel: Channel): FindOptionsWhere<Channel> {
  return { id: channel.id };
}

function findWhereChannelIds(channels: Channel[]): FindOptionsWhere<Channel> {
  return { id: In(channels.map((entry) => entry.id)) };
}

function noteFeedSync(feedId: number): void {
  if (!Number.isInteger(feedId)) {
    return;
  }
  noteDirectoryFilter({
    kind: 'feed',
    id: String(feedId),
    op: 'sync',
    wait: false,
  });
}

function rowRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  return Object.fromEntries(Object.entries(value));
}

function integerFromUnknown(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value) && Number.isSafeInteger(value)) {
    return value;
  }
  if (typeof value === 'string' && /^-?\d+$/.test(value)) {
    const parsed = Number(value);
    if (Number.isSafeInteger(parsed)) {
      return parsed;
    }
  }
  return null;
}

function textFromUnknown(value: unknown): string | null {
  if (typeof value !== 'string' || value === '') {
    return null;
  }
  return value;
}

function feedIdFromLoadedChannel(item: Item): number | null {
  const channel: unknown = item.channel;
  if (typeof channel !== 'object' || channel === null) {
    return null;
  }
  return integerFromUnknown(Reflect.get(channel, 'feed_id'));
}

/** Records a feed sync for each parent feed. Callers flush after their own unit of work commits. */
export async function noteDirectoryFilterParentFeeds(items: readonly Item[]): Promise<void> {
  const feedIds = new Set<number>();
  const unresolvedIds: number[] = [];
  for (const item of items) {
    const feedId = feedIdFromLoadedChannel(item);
    if (feedId !== null) {
      feedIds.add(feedId);
      continue;
    }
    if (typeof item.id === 'number') {
      unresolvedIds.push(item.id);
    }
  }
  if (unresolvedIds.length > 0) {
    const result: unknown = await AppDataSourceReadWrite.manager.query(
      `SELECT DISTINCT channel.feed_id AS feed_id
       FROM item
       INNER JOIN channel ON channel.id = item.channel_id
       WHERE item.id = ANY($1::int[])`,
      [unresolvedIds]
    );
    for (const row of readTypeOrmQueryRows(result)) {
      const record = rowRecord(row);
      if (record === null) {
        continue;
      }
      const feedId = integerFromUnknown(record.feed_id);
      if (feedId !== null) {
        feedIds.add(feedId);
      }
    }
  }
  for (const feedId of feedIds) {
    noteFeedSync(feedId);
  }
}

type RemovedDirectoryTargets = {
  feedIds: number[];
  itemIdTexts: string[];
  clipIdTexts: string[];
};

async function readRemovedDirectoryTargets(
  manager: EntityManager,
  ids: number[]
): Promise<RemovedDirectoryTargets> {
  const itemResult: unknown = await manager.query(
    `SELECT item.id_text AS item_id_text, channel.feed_id AS feed_id
     FROM item
     INNER JOIN channel ON channel.id = item.channel_id
     WHERE item.id = ANY($1::int[])`,
    [ids]
  );
  // Clips keep their id_text and lose item_id, so a feed sync cannot see them.
  const clipResult: unknown = await manager.query(
    `SELECT clip.id_text AS clip_id_text
     FROM clip
     WHERE clip.item_id = ANY($1::int[])`,
    [ids]
  );
  const feedIds = new Set<number>();
  const itemIdTexts: string[] = [];
  for (const row of readTypeOrmQueryRows(itemResult)) {
    const record = rowRecord(row);
    if (record === null) {
      continue;
    }
    const itemIdText = textFromUnknown(record.item_id_text);
    const feedId = integerFromUnknown(record.feed_id);
    if (itemIdText !== null) {
      itemIdTexts.push(itemIdText);
    }
    if (feedId !== null) {
      feedIds.add(feedId);
    }
  }
  const clipIdTexts: string[] = [];
  for (const row of readTypeOrmQueryRows(clipResult)) {
    const record = rowRecord(row);
    if (record === null) {
      continue;
    }
    const clipIdText = textFromUnknown(record.clip_id_text);
    if (clipIdText !== null) {
      clipIdTexts.push(clipIdText);
    }
  }
  return { feedIds: [...feedIds], itemIdTexts, clipIdTexts };
}

const itemQueueListRelations = findOptionsRelationsFromPaths<Item>([
  'item_about',
  'item_enclosures',
  'item_enclosures.item_enclosure_sources',
  'item_images',
  'channel',
  'channel.channel_images',
]);

export class ItemService {
  protected repositoryRead: Repository<Item>;
  protected repositoryReadWrite: Repository<Item>;

  constructor() {
    this.repositoryRead = AppDataSourceRead.getRepository(Item);
    this.repositoryReadWrite = AppDataSourceReadWrite.getRepository(Item);
  }

  async getItemWithRelations(
    where: FindOptionsWhere<Item>,
    relations: FindOptionsRelations<Item>
  ): Promise<Item | null> {
    const oneToOneRelations = getItemOneToOneRelations(relations);

    const item = await this.repositoryRead.findOne({
      where,
      relations: oneToOneRelations,
    });

    if (!item) {
      return null;
    }

    if (relations.item_description && item.item_description) {
      const itemDescriptionService = new ItemDescriptionService();
      const value = await itemDescriptionService.getValueByParentId(item.id);
      if (value !== null) {
        item.item_description.value = value;
      }
    }

    if (relations.item_chapters_feed) {
      const itemChaptersFeedService = new ItemChaptersFeedService();
      const item_chapters_feed = await itemChaptersFeedService._get(item, {
        relations: { item_chapters_feed_log: true },
      });
      if (item_chapters_feed) {
        item.item_chapters_feed = item_chapters_feed;
      }
    }

    if (relations.item_content_links) {
      const itemContentLinkService = new ItemContentLinkService();
      const item_content_links = await itemContentLinkService._getAll(item);
      if (item_content_links) {
        item.item_content_links = item_content_links;
      }
    }

    if (relations.item_enclosures) {
      const itemEnclosureService = new ItemEnclosureService();
      const item_enclosures = await itemEnclosureService._getAll(item, {
        relations: {
          item_enclosure_integrity: true,
          item_enclosure_sources: true,
        },
      });
      if (item_enclosures) {
        item.item_enclosures = item_enclosures;
      }
    }

    if (relations.item_fundings) {
      const itemFundingService = new ItemFundingService();
      const item_fundings = await itemFundingService._getAll(item);
      if (item_fundings) {
        item.item_fundings = item_fundings;
      }
    }

    if (relations.item_images) {
      const itemImageService = new ItemImageService();
      const item_images = await itemImageService._getAll(item);
      if (item_images) {
        item.item_images = item_images;
      }
    }

    if (relations.item_persons) {
      const itemPersonService = new ItemPersonService();
      const item_persons = await itemPersonService._getAll(item);
      if (item_persons) {
        item.item_persons = item_persons;
      }
    }

    if (relations.item_social_interacts) {
      const itemSocialInteractService = new ItemSocialInteractService();
      const item_social_interacts = await itemSocialInteractService._getAll(item);
      if (item_social_interacts) {
        item.item_social_interacts = item_social_interacts;
      }
    }

    if (relations.item_soundbites) {
      const itemSoundbiteService = new ItemSoundbiteService();
      const item_soundbites = await itemSoundbiteService._getAll(item);
      item.item_soundbites = item_soundbites;
    }

    if (relations.item_transcripts) {
      const itemTranscriptService = new ItemTranscriptService();
      const item_transcripts = await itemTranscriptService._getAll(item);
      if (item_transcripts) {
        item.item_transcripts = item_transcripts;
      }
    }

    if (relations.item_txts) {
      const itemTxtService = new ItemTxtService();
      const item_txts = await itemTxtService._getAll(item);
      if (item_txts) {
        item.item_txts = item_txts;
      }
    }

    if (relations.item_values) {
      const itemValueService = new ItemValueService();
      const item_values = await itemValueService._getAll(item);

      for (const item_value of item_values) {
        const itemValueRecipientsService = new ItemValueRecipientService();
        const item_value_recipients = await itemValueRecipientsService._getAll(item_value);
        if (item_value_recipients) {
          item_value.item_value_recipients = item_value_recipients;
        }

        const itemValueTimeSplitService = new ItemValueTimeSplitService();
        const item_value_time_splits = await itemValueTimeSplitService._getAll(item_value);

        const final_item_value_time_splits: ItemValueTimeSplit[] = [];
        for (const item_value_time_split of item_value_time_splits) {
          const itemValueTimeSplitRecipientsService = new ItemValueTimeSplitRecipientService();
          const item_value_time_split_recipients =
            await itemValueTimeSplitRecipientsService._getAll(item_value_time_split);
          if (item_value_time_split_recipients) {
            item_value_time_split.item_value_time_split_recipients =
              item_value_time_split_recipients;
          }

          const itemValueTimeSplitRemoteItemService = new ItemValueTimeSplitRemoteItemService();
          const item_value_time_split_remote_items =
            await itemValueTimeSplitRemoteItemService._getAll(item_value_time_split);
          if (item_value_time_split_remote_items?.[0]) {
            item_value_time_split.item_value_time_split_remote_item =
              item_value_time_split_remote_items[0];
          }
          final_item_value_time_splits.push(item_value_time_split);
        }

        if (final_item_value_time_splits) {
          item_value.item_value_time_splits = final_item_value_time_splits;
        }
      }

      if (item_values) {
        item.item_values = item_values;
      }
    }

    return item;
  }

  async get(id: number, relations: FindOptionsRelations<Item> = {}): Promise<Item | null> {
    if (!id) {
      return null;
    }

    return this.getItemWithRelations({ id }, relations);
  }

  async getByIdText(
    id_text: string,
    relations: FindOptionsRelations<Item> = {}
  ): Promise<Item | null> {
    if (!id_text) {
      return null;
    }

    return this.getItemWithRelations({ id_text }, relations);
  }

  async getByIdOrIdText(
    idOrIdText: string,
    relations: FindOptionsRelations<Item> = {}
  ): Promise<Item | null> {
    let item: Item | null;

    if (isNaN(Number(idOrIdText))) {
      item = await this.getByIdText(idOrIdText, relations);
    } else {
      const id = parseInt(idOrIdText);
      item = await this.get(id, relations);
    }

    return item;
  }

  async getLatestPublishedItemByChannelId(channelId: number): Promise<Item | null> {
    return this.repositoryRead
      .createQueryBuilder('item')
      .leftJoin('item.live_item', 'live_item')
      .leftJoin('item.item_flag_status', 'item_flag_status')
      .where('item.channel_id = :channelId', { channelId })
      .andWhere('item.pub_date IS NOT NULL')
      .andWhere('live_item.id IS NULL')
      .andWhere('item_flag_status.id = :status', { status: ItemFlagStatusStatusEnum.Active })
      .orderBy('item.pub_date', 'DESC')
      .limit(1)
      .getOne();
  }

  async getLatestPublishedVideoItemByChannelId(channelId: number): Promise<Item | null> {
    return this.repositoryRead
      .createQueryBuilder('item')
      .innerJoin('item.item_enclosures', 'item_enclosure')
      .leftJoin('item.live_item', 'live_item')
      .leftJoin('item.item_flag_status', 'item_flag_status')
      .where('item.channel_id = :channelId', { channelId })
      .andWhere('item.pub_date IS NOT NULL')
      .andWhere('live_item.id IS NULL')
      .andWhere('item_flag_status.id = :status', { status: ItemFlagStatusStatusEnum.Active })
      .andWhere('item_enclosure.type LIKE :videoTypePrefix', { videoTypePrefix: 'video/%' })
      .orderBy('item.pub_date', 'DESC')
      .limit(1)
      .getOne();
  }

  async getRandomItem(medium_id: number): Promise<Item | null> {
    const query = this.repositoryRead
      .createQueryBuilder('item')
      .innerJoin('item.channel', 'channel');

    const items = await query
      .where('channel.medium_id = :medium_id', { medium_id })
      .orderBy('RANDOM()')
      .limit(1)
      .getMany();

    return items[0] || null;
  }

  async getMany(
    config: FindManyOptions<Item>,
    mediumType: QueryParamsMedium | null,
    category_id: number | null,
    itemType: 'normal' | 'live-item',
    liveItemType: 'pending' | 'live' | 'ended' | null,
    listOptions?: {
      excludeChannelIds?: number[];
      excludeIds?: number[];
      titleTerm?: string;
      idTexts?: string[];
    }
  ): Promise<Item[]> {
    const idFilter = resolveIdListFilter(undefined, listOptions?.excludeIds);
    if (idFilter.empty) {
      return [];
    }

    const titleTerm = listOptions?.titleTerm;
    const acceptedIds =
      listOptions?.idTexts === undefined
        ? undefined
        : acceptedDirectoryFilterIds(listOptions.idTexts);
    if (acceptedIds !== undefined && acceptedIds.length === 0) {
      return [];
    }

    const medium_ids = mediumType ? getMediumIdArrayFromType(mediumType) : null;
    const live_item_status_id = getLiveItemStatusEnumValue(liveItemType);
    const excludeChannelIds = listOptions?.excludeChannelIds;
    const channelIdFilter =
      excludeChannelIds !== undefined && excludeChannelIds.length > 0
        ? { id: Not(In(excludeChannelIds)) }
        : {};

    const channelWhere: FindOptionsWhere<Channel> = {
      ...channelIdFilter,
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
    };

    const liveItemWhere: FindOptionsWhere<LiveItem> = {
      id: itemType === 'live-item' ? Not(IsNull()) : IsNull(),
      ...(live_item_status_id ? { live_item_status_id: Equal(live_item_status_id) } : {}),
    };

    const buildWhere = (live_item: FindOptionsWhere<LiveItem>): FindOptionsWhere<Item> => ({
      ...(acceptedIds !== undefined ? { id_text: In(acceptedIds) } : {}),
      ...(acceptedIds === undefined && titleTerm !== undefined && titleTerm !== ''
        ? { title: titleContains(titleTerm) }
        : {}),
      channel: channelWhere,
      item_flag_status: {
        id: ItemFlagStatusStatusEnum.Active,
      },
      live_item,
    });

    const where =
      liveItemType === 'ended'
        ? buildEndedLiveItemTimeVariants().map((variant) =>
            buildWhere({ ...liveItemWhere, ...variant })
          )
        : liveItemType === 'pending'
          ? buildWhere({ ...liveItemWhere, ...buildPendingLiveItemTimeWhere() })
          : liveItemType === 'live'
            ? buildCurrentLiveItemTimeVariants().map((variant) =>
                buildWhere({ ...liveItemWhere, ...variant })
              )
            : buildWhere(liveItemWhere);

    const loadPage = async (
      pageWhere: FindOptionsWhere<Item> | FindOptionsWhere<Item>[]
    ): Promise<Item[]> => {
      if (acceptedIds === undefined) {
        return this.repositoryRead.find({
          ...config,
          where: pageWhere,
        });
      }
      // These ids are already one page. Skip and take stay off so visibility cannot drop a hit
      // before that id order is applied.
      const orderedIds = acceptedIds;
      const { skip: _skip, take: _take, ...idTextConfig } = config;
      const rows = await this.repositoryRead.find({
        ...idTextConfig,
        where: pageWhere,
      });
      return orderByIdTexts(rows, orderedIds, (item) => item.id_text);
    };

    if (idFilter.id !== undefined) {
      const id = idFilter.id;
      const whereWithIds = Array.isArray(where)
        ? where.map((entry) => ({ ...entry, id }))
        : { ...where, id };
      return loadPage(whereWithIds);
    }

    return loadPage(where);
  }

  async getManyByPodcastGuidAndItemGuid(
    params: { podcast_guid: string; item_guid: string }[],
    options?: FindManyOptions<Item>
  ): Promise<Item[]> {
    if (!params.length) {
      return [];
    }

    const where = params.map((param) => ({
      guid: param.item_guid,
      channel: {
        podcast_guid: param.podcast_guid,
      },
      item_flag_status: {
        id: ItemFlagStatusStatusEnum.Active,
      },
    }));

    return this.repositoryRead.find({
      where,
      ...options,
    });
  }

  async getBy(channel: Channel, dto: ItemGetByDto): Promise<Item | null> {
    let item = null;

    if (dto.guid) {
      item = await this.getByGuid(channel, dto.guid);
    }

    if (!item && dto.guid_enclosure_url) {
      item = await this.getByEnclosureUrl(channel, dto.guid_enclosure_url);
    }

    return item;
  }

  async getByGuid(channel: Channel, guid: string): Promise<Item | null> {
    return this.repositoryRead.findOne({
      where: {
        channel: findWhereChannelId(channel),
        guid,
      },
    });
  }

  async getByEnclosureUrl(channel: Channel, guid_enclosure_url: string): Promise<Item | null> {
    return this.repositoryRead.findOne({
      where: {
        channel: findWhereChannelId(channel),
        guid_enclosure_url_digest: enclosureUrlDigest(guid_enclosure_url),
      },
    });
  }

  async getManyByGuid(
    channel: Channel,
    guids: string[],
    options?: FindManyOptions<Item>
  ): Promise<Item[]> {
    return this.repositoryRead.find({
      where: {
        channel: findWhereChannelId(channel),
        guid: In(guids),
        item_flag_status: {
          id: ItemFlagStatusStatusEnum.Active,
        },
      },
      ...options,
    });
  }

  async getManyByGuidEnclosureUrl(
    channel: Channel,
    guidEnclosureUrls: string[],
    options?: FindManyOptions<Item>
  ): Promise<Item[]> {
    return this.repositoryRead.find({
      where: {
        channel: findWhereChannelId(channel),
        guid_enclosure_url_digest: In(guidEnclosureUrls.map((url) => enclosureUrlDigest(url))),
        item_flag_status: {
          id: ItemFlagStatusStatusEnum.Active,
        },
      },
      ...options,
    });
  }

  /**
   * Active items for these id_texts, with the relations the caller names. Missing ids are omitted.
   */
  async getManyActiveByIdText(
    idTexts: readonly string[],
    relations: FindOptionsRelations<Item> = {}
  ): Promise<Item[]> {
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
      where: {
        id_text: In(usable),
        item_flag_status: { id: ItemFlagStatusStatusEnum.Active },
      },
      relations,
    });
  }

  async getManyByChannel(
    channel: Channel,
    options?: FindManyOptions<Item>,
    listOptions?: { excludeIds?: number[] }
  ): Promise<Item[]> {
    const idFilter = resolveIdListFilter(undefined, listOptions?.excludeIds);
    if (idFilter.empty) {
      return [];
    }

    return this.repositoryRead.find({
      ...options,
      where: {
        ...(idFilter.id ? { id: idFilter.id } : {}),
        channel: findWhereChannelId(channel),
        live_item: {
          id: IsNull(),
        },
        item_flag_status: {
          id: ItemFlagStatusStatusEnum.Active,
        },
      },
    });
  }

  async getManyForQueueByPubDate(
    item_id_text: string,
    order: 'forward' | 'backward'
  ): Promise<Item[]> {
    const item = await this.repositoryRead.findOne({
      where: { id_text: item_id_text },
      relations: { channel: true },
    });

    if (!item || !item.channel || !item.pub_date) {
      return [];
    }

    const pubDateOperator = order === 'forward' ? MoreThan(item.pub_date) : LessThan(item.pub_date);

    const pubDateSort = order === 'forward' ? 'ASC' : 'DESC';

    return this.repositoryRead.find({
      where: {
        channel: findWhereChannelId(item.channel),
        live_item: {
          id: IsNull(),
        },
        item_flag_status: {
          id: ItemFlagStatusStatusEnum.Active,
        },
        pub_date: pubDateOperator,
      },
      order: {
        pub_date: pubDateSort,
      },
      take: PAGINATION.DEFAULT_LIMIT,
      relations: itemQueueListRelations,
    });
  }

  async getManyForQueueBySeason(
    item_id_text: string,
    order: 'forward' | 'backward'
  ): Promise<Item[]> {
    const item = await this.repositoryRead.findOne({
      where: { id_text: item_id_text },
      relations: {
        channel: true,
        item_season: { channel_season: true },
        item_season_episode: true,
      },
    });

    if (!item || !item.channel) {
      return [];
    }

    const currentSeasonNumber = item.item_season?.channel_season?.number ?? -1;
    const currentEpisodeNumber = item.item_season_episode?.number ?? null;
    const currentPubDate = item.pub_date ?? null;
    const LIMIT = PAGINATION.DEFAULT_LIMIT;

    // Helper function to create base query builder with all relations
    const createBaseQueryBuilder = () => {
      return this.repositoryRead
        .createQueryBuilder('item')
        .leftJoinAndSelect('item.item_about', 'item_about')
        .leftJoinAndSelect('item_about.item_itunes_episode_type', 'item_itunes_episode_type')
        .leftJoinAndSelect('item.item_enclosures', 'item_enclosures')
        .leftJoinAndSelect('item_enclosures.item_enclosure_sources', 'item_enclosure_sources')
        .leftJoinAndSelect('item.item_images', 'item_images')
        .leftJoinAndSelect('item.item_season', 'item_season')
        .leftJoinAndSelect('item_season.channel_season', 'cs')
        .leftJoinAndSelect('item.item_season_episode', 'item_season_episode')
        .leftJoinAndSelect('item.channel', 'channel')
        .leftJoinAndSelect('channel.channel_images', 'channel_images')
        .leftJoinAndSelect('item.live_item', 'live_item')
        .leftJoinAndSelect('item.item_flag_status', 'item_flag_status')
        .where('item.channel_id = :channel_id', { channel_id: item.channel.id })
        .andWhere('live_item.id IS NULL')
        .andWhere('item_flag_status.id = :status', { status: ItemFlagStatusStatusEnum.Active });
    };

    let finalResults: Item[];

    if (currentSeasonNumber !== -1) {
      // Current item has an actual season number
      // Query for items with actual season numbers
      const seasonedQuery = createBaseQueryBuilder().andWhere('cs.number IS NOT NULL');

      if (order === 'forward') {
        seasonedQuery
          .andWhere(
            new Brackets((qb) => {
              qb.where('cs.number > :seasonNum', { seasonNum: currentSeasonNumber }).orWhere(
                new Brackets((qb2) => {
                  qb2
                    .where('cs.number = :seasonNum', { seasonNum: currentSeasonNumber })
                    .andWhere('item_season_episode.number > :episodeNum', {
                      episodeNum: currentEpisodeNumber,
                    });
                })
              );
            })
          )
          .orderBy('cs.number', 'ASC')
          .addOrderBy('item_season_episode.number', 'ASC');
      } else {
        // backward
        seasonedQuery
          .andWhere(
            new Brackets((qb) => {
              qb.where('cs.number < :seasonNum', { seasonNum: currentSeasonNumber }).orWhere(
                new Brackets((qb2) => {
                  qb2
                    .where('cs.number = :seasonNum', { seasonNum: currentSeasonNumber })
                    .andWhere('item_season_episode.number < :episodeNum', {
                      episodeNum: currentEpisodeNumber,
                    });
                })
              );
            })
          )
          .orderBy('cs.number', 'DESC')
          .addOrderBy('item_season_episode.number', 'DESC');
      }

      seasonedQuery.limit(LIMIT);
      const seasonedResults = (await seasonedQuery.getRawAndEntities()).entities;
      finalResults = seasonedResults;

      // If we have fewer than 20 items and direction is backward, fill with -1 season items
      if (order === 'backward' && finalResults.length < LIMIT) {
        const remaining = LIMIT - finalResults.length;
        const unseasonedQuery = createBaseQueryBuilder()
          .andWhere('cs.number IS NULL')
          .andWhere('item.pub_date IS NOT NULL')
          .orderBy('item.pub_date', 'ASC')
          .limit(remaining);

        const unseasonedResults = (await unseasonedQuery.getRawAndEntities()).entities;
        finalResults = [...finalResults, ...unseasonedResults];
      }
    } else {
      // Current item does NOT have an actual season number (it's -1)
      if (order === 'forward') {
        // Query -1 items first
        const unseasonedQuery = createBaseQueryBuilder()
          .andWhere('cs.number IS NULL')
          .andWhere('item.pub_date IS NOT NULL');

        if (currentPubDate) {
          unseasonedQuery.andWhere('item.pub_date < :currentPubDate', { currentPubDate });
        }

        unseasonedQuery.orderBy('item.pub_date', 'DESC').limit(LIMIT);

        const unseasonedResults = (await unseasonedQuery.getRawAndEntities()).entities;
        finalResults = unseasonedResults;

        // If we have fewer than 20 items, fill with actual season items
        if (finalResults.length < LIMIT) {
          const remaining = LIMIT - finalResults.length;
          const seasonedQuery = createBaseQueryBuilder()
            .andWhere('cs.number IS NOT NULL')
            .orderBy('cs.number', 'ASC')
            .addOrderBy('item_season_episode.number', 'ASC')
            .limit(remaining);

          const seasonedResults = (await seasonedQuery.getRawAndEntities()).entities;
          finalResults = [...finalResults, ...seasonedResults];
        }
      } else {
        // backward
        // Only query -1 items
        const unseasonedQuery = createBaseQueryBuilder()
          .andWhere('cs.number IS NULL')
          .andWhere('item.pub_date IS NOT NULL');

        if (currentPubDate) {
          unseasonedQuery.andWhere('item.pub_date > :currentPubDate', { currentPubDate });
        }

        unseasonedQuery.orderBy('item.pub_date', 'ASC').limit(LIMIT);

        const unseasonedResults = (await unseasonedQuery.getRawAndEntities()).entities;
        finalResults = unseasonedResults;
      }
    }

    return finalResults.slice(0, LIMIT);
  }

  async getManyByChannelShuffle(
    channel: Channel,
    shuffleHash: string,
    options?: FindManyOptions<Item>
  ): Promise<Item[]> {
    if (!channel) {
      return [];
    }

    if (!shuffleHash) {
      throw new Error('shuffleHash is required when order is "shuffle"');
    }

    const skip = options?.skip ?? 0;
    const take = options?.take ?? PAGINATION.DEFAULT_LIMIT;

    const createBaseQueryBuilder = () => {
      return this.repositoryRead
        .createQueryBuilder('item')
        .leftJoinAndSelect('item.item_about', 'item_about')
        .leftJoinAndSelect('item_about.item_itunes_episode_type', 'item_itunes_episode_type')
        .leftJoinAndSelect('item.item_enclosures', 'item_enclosures')
        .leftJoinAndSelect('item_enclosures.item_enclosure_sources', 'item_enclosure_sources')
        .leftJoinAndSelect('item.item_images', 'item_images')
        .leftJoinAndSelect('item.item_season', 'item_season')
        .leftJoinAndSelect('item_season.channel_season', 'cs')
        .leftJoinAndSelect('item.item_season_episode', 'item_season_episode')
        .leftJoinAndSelect('item.channel', 'channel')
        .leftJoinAndSelect('channel.channel_images', 'channel_images')
        .leftJoinAndSelect('item.live_item', 'live_item')
        .leftJoinAndSelect('item.item_flag_status', 'item_flag_status')
        .where('item.channel_id = :channel_id', { channel_id: channel.id })
        .andWhere('live_item.id IS NULL')
        .andWhere('item_flag_status.id = :status', { status: ItemFlagStatusStatusEnum.Active });
    };

    // Use a deterministic random order based on shuffleHash
    const query = createBaseQueryBuilder()
      .addSelect('MD5(item.id::text || (:shuffleHash)::text)', 'shuffle_order')
      .setParameter('shuffleHash', String(shuffleHash))
      .orderBy('shuffle_order', 'ASC')
      .skip(skip)
      .take(take);

    return (await query.getRawAndEntities()).entities;
  }

  async getManyByChannelBySeason(
    channel: Channel,
    order: 'forward' | 'backward',
    options?: FindManyOptions<Item>
  ): Promise<Item[]> {
    if (!channel) {
      return [];
    }

    const skip = options?.skip ?? 0;
    const take = options?.take ?? PAGINATION.DEFAULT_LIMIT;

    const createBaseQueryBuilder = () => {
      return this.repositoryRead
        .createQueryBuilder('item')
        .leftJoinAndSelect('item.item_about', 'item_about')
        .leftJoinAndSelect('item_about.item_itunes_episode_type', 'item_itunes_episode_type')
        .leftJoinAndSelect('item.item_enclosures', 'item_enclosures')
        .leftJoinAndSelect('item_enclosures.item_enclosure_sources', 'item_enclosure_sources')
        .leftJoinAndSelect('item.item_images', 'item_images')
        .leftJoinAndSelect('item.item_season', 'item_season')
        .leftJoinAndSelect('item_season.channel_season', 'cs')
        .leftJoinAndSelect('item.item_season_episode', 'item_season_episode')
        .leftJoinAndSelect('item.channel', 'channel')
        .leftJoinAndSelect('channel.channel_images', 'channel_images')
        .leftJoinAndSelect('item.live_item', 'live_item')
        .leftJoinAndSelect('item.item_flag_status', 'item_flag_status')
        .where('item.channel_id = :channel_id', { channel_id: channel.id })
        .andWhere('live_item.id IS NULL')
        .andWhere('item_flag_status.id = :status', { status: ItemFlagStatusStatusEnum.Active });
    };

    let finalResults: Item[];

    if (order === 'forward') {
      // Forward = unseasoned items first (DESC pub_date), then seasoned items (ASC season/episode)
      const unseasonedQuery = createBaseQueryBuilder()
        .andWhere('cs.number IS NULL')
        .andWhere('item.pub_date IS NOT NULL')
        .orderBy('item.pub_date', 'DESC')
        .skip(skip)
        .take(take);

      const unseasonedResults = (await unseasonedQuery.getRawAndEntities()).entities;
      finalResults = unseasonedResults;

      if (finalResults.length < take) {
        const remaining = take - finalResults.length;
        const unseasonedCount = await this.repositoryRead
          .createQueryBuilder('item')
          .leftJoin('item.item_season', 'item_season')
          .leftJoin('item_season.channel_season', 'cs')
          .leftJoin('item.live_item', 'live_item')
          .leftJoin('item.item_flag_status', 'item_flag_status')
          .where('item.channel_id = :channel_id', { channel_id: channel.id })
          .andWhere('live_item.id IS NULL')
          .andWhere('item_flag_status.id = :status', { status: ItemFlagStatusStatusEnum.Active })
          .andWhere('cs.number IS NULL')
          .andWhere('item.pub_date IS NOT NULL')
          .getCount();

        const seasonedSkip = Math.max(0, skip - unseasonedCount);

        const seasonedQuery = createBaseQueryBuilder()
          .andWhere('cs.number IS NOT NULL')
          .orderBy('cs.number', 'ASC')
          .addOrderBy('item_season_episode.number', 'ASC')
          .skip(seasonedSkip)
          .take(remaining);

        const seasonedResults = (await seasonedQuery.getRawAndEntities()).entities;
        finalResults = [...finalResults, ...seasonedResults];
      }
    } else {
      // Backward = seasoned items first (DESC season/episode), then unseasoned items (ASC pub_date)
      const seasonedQuery = createBaseQueryBuilder()
        .andWhere('cs.number IS NOT NULL')
        .orderBy('cs.number', 'DESC')
        .addOrderBy('item_season_episode.number', 'DESC')
        .skip(skip)
        .take(take);

      const seasonedResults = (await seasonedQuery.getRawAndEntities()).entities;
      finalResults = seasonedResults;

      if (finalResults.length < take) {
        const remaining = take - finalResults.length;
        const seasonedCount = await this.repositoryRead
          .createQueryBuilder('item')
          .leftJoin('item.item_season', 'item_season')
          .leftJoin('item_season.channel_season', 'cs')
          .leftJoin('item.live_item', 'live_item')
          .leftJoin('item.item_flag_status', 'item_flag_status')
          .where('item.channel_id = :channel_id', { channel_id: channel.id })
          .andWhere('live_item.id IS NULL')
          .andWhere('item_flag_status.id = :status', { status: ItemFlagStatusStatusEnum.Active })
          .andWhere('cs.number IS NOT NULL')
          .getCount();

        const unseasonedSkip = Math.max(0, skip - seasonedCount);

        const unseasonedQuery = createBaseQueryBuilder()
          .andWhere('cs.number IS NULL')
          .andWhere('item.pub_date IS NOT NULL')
          .orderBy('item.pub_date', 'ASC')
          .skip(unseasonedSkip)
          .take(remaining);

        const unseasonedResults = (await unseasonedQuery.getRawAndEntities()).entities;
        finalResults = [...finalResults, ...unseasonedResults];
      }
    }

    return finalResults;
  }

  async getManyByChannelWithLiveItem(
    channel: Channel,
    options?: FindManyOptions<Item>
  ): Promise<Item[]> {
    return this.repositoryRead.find({
      where: {
        channel: { id: channel.id },
        live_item: {
          id: Not(IsNull()),
        },
        item_flag_status: {
          id: ItemFlagStatusStatusEnum.Active,
        },
      },
      ...options,
    });
  }

  async getManyByChannels(
    channel_ids: number[],
    itemType: 'normal' | 'live-item',
    liveItemType: 'pending' | 'live' | 'ended' | null,
    options?: FindManyOptions<Item>,
    listOptions?: { excludeIds?: number[] }
  ): Promise<Item[]> {
    const idFilter = resolveIdListFilter(undefined, listOptions?.excludeIds);
    if (idFilter.empty) {
      return [];
    }
    const live_item_status_id = getLiveItemStatusEnumValue(liveItemType);

    const channelWhere: FindOptionsWhere<Channel> = {
      id: In(channel_ids),
      channel_about: {
        id: Not(IsNull()),
      },
    };

    const liveItemWhere: FindOptionsWhere<LiveItem> = {
      id: itemType === 'live-item' ? Not(IsNull()) : IsNull(),
      ...(live_item_status_id ? { live_item_status_id: Equal(live_item_status_id) } : {}),
    };

    const buildWhere = (live_item: FindOptionsWhere<LiveItem>): FindOptionsWhere<Item> => ({
      channel: channelWhere,
      live_item,
      item_flag_status: {
        id: ItemFlagStatusStatusEnum.Active,
      },
    });

    const where =
      liveItemType === 'ended'
        ? buildEndedLiveItemTimeVariants().map((variant) =>
            buildWhere({ ...liveItemWhere, ...variant })
          )
        : liveItemType === 'pending'
          ? buildWhere({ ...liveItemWhere, ...buildPendingLiveItemTimeWhere() })
          : liveItemType === 'live'
            ? buildCurrentLiveItemTimeVariants().map((variant) =>
                buildWhere({ ...liveItemWhere, ...variant })
              )
            : buildWhere(liveItemWhere);

    if (idFilter.id !== undefined) {
      const id = idFilter.id;
      const whereWithIds = Array.isArray(where)
        ? where.map((entry) => ({ ...entry, id }))
        : { ...where, id };
      return this.repositoryRead.find({
        ...options,
        where: whereWithIds,
      });
    }

    return this.repositoryRead.find({
      ...options,
      where,
    });
  }

  /**
   * Live items, latest start first, then scheduled items, soonest start first. Scheduled items
   * whose start is more than a day past are left out. A live item whose end is more than a day
   * past is left out; a live item with no end stays. `channelIds` null lists public channels;
   * an empty array lists nothing.
   */
  async getManyUpcomingLiveItems(
    config: FindManyOptions<Item>,
    params: {
      channelIds: number[] | null;
      mediumType: QueryParamsMedium | null;
      titleTerm?: string;
      idTexts?: string[];
    }
  ): Promise<Item[]> {
    const { channelIds, mediumType, titleTerm, idTexts } = params;
    if (channelIds !== null && channelIds.length === 0) {
      return [];
    }

    const acceptedIds = idTexts === undefined ? undefined : acceptedDirectoryFilterIds(idTexts);
    if (acceptedIds !== undefined && acceptedIds.length === 0) {
      return [];
    }

    const mediumIds =
      channelIds === null && mediumType ? getMediumIdArrayFromType(mediumType) : null;
    const channelWhere: FindOptionsWhere<Channel> =
      channelIds === null
        ? {
            channel_about: { id: Not(IsNull()) },
            feed: { feed_policy: { public_visible: true } },
            ...(mediumIds ? { medium_id: In(mediumIds) } : {}),
          }
        : {
            channel_about: { id: Not(IsNull()) },
            id: In(channelIds),
          };

    const directoryWhere: FindOptionsWhere<Item> = {
      ...(acceptedIds !== undefined ? { id_text: In(acceptedIds) } : {}),
      ...(acceptedIds === undefined && titleTerm !== undefined && titleTerm !== ''
        ? { title: titleContains(titleTerm) }
        : {}),
    };

    const liveWhere: FindOptionsWhere<Item>[] = buildCurrentLiveItemTimeVariants().map(
      (variant) => ({
        ...directoryWhere,
        channel: channelWhere,
        live_item: {
          live_item_status_id: Equal(LiveItemStatusEnum.Live),
          ...variant,
        },
        item_flag_status: { id: ItemFlagStatusStatusEnum.Active },
      })
    );
    const pendingWhere: FindOptionsWhere<Item> = {
      ...directoryWhere,
      channel: channelWhere,
      live_item: {
        live_item_status_id: Equal(LiveItemStatusEnum.Pending),
        ...buildPendingLiveItemTimeWhere(),
      },
      item_flag_status: { id: ItemFlagStatusStatusEnum.Active },
    };

    if (acceptedIds !== undefined) {
      // These ids are already one page. The upcoming window still drops an id outside it, and
      // the rows come back in the given id order.
      const { skip: _skip, take: _take, ...idTextConfig } = config;
      const liveItems = await this.repositoryRead.find({
        ...idTextConfig,
        where: liveWhere,
      });
      const pendingItems = await this.repositoryRead.find({
        ...idTextConfig,
        where: pendingWhere,
      });
      return orderByIdTexts([...liveItems, ...pendingItems], acceptedIds, (item) => item.id_text);
    }

    const liveCount = await this.repositoryRead.count({ where: liveWhere });
    const segments = splitUpcomingLiveItemsPage({
      skip: config.skip ?? 0,
      take: config.take ?? PAGINATION.DEFAULT_LIMIT,
      liveCount,
    });

    const liveItems = segments.live
      ? await this.repositoryRead.find({
          ...config,
          where: liveWhere,
          order: { live_item: { start_time: 'DESC' }, id: 'ASC' },
          skip: segments.live.skip,
          take: segments.live.take,
        })
      : [];
    const pendingItems = segments.pending
      ? await this.repositoryRead.find({
          ...config,
          where: pendingWhere,
          order: { live_item: { start_time: 'ASC' }, id: 'ASC' },
          skip: segments.pending.skip,
          take: segments.pending.take,
        })
      : [];

    return [...liveItems, ...pendingItems];
  }

  async getManyByChannelsWithLiveItem(
    channels: Channel[],
    options?: FindManyOptions<Item>
  ): Promise<Item[]> {
    return this.repositoryRead.find({
      where: {
        channel: findWhereChannelIds(channels),
        live_item: {
          id: Not(IsNull()),
        },
        item_flag_status: {
          id: ItemFlagStatusStatusEnum.Active,
        },
      },
      ...options,
    });
  }

  async update(
    channel: Channel,
    item_flag_status_id: ItemFlagStatusStatusEnum,
    dto: ItemDto
  ): Promise<Item> {
    let item = await this.getBy(channel, {
      guid_enclosure_url: dto.guid_enclosure_url,
      guid: dto.guid,
    });

    const itemFlagStatusService = new ItemFlagStatusService();
    const item_flag_status = await itemFlagStatusService.get(item_flag_status_id);
    if (!item_flag_status) {
      throw new Error(`ItemService.update: item status ${item_flag_status_id} not found`);
    }

    if (!item) {
      item = new Item();
      item.guid = dto.guid;
      item.item_flag_status = item_flag_status;
      item.guid_enclosure_url = dto.guid_enclosure_url;
      item.channel = channel;
      item = await this.repositoryReadWrite.save(item);
    }

    item.item_flag_status = item_flag_status;
    if (
      item_flag_status_id === ItemFlagStatusStatusEnum.Active &&
      item.archived_slimmed_at !== null &&
      item.archived_slimmed_at !== undefined
    ) {
      item.archived_slimmed_at = null;
    }

    item = applyProperties(item, dto);

    const saved = await this.repositoryReadWrite.save(item);
    noteFeedSync(channel.feed_id);
    return saved;
  }

  async updateFlagStatus(item: Item, item_flag_status_id: ItemFlagStatusStatusEnum): Promise<Item> {
    const itemFlagStatusService = new ItemFlagStatusService();
    const item_flag_status = await itemFlagStatusService.get(item_flag_status_id);

    if (!item_flag_status) {
      throw new Error(`ItemService.updateFlagStatus: item status ${item_flag_status_id} not found`);
    }

    item.item_flag_status = item_flag_status;

    const saved = await this.repositoryReadWrite.save(item);
    await noteDirectoryFilterParentFeeds([saved]);
    return saved;
  }

  async updateManyFlagStatus(
    items: Item[],
    item_flag_status_id: ItemFlagStatusStatusEnum
  ): Promise<Item[]> {
    const itemFlagStatusService = new ItemFlagStatusService();
    const item_flag_status = await itemFlagStatusService.get(item_flag_status_id);

    if (!item_flag_status) {
      throw new Error(
        `ItemService.updateManyFlagStatus: item status ${item_flag_status_id} not found`
      );
    }

    for (const item of items) {
      item.item_flag_status = item_flag_status;
    }

    const saved = await this.repositoryReadWrite.save(items);
    await noteDirectoryFilterParentFeeds(saved);
    return saved;
  }

  async delete(id: number): Promise<void> {
    await this.deleteMany([id]);
  }

  /** Clips and playlist entries pointing at these items keep a snapshot of what they referenced. */
  async deleteMany(ids: number[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }

    const removed = await AppDataSourceReadWrite.transaction(async (manager) => {
      const targets = await readRemovedDirectoryTargets(manager, ids);
      await captureRemovedReferences(ids, manager);
      await manager.delete(Item, ids);
      return targets;
    });

    for (const feedId of removed.feedIds) {
      noteFeedSync(feedId);
    }
    for (const itemIdText of removed.itemIdTexts) {
      noteDirectoryFilter({ kind: 'item', id: itemIdText, op: 'delete', wait: false });
    }
    for (const clipIdText of removed.clipIdTexts) {
      noteDirectoryFilter({ kind: 'clip', id: clipIdText, op: 'delete', wait: false });
    }
    await flushDirectoryFilterPending();
  }
}

export const itemGetManyRelations: FindOptionsRelations<Item> = findOptionsRelationsFromPaths<Item>(
  [
    'item_about',
    'item_about.item_itunes_episode_type',
    'item_chat',
    'item_description',
    'item_enclosures',
    'item_enclosures.item_enclosure_integrity',
    'item_enclosures.item_enclosure_sources',
    'item_images',
    'item_persons',
    'item_season',
    'item_season.channel_season',
    'live_item',
    'live_item.live_item_status',
  ]
);

export const subItemGetManyRelations: FindOptionsRelations<StatsPopularityItem> =
  findOptionsRelationsFromPaths<StatsPopularityItem>([
    'item',
    'item.item_about',
    'item.item_chat',
    'item.item_description',
    'item.item_enclosures',
    'item.item_enclosures.item_enclosure_integrity',
    'item.item_enclosures.item_enclosure_sources',
    'item.item_images',
    'item.item_persons',
    'item.item_season',
    'item.item_season.channel_season',
    'item.live_item',
  ]);

export const itemGetManyRelationsWithChannel: FindOptionsRelations<Item> =
  mergeFindOptionsRelations<Item>(itemGetManyRelations, [
    'channel',
    'channel.channel_images',
    'channel.channel_about',
  ]);

export const subItemGetManyRelationsWithChannel: FindOptionsRelations<StatsPopularityItem> =
  mergeFindOptionsRelations<StatsPopularityItem>(subItemGetManyRelations, [
    'item.channel',
    'item.channel.channel_images',
  ]);

export const itemGetOneRelations: FindOptionsRelations<Item> = {
  item_about: true,
  item_chapters_feed: true,
  item_chat: true,
  item_content_links: true,
  item_description: true,
  item_enclosures: true,
  item_fundings: true,
  item_images: true,
  item_license: true,
  item_location: true,
  item_persons: true,
  item_season: true,
  item_social_interacts: true,
  item_soundbites: true,
  item_transcripts: true,
  item_txts: true,
  item_values: true,
  // `DTOLiveItem.live_item_status` is non-optional, and consumers such as the livestream detail
  // play button read the nested id, so the single-item shape has to match `itemGetManyRelations`.
  live_item: { live_item_status: true },
};

const getItemOneToOneRelations = (relations: FindOptionsRelations<Item>) => {
  const channelRelation = relations.channel;
  // Forwarded rather than collapsed to `true` so a caller asking for `live_item.live_item_status`
  // gets it; collapsing drops the nested status the DTO declares as always present.
  const liveItemRelation = relations.live_item;
  const oneToOneRelations: FindOptionsRelations<Item> = {
    ...(channelRelation ? { channel: channelRelation } : {}),
    ...(relations.item_about ? { item_about: { item_itunes_episode_type: true } } : {}),
    ...(relations.item_chat ? { item_chat: true } : {}),
    ...(relations.item_description ? { item_description: true } : {}),
    ...(relations.item_license ? { item_license: true } : {}),
    ...(relations.item_location ? { item_location: true } : {}),
    ...(relations.item_season ? { item_season: { channel_season: true } } : {}),
    ...(liveItemRelation ? { live_item: liveItemRelation } : {}),
  };

  return oneToOneRelations;
};
