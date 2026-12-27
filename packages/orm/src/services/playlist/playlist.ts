import { getDataSourceReadWrite } from '@orm/context.js';
import { Playlist } from '@orm/entities/playlist/playlist.js';
import { PlaylistResource } from '@orm/entities/playlist/playlistResource.js';
import { PlaylistTag, PlaylistTagAssignment } from '@orm/entities/playlist/playlistTag.js';
import {
  acceptedDirectoryFilterIds,
  containsLikePattern,
  orderByIdTexts,
  titleContains,
} from '@orm/lib/directoryFilterTerm.js';
import { AccountService } from '@orm/services/account/account.js';
import { BaseManyService } from '@orm/services/base/baseManyService.js';
import { ClipService } from '@orm/services/clip.js';
import {
  flushDirectoryFilterPending,
  noteDirectoryFilter,
} from '@orm/services/directoryFilter/directoryFilterIndexNote.js';
import { ItemService } from '@orm/services/item/item.js';
import type { EntityManager, FindManyOptions, FindOneOptions, SelectQueryBuilder } from 'typeorm';
import { Equal, In, Not } from 'typeorm';

import type { MediumEnum, QueryParamsQueueMedium } from '@podverse/helpers';
import {
  getQueueMediumIdFromType,
  MediumEnum as MediumId,
  SharableStatusEnum,
} from '@podverse/helpers';

import {
  foldedPlaylistTagName,
  playlistRawIntegerId,
  playlistSortDirection,
} from './playlistListQueryHelpers.js';
import { PlaylistResourceService } from './playlistResource.js';
import {
  omitUnlistedPlaylistListFields,
  PUBLIC_PLAYLIST_LIST_RELATIONS,
  PUBLIC_PLAYLIST_LIST_SELECT,
} from './publicPlaylistListSelect.js';

export type PlaylistDto = {
  title?: string;
  description?: string;
  medium_id: MediumEnum;
  sharable_status_id: SharableStatusEnum;
  is_default_likes?: boolean;
};

/** User-facing playlist PATCH: medium is not mutable after create. */
export type PlaylistUserUpdateDto = {
  title?: string;
  description?: string;
  sharable_status_id: SharableStatusEnum;
};

export type LikesMembershipQueryDto = {
  item_id_texts?: string[];
  clip_id_texts?: string[];
  add_by_rss_hash_ids?: string[];
};

export type LikesMembershipResult = {
  item_id_texts: string[];
  clip_id_texts: string[];
  add_by_rss_hash_ids: string[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function playlistPageOrderColumn(column: string): string {
  switch (column) {
    case 'id':
    case 'id_text':
    case 'last_updated':
      return `playlist.${column}`;
    default:
      throw new Error('Playlist list order is not supported');
  }
}

function applyPlaylistPageOrder(
  qb: SelectQueryBuilder<Playlist>,
  order: FindManyOptions<Playlist>['order']
): void {
  if (order === undefined) {
    return;
  }
  for (const [column, direction] of Object.entries(order)) {
    qb.addOrderBy(
      playlistPageOrderColumn(column),
      playlistSortDirection(direction, 'Playlist list order is not supported')
    );
  }
}

function playlistIdsFromRaw(value: unknown): number[] {
  if (!Array.isArray(value)) {
    throw new Error('Playlist tag page did not return rows');
  }
  const ids: number[] = [];
  for (const row of value) {
    if (!isRecord(row)) {
      throw new Error('Playlist tag page is missing a playlist id');
    }
    const id = playlistRawIntegerId(row.id);
    if (id === null) {
      throw new Error('Playlist tag page is missing a playlist id');
    }
    ids.push(id);
  }
  return ids;
}

/** A public playlist with a non-blank title is a directory document. */
function playlistIsDirectoryDocument(
  playlist: Pick<Playlist, 'sharable_status_id' | 'title'>
): boolean {
  const title = typeof playlist.title === 'string' ? playlist.title.trim() : '';
  return playlist.sharable_status_id === SharableStatusEnum.Public && title !== '';
}

async function notePlaylistDirectorySync(saved: Playlist, previousIndexed: boolean): Promise<void> {
  const savedIndexed = playlistIsDirectoryDocument(saved);
  if (savedIndexed) {
    noteDirectoryFilter({
      kind: 'playlist',
      id: saved.id_text,
      op: 'sync',
      wait: false,
    });
  } else if (previousIndexed) {
    noteDirectoryFilter({
      kind: 'playlist',
      id: saved.id_text,
      op: 'sync',
      wait: true,
    });
  } else {
    return;
  }
  await flushDirectoryFilterPending();
}

export class PlaylistService extends BaseManyService<Playlist, 'account'> {
  private accountService: AccountService;
  private itemService: ItemService;
  private clipService: ClipService;

  constructor(transactionalEntityManager?: EntityManager) {
    super(Playlist, 'account', transactionalEntityManager);
    this.accountService = new AccountService();
    this.itemService = new ItemService();
    this.clipService = new ClipService(transactionalEntityManager);
  }

  private static getLikePlaylistMediumId(sourceMediumId: number): MediumEnum {
    return sourceMediumId === MediumId.Music || sourceMediumId === MediumId.PublisherMusic
      ? MediumId.Music
      : MediumId.AV;
  }

  async create(account_id: number, dto: PlaylistDto): Promise<Playlist> {
    const account = await this.accountService.get(account_id);
    if (!account) {
      throw new Error('Account not found.');
    }

    const whereKeys: (keyof Playlist)[] = [];
    const saved = await this._update(account, whereKeys, dto);
    await notePlaylistDirectorySync(saved, false);
    return saved;
  }

  async update(
    account_id: number,
    playlist_id_text: string,
    dto: PlaylistUserUpdateDto
  ): Promise<Playlist> {
    const account = await this.accountService.get(account_id);
    if (!account) {
      throw new Error('Account not found.');
    }

    const playlist = await this._get(account, { id_text: playlist_id_text });
    if (!playlist) {
      throw new Error('Playlist not found.');
    }

    const whereKeys: (keyof Playlist)[] = ['id'];
    const previousIndexed = playlistIsDirectoryDocument(playlist);
    const saved = await this._update(account, whereKeys, dto, undefined, playlist);
    await notePlaylistDirectorySync(saved, previousIndexed);
    return saved;
  }

  async updateLastUpdatedAndItemCount(playlist_id_text: string): Promise<Playlist> {
    const playlist = await this.repositoryRead.findOne({ where: { id_text: playlist_id_text } });
    if (!playlist) {
      throw new Error('Playlist not found.');
    }

    const playlistResourceService = new PlaylistResourceService();
    const itemCount = await playlistResourceService.getAllByPlaylistIdTextCount(playlist_id_text);
    playlist.item_count = itemCount;
    playlist.last_updated = new Date();
    return this.repositoryReadWrite.save(playlist);
  }

  async delete(account_id: number, playlist_id_text: string): Promise<void> {
    const account = await this.accountService.get(account_id);
    if (!account) {
      throw new Error('Account not found.');
    }

    const playlist = await this._get(account, { id_text: playlist_id_text });
    if (playlist === null) {
      return;
    }
    const wasIndexed = playlistIsDirectoryDocument(playlist);
    // Remove the playlist and any catalog tags it alone references in one commit.
    await getDataSourceReadWrite().transaction(async (manager) => {
      const tagRows = await manager.query(
        `SELECT DISTINCT playlist_tag_id
         FROM playlist_tag_assignment
         WHERE playlist_id = $1`,
        [playlist.id]
      );
      const tagIds = Array.isArray(tagRows)
        ? tagRows
            .filter(isRecord)
            .map((row) => playlistRawIntegerId(row.playlist_tag_id))
            .filter((id): id is number => id !== null)
        : [];
      await manager.query(`DELETE FROM playlist WHERE id = $1`, [playlist.id]);
      if (tagIds.length === 0) {
        return;
      }
      await manager.query(
        `DELETE FROM playlist_tag
         WHERE id = ANY($1::int[])
           AND NOT EXISTS (
             SELECT 1
             FROM playlist_tag_assignment
             WHERE playlist_tag_assignment.playlist_tag_id = playlist_tag.id
           )`,
        [tagIds]
      );
    });
    if (!wasIndexed) {
      return;
    }
    noteDirectoryFilter({
      kind: 'playlist',
      id: playlist_id_text,
      op: 'delete',
      wait: true,
    });
    await flushDirectoryFilterPending();
  }

  async getByIdText(
    playlist_id_text: string,
    options?: FindOneOptions<Playlist>
  ): Promise<Playlist | null> {
    return this.repositoryRead.findOne({
      where: { id_text: playlist_id_text },
      ...options,
    });
  }

  async getManyPublic(options?: FindManyOptions<Playlist>): Promise<Playlist[]> {
    return this.repositoryRead.find({
      where: {
        ...options?.where,
        sharable_status_id: SharableStatusEnum.Public,
      },
      ...options,
    });
  }

  async getManyPublicForList(
    queueMediumType: QueryParamsQueueMedium | null,
    options: Pick<FindManyOptions<Playlist>, 'order' | 'skip' | 'take'>,
    tagName: string | null = null,
    listFilter?: {
      titleTerm?: string;
      idTexts?: string[];
    }
  ): Promise<Playlist[]> {
    const requestedIds = listFilter?.idTexts;
    const acceptedIds =
      requestedIds === undefined ? undefined : acceptedDirectoryFilterIds(requestedIds);
    if (acceptedIds !== undefined && acceptedIds.length === 0) {
      return [];
    }

    const rawTitleTerm = acceptedIds === undefined ? listFilter?.titleTerm : undefined;
    const titleTerm = rawTitleTerm !== undefined && rawTitleTerm !== '' ? rawTitleTerm : undefined;
    const medium_id = getQueueMediumIdFromType(queueMediumType);
    const foldedTag = foldedPlaylistTagName(tagName);
    let pageOptions: Pick<FindManyOptions<Playlist>, 'order' | 'skip' | 'take'> = options;
    if (acceptedIds !== undefined) {
      // Hit ids are already one page. Skip and take stay off so paging cannot drop a hit
      // before that id order is applied.
      pageOptions = options.order === undefined ? {} : { order: options.order };
    }
    const tagFilter =
      acceptedIds !== undefined
        ? { idTexts: acceptedIds }
        : titleTerm !== undefined
          ? { titleTerm }
          : undefined;
    // A folded tag pages matching playlist ids, then loads those rows. Without a tag, the list
    // query does not join assignments, so skip and take count playlist rows.
    const playlists =
      foldedTag === null
        ? await this.repositoryRead.find({
            ...pageOptions,
            select: PUBLIC_PLAYLIST_LIST_SELECT,
            relations: PUBLIC_PLAYLIST_LIST_RELATIONS,
            where: {
              sharable_status_id: SharableStatusEnum.Public,
              ...(medium_id ? { medium_id: Equal(medium_id) } : {}),
              ...(acceptedIds !== undefined ? { id_text: In(acceptedIds) } : {}),
              ...(titleTerm !== undefined ? { title: titleContains(titleTerm) } : {}),
            },
          })
        : await this.loadPublicListForTag(medium_id, pageOptions, foldedTag, tagFilter);
    for (const playlist of playlists) {
      omitUnlistedPlaylistListFields(playlist);
    }
    if (acceptedIds !== undefined) {
      return orderByIdTexts(playlists, acceptedIds, (playlist) => playlist.id_text);
    }
    return playlists;
  }

  private async loadPublicListForTag(
    mediumId: number | null,
    options: Pick<FindManyOptions<Playlist>, 'order' | 'skip' | 'take'>,
    foldedTag: string,
    filter?: {
      titleTerm?: string;
      idTexts?: readonly string[];
    }
  ): Promise<Playlist[]> {
    const qb = this.repositoryRead
      .createQueryBuilder('playlist')
      .innerJoin(PlaylistTagAssignment, 'assignment', 'assignment.playlist_id = playlist.id')
      .innerJoin(
        PlaylistTag,
        'playlist_tag',
        'playlist_tag.id = assignment.playlist_tag_id AND playlist_tag.name = :tagName',
        { tagName: foldedTag }
      )
      .where('playlist.sharable_status_id = :publicStatus', {
        publicStatus: SharableStatusEnum.Public,
      })
      .select('playlist.id', 'id');
    if (mediumId) {
      qb.andWhere('playlist.medium_id = :mediumId', { mediumId });
    }
    const idTexts = filter?.idTexts;
    if (idTexts !== undefined) {
      qb.andWhere('playlist.id_text IN (:...directoryFilterIds)', {
        directoryFilterIds: [...idTexts],
      });
    } else if (filter?.titleTerm !== undefined && filter.titleTerm !== '') {
      qb.andWhere("playlist.title ILIKE :directoryFilterTerm ESCAPE '\\'", {
        directoryFilterTerm: containsLikePattern(filter.titleTerm),
      });
    }
    // One tag name matches each playlist once, so limit and offset page playlists.
    applyPlaylistPageOrder(qb, options.order);
    if (idTexts === undefined) {
      if (typeof options.skip === 'number') {
        qb.offset(options.skip);
      }
      if (typeof options.take === 'number') {
        qb.limit(options.take);
      }
    }

    const ids = playlistIdsFromRaw(await qb.getRawMany());
    if (ids.length === 0) {
      return [];
    }
    const playlists = await this.repositoryRead.find({
      select: PUBLIC_PLAYLIST_LIST_SELECT,
      relations: PUBLIC_PLAYLIST_LIST_RELATIONS,
      where: { id: In(ids) },
    });
    const byId = new Map(playlists.map((playlist) => [playlist.id, playlist]));
    const ordered: Playlist[] = [];
    for (const id of ids) {
      const playlist = byId.get(id);
      if (playlist !== undefined) {
        ordered.push(playlist);
      }
    }
    return ordered;
  }

  async getManyPrivate(
    account_id: number,
    queueMediumType: QueryParamsQueueMedium | null,
    options?: FindManyOptions<Playlist>
  ): Promise<[Playlist[], number]> {
    const medium_id = getQueueMediumIdFromType(queueMediumType);
    const userOrder = options?.order;
    const order: FindManyOptions<Playlist>['order'] = userOrder
      ? {
          is_default_likes: 'DESC',
          ...userOrder,
        }
      : { is_default_likes: 'DESC' };

    return this.repositoryRead.findAndCount({
      ...options,
      order,
      where: {
        ...options?.where,
        account: {
          id: account_id,
        },
        ...(medium_id ? { medium_id: Equal(medium_id) } : {}),
      },
    });
  }

  async getOnePublic(
    playlist_id_text: string,
    options?: FindOneOptions<Playlist>
  ): Promise<Playlist | null> {
    return this.repositoryRead.findOne({
      where: {
        ...options?.where,
        id_text: playlist_id_text,
        sharable_status_id: Not(SharableStatusEnum.Private),
      },
      relations: {
        account: {
          account_profile: true,
        },
      },
      ...options,
    });
  }

  async getOnePrivate(
    account_id_text: string,
    playlist_id_text: string,
    options?: FindOneOptions<Playlist>
  ): Promise<Playlist | null> {
    return this.repositoryRead.findOne({
      where: {
        ...options?.where,
        id_text: playlist_id_text,
        account: { id_text: account_id_text },
      },
      relations: {
        account: {
          account_profile: true,
        },
      },
      ...options,
    });
  }

  async getAllLikesPrivate(account_id: number, includeResources = true) {
    if (!includeResources) {
      return this.repositoryRead.find({
        where: {
          is_default_likes: true,
          account: { id: account_id },
        },
        relations: {
          medium: true,
        },
      });
    }

    const options: FindManyOptions<Playlist> = {
      select: {
        id: true,
        id_text: true,
        medium: true,
        playlist_resources: {
          clip_id: true,
          item_id: true,
          item_soundbite_id: true,
          add_by_rss_hash_id: true,
        },
      },
      where: {
        is_default_likes: true,
        account: { id: account_id },
      },
      relations: { medium: true, playlist_resources: true },
    };

    return this.repositoryRead.find(options);
  }

  async getOrCreateDefaultLikesPlaylist(
    account_id: number,
    medium_id: MediumEnum
  ): Promise<Playlist> {
    const existing = await this.repositoryRead.findOne({
      where: {
        account: { id: account_id },
        medium_id,
        is_default_likes: true,
      },
    });

    if (existing) {
      return existing;
    }

    const account = await this.accountService.get(account_id);
    if (!account) {
      throw new Error('Account not found.');
    }

    try {
      return await this._update(account, ['account', 'medium_id', 'is_default_likes'], {
        medium_id,
        sharable_status_id: SharableStatusEnum.Private,
        is_default_likes: true,
      });
    } catch {
      const retry = await this.repositoryRead.findOne({
        where: {
          account: { id: account_id },
          medium_id,
          is_default_likes: true,
        },
      });
      if (retry) {
        return retry;
      }
      throw new Error('Unable to resolve default likes playlist.');
    }
  }

  async hasItemLike(playlist_id: number, item_id: number): Promise<boolean> {
    const count = await this.repositoryRead.manager.getRepository(PlaylistResource).count({
      where: {
        playlist: { id: playlist_id },
        item: { id: item_id },
      },
    });

    return count > 0;
  }

  async hasClipLike(playlist_id: number, clip_id: number): Promise<boolean> {
    const count = await this.repositoryRead.manager.getRepository(PlaylistResource).count({
      where: {
        playlist: { id: playlist_id },
        clip: { id: clip_id },
      },
    });

    return count > 0;
  }

  /** The hashes among `add_by_rss_hash_ids` that the playlist holds. */
  async getAddByRSSLikeHashIds(
    playlist_id: number,
    add_by_rss_hash_ids: string[]
  ): Promise<string[]> {
    const rows = await this.repositoryRead.manager.getRepository(PlaylistResource).find({
      select: { add_by_rss_hash_id: true },
      where: {
        playlist: { id: playlist_id },
        add_by_rss_hash_id: In(add_by_rss_hash_ids),
      },
    });

    return rows
      .map((row) => row.add_by_rss_hash_id)
      .filter((hashId): hashId is string => typeof hashId === 'string');
  }

  async getLikesMembership(
    account_id: number,
    query: LikesMembershipQueryDto
  ): Promise<LikesMembershipResult> {
    const likesPlaylists = await this.repositoryRead.find({
      where: {
        account: { id: account_id },
        is_default_likes: true,
      },
      select: {
        id: true,
        medium_id: true,
      },
    });

    const avPlaylistId = likesPlaylists.find((playlist) => playlist.medium_id === MediumId.AV)?.id;
    const musicPlaylistId = likesPlaylists.find(
      (playlist) => playlist.medium_id === MediumId.Music
    )?.id;

    const playlistResourceRepo = this.repositoryRead.manager.getRepository(PlaylistResource);

    const membership: LikesMembershipResult = {
      item_id_texts: [],
      clip_id_texts: [],
      add_by_rss_hash_ids: [],
    };

    if (query.item_id_texts && query.item_id_texts.length > 0) {
      const items = await Promise.all(
        query.item_id_texts.map((itemIdText) =>
          this.itemService.getByIdText(itemIdText, { channel: true })
        )
      );

      const itemLookup = new Map<string, { itemId: number; mediumId: MediumEnum }>();
      for (const item of items) {
        if (!item) {
          continue;
        }

        itemLookup.set(item.id_text, {
          itemId: item.id,
          mediumId: PlaylistService.getLikePlaylistMediumId(item.channel.medium_id),
        });
      }

      const itemIds = Array.from(itemLookup.values()).map((value) => value.itemId);
      if (itemIds.length > 0) {
        const matchingResources = await playlistResourceRepo.find({
          where: {
            item: { id: In(itemIds) },
            playlist: {
              id: In([avPlaylistId, musicPlaylistId].filter((id): id is number => Boolean(id))),
            },
          },
          relations: {
            item: true,
            playlist: true,
          },
          select: {
            item: { id: true },
            playlist: { id: true },
          },
        });

        const byItemId = new Set(
          matchingResources.flatMap((resource) =>
            resource.item === null ? [] : [`${resource.item.id}:${resource.playlist.id}`]
          )
        );

        for (const [itemIdText, value] of itemLookup.entries()) {
          const targetPlaylistId =
            value.mediumId === MediumId.Music ? (musicPlaylistId ?? -1) : (avPlaylistId ?? -1);
          if (byItemId.has(`${value.itemId}:${targetPlaylistId}`)) {
            membership.item_id_texts.push(itemIdText);
          }
        }
      }
    }

    if (query.clip_id_texts && query.clip_id_texts.length > 0) {
      const clips = await Promise.all(
        query.clip_id_texts.map((clipIdText) => this.clipService.getByIdText(clipIdText))
      );

      const clipLookup = new Map<string, number>();
      for (const clip of clips) {
        if (clip) {
          clipLookup.set(clip.id_text, clip.id);
        }
      }

      if (avPlaylistId && clipLookup.size > 0) {
        const matchingResources = await playlistResourceRepo.find({
          where: {
            clip: { id: In(Array.from(clipLookup.values())) },
            playlist: { id: avPlaylistId },
          },
          relations: {
            clip: true,
          },
          select: {
            clip: { id: true },
          },
        });

        const likedClipIds = new Set(matchingResources.map((resource) => resource.clip.id));
        for (const [clipIdText, clipId] of clipLookup.entries()) {
          if (likedClipIds.has(clipId)) {
            membership.clip_id_texts.push(clipIdText);
          }
        }
      }
    }

    if (query.add_by_rss_hash_ids && query.add_by_rss_hash_ids.length > 0) {
      const playlistIds = [avPlaylistId, musicPlaylistId].filter((id): id is number => Boolean(id));

      if (playlistIds.length > 0) {
        const matchingResources = await playlistResourceRepo.find({
          where: {
            add_by_rss_hash_id: In(query.add_by_rss_hash_ids),
            playlist: { id: In(playlistIds) },
          },
          select: {
            add_by_rss_hash_id: true,
          },
        });

        const likedHashIds = new Set(
          matchingResources
            .map((resource) => resource.add_by_rss_hash_id)
            .filter((value): value is string => Boolean(value))
        );

        for (const hashId of query.add_by_rss_hash_ids) {
          if (likedHashIds.has(hashId)) {
            membership.add_by_rss_hash_ids.push(hashId);
          }
        }
      }
    }

    return membership;
  }

  async getManyByAccountIdTextAndCount(
    account_id_text: string,
    options?: FindManyOptions<Playlist>
  ): Promise<[Playlist[], number]> {
    return this.repositoryRead.findAndCount({
      ...options,
      where: {
        ...options?.where,
        account: {
          id_text: account_id_text,
        },
      },
    });
  }

  async getManyByAccountIdTextPublicAndCount(
    account_id_text: string,
    options?: FindManyOptions<Playlist>
  ): Promise<[Playlist[], number]> {
    return this.repositoryRead.findAndCount({
      ...options,
      where: {
        ...options?.where,
        account: {
          id_text: account_id_text,
        },
        sharable_status_id: SharableStatusEnum.Public,
      },
    });
  }

  /**
   * Playlist id texts this account owns that currently hold one resource.
   * Directory resources must share the playlist medium. Add by RSS matches either stored hash.
   */
  async getPrivateContainingIdTexts(
    accountId: number,
    target: PlaylistContainsTarget
  ): Promise<string[]> {
    if (target.kind === 'add-by-rss') {
      if (target.hashIds.length === 0) {
        return [];
      }
      const hashPlaceholders = target.hashIds.map((_, index) => `$${index + 2}`).join(', ');
      const rows: unknown = await this.repositoryRead.manager.query(
        `SELECT DISTINCT playlist.id_text AS id_text
         FROM playlist
         INNER JOIN playlist_resource pr ON pr.playlist_id = playlist.id
         WHERE playlist.account_id = $1
           AND pr.source_removed_at IS NULL
           AND pr.add_by_rss_hash_id IN (${hashPlaceholders})`,
        [accountId, ...target.hashIds]
      );
      return idTextsFromRows(rows);
    }

    const resourceJoin = playlistContainsResourceJoin(target.kind);
    const rows: unknown = await this.repositoryRead.manager.query(
      `SELECT DISTINCT playlist.id_text AS id_text
       FROM playlist
       INNER JOIN playlist_resource pr ON pr.playlist_id = playlist.id
       ${resourceJoin.sql}
       WHERE playlist.account_id = $1
         AND pr.source_removed_at IS NULL
         AND ${resourceJoin.idColumn} = $2
         AND playlist.medium_id = channel.medium_id`,
      [accountId, target.idText]
    );
    return idTextsFromRows(rows);
  }
}

export type PlaylistContainsTarget =
  | { kind: 'item' | 'clip' | 'soundbite'; idText: string }
  | { kind: 'add-by-rss'; hashIds: readonly string[] };

function playlistContainsResourceJoin(kind: 'item' | 'clip' | 'soundbite'): {
  idColumn: string;
  sql: string;
} {
  if (kind === 'item') {
    return {
      idColumn: 'item.id_text',
      sql: `INNER JOIN item ON item.id = pr.item_id
       INNER JOIN channel ON channel.id = item.channel_id`,
    };
  }
  if (kind === 'clip') {
    return {
      idColumn: 'clip.id_text',
      sql: `INNER JOIN clip ON clip.id = pr.clip_id
       INNER JOIN item ON item.id = clip.item_id
       INNER JOIN channel ON channel.id = item.channel_id`,
    };
  }
  return {
    idColumn: 'item_soundbite.id_text',
    sql: `INNER JOIN item_soundbite ON item_soundbite.id = pr.item_soundbite_id
       INNER JOIN item ON item.id = item_soundbite.item_id
       INNER JOIN channel ON channel.id = item.channel_id`,
  };
}

function idTextsFromRows(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const ids: string[] = [];
  for (const row of value) {
    if (typeof row !== 'object' || row === null || !('id_text' in row)) {
      continue;
    }
    const idText = row.id_text;
    if (typeof idText === 'string' && idText.length > 0) {
      ids.push(idText);
    }
  }
  return ids;
}
