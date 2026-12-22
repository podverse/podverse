import { config } from '@api/config/index.js';
import { normalizeAddByRSSResourceData } from '@api/lib/addByRSSResourceData.js';
import {
  ensureAuthenticated,
  getAuthenticatedUser,
  optionalEnsureAuthenticated,
} from '@api/lib/auth/index.js';
import {
  DIRECTORY_FILTER_INDEX,
  mediumIdClauses,
  readDirectoryFilterTerm,
  resolveDirectoryFilter,
  sendDirectoryFilterError,
} from '@api/lib/directoryFilter/query.js';
import { getFollowedPlaylistIdsPrivate } from '@api/lib/followed.js';
import { getParamRequired } from '@api/lib/params.js';
import {
  type PlaylistApiJson,
  playlistsToJson,
  playlistToJson,
} from '@api/lib/playlistApiSerialization.js';
import type { PlaylistTagVisibilityRow } from '@api/lib/playlistTags.js';
import { applyPlaylistTags } from '@api/lib/playlistTags.js';
import { resolveSharableStatusId } from '@api/lib/resolveSharableStatusId.js';
import { getStatsOrder } from '@api/lib/stats.js';
import {
  mediumPageQuerySchema,
  mediumPageRangeQuerySchema,
  playlistIdTextParamSchema,
  playlistPublicRecentQuerySchema,
  playlistPublicTopQuerySchema,
  playlistTagSearchQuerySchema,
  validateBodyObject,
  validateParamsObject,
  validateQueryObject,
} from '@api/lib/validation/index.js';
import type { NextFunction, Request, Response } from 'express';
import Joi from 'joi';

import { getDirectoryFilterEngine } from '@podverse/directory-filter-engine';
import type { QueryParamsQueueMedium } from '@podverse/helpers';
import {
  getAddByRSSHashIdsForResourceData,
  getQueueMediumIdFromType,
  MediumEnum,
  normalizePlaylistTagList,
  normalizePlaylistTagName,
  pageLookaheadTake,
  PLAYLIST_LIKES_MEMBERSHIP_MAX_IDS,
  playlistTagCountLimitMessage,
  playlistTagNameLengthLimitMessage,
  QUERY_PARAMS_QUEUE_MEDIUMS,
  resolvePageLookahead,
  SharableStatusEnum,
} from '@podverse/helpers';
import type { ApiListResponse } from '@podverse/helpers-requests';
import type {
  AccountFollowingPlaylist,
  FindManyOptions,
  FindOptionsRelations,
  Playlist,
  PlaylistContainsTarget,
  PlaylistResource,
  StatsPopularityPlaylist,
} from '@podverse/orm';
import {
  AccountFollowingPlaylistService,
  ClipService,
  ItemService,
  PlaylistResourceService,
  PlaylistService,
  PlaylistTagService,
  StatsPopularityPlaylistService,
} from '@podverse/orm';

import { handleGenericErrorResponse } from '../helpers/error.js';
import { getPaginationParams } from '../helpers/pagination.js';
import {
  readOptionalString,
  readOptionalStringArray,
  readQueryParamsQueueMedium,
  readQueryParamsStatsRange,
  readRequestBody,
  readRequestQuery,
  readRequiredNumber,
  readRequiredString,
} from '../helpers/requestFields.js';

const playlistService = new PlaylistService();
const playlistTagService = new PlaylistTagService();

function playlistTagLimits(): { maxCount: number; maxLength: number } {
  return {
    maxCount: config.playlistTags.maxPerPlaylist,
    maxLength: config.playlistTags.nameMaxLength,
  };
}

/** The query string when it folds to a name, or null when the list should not filter. */
function publicListTagArgument(tag: unknown): string | null {
  if (typeof tag !== 'string') {
    return null;
  }
  const normalized = normalizePlaylistTagName(tag);
  if (!normalized.ok) {
    return null;
  }
  return tag;
}

function resolvePlaylistDirectoryFilter(args: {
  term: string | null;
  medium: QueryParamsQueueMedium;
  limit: number;
  offset: number;
}) {
  const mediumId = getQueueMediumIdFromType(args.medium);
  const mediumIds: number[] | null = mediumId === null ? null : [mediumId];
  return resolveDirectoryFilter(getDirectoryFilterEngine(), {
    term: args.term,
    indexUid: DIRECTORY_FILTER_INDEX.playlists,
    filter: mediumIdClauses(mediumIds),
    limit: args.limit,
    offset: args.offset,
  });
}

async function respondWithPublicPlaylistHits(
  res: Response,
  args: {
    medium: QueryParamsQueueMedium;
    page: number;
    limit: number;
    ids: string[];
    estimatedTotal: number;
    tagName?: string | null;
  }
): Promise<void> {
  const playlists = await playlistService.getManyPublicForList(
    args.medium,
    {},
    args.tagName ?? null,
    {
      idTexts: args.ids,
    }
  );
  await applyPlaylistTags(playlists, null);
  const response: ApiListResponse<PlaylistApiJson> = {
    data: preparePlaylistsForJson(playlists),
    meta: { page: args.page, count: args.estimatedTotal, limit: args.limit },
  };
  res.status(200).json(response);
}

async function loadPublicRecentPlaylists(
  medium: QueryParamsQueueMedium,
  offset: number,
  limit: number,
  tagArgument: string | null,
  titleTerm?: string
): Promise<Playlist[]> {
  const page: Pick<FindManyOptions<Playlist>, 'order' | 'skip' | 'take'> = {
    order: { last_updated: 'DESC', id_text: 'ASC' },
    skip: offset,
    take: pageLookaheadTake(limit),
  };
  if (titleTerm === undefined) {
    return playlistService.getManyPublicForList(medium, page, tagArgument);
  }
  return playlistService.getManyPublicForList(medium, page, tagArgument, { titleTerm });
}

function playlistTagsField() {
  const limits = playlistTagLimits();
  return Joi.array()
    .items(
      Joi.string()
        .allow('')
        .max(limits.maxLength)
        .messages({
          'string.max': playlistTagNameLengthLimitMessage(limits.maxLength),
        })
    )
    .max(limits.maxCount)
    .messages({
      'array.max': playlistTagCountLimitMessage(limits.maxCount),
    })
    .optional();
}

function rejectInvalidPlaylistTags(res: Response, rawTags: readonly string[]): boolean {
  const limits = playlistTagLimits();
  const normalized = normalizePlaylistTagList(rawTags, limits);
  if (normalized.ok) {
    return false;
  }
  const message =
    normalized.reason === 'too_many'
      ? playlistTagCountLimitMessage(limits.maxCount)
      : playlistTagNameLengthLimitMessage(limits.maxLength);
  res.status(400).json({ message });
  return true;
}

/**
 * Own-playlist lists are already limited to the signed-in account. Those rows often have no
 * `account.id_text`, and a private playlist without that id drops `tags`. The id is attached
 * for the visibility check and removed again so the response does not gain an account object.
 */
async function applyOwnedPlaylistTags(
  playlists: PlaylistTagVisibilityRow[],
  ownerIdTextValue: string
): Promise<void> {
  const stamped: PlaylistTagVisibilityRow[] = [];
  for (const playlist of playlists) {
    const existingIdText = playlist.account?.id_text;
    if (typeof existingIdText === 'string' && existingIdText.length > 0) {
      continue;
    }
    if (playlist.account === undefined || playlist.account === null) {
      playlist.account = { id_text: ownerIdTextValue };
      stamped.push(playlist);
    }
  }

  try {
    await applyPlaylistTags(playlists, ownerIdTextValue);
  } finally {
    for (const playlist of stamped) {
      playlist.account = undefined;
    }
  }
}

async function playlistIdForTagReplace(
  playlist: { id?: number },
  playlistIdText: string
): Promise<number | null> {
  if (typeof playlist.id === 'number') {
    return playlist.id;
  }
  const row = await playlistService.getByIdText(playlistIdText);
  if (row === null || typeof row.id !== 'number') {
    return null;
  }
  return row.id;
}

function preparePlaylistForJson(playlist: Playlist): PlaylistApiJson {
  return playlistToJson(playlist);
}

function preparePlaylistsForJson(playlists: Playlist[]): PlaylistApiJson[] {
  return playlistsToJson(playlists);
}

function omitAccountNumericId(playlist: Playlist): Playlist {
  if (playlist.account !== undefined && playlist.account !== null) {
    Reflect.deleteProperty(playlist.account, 'id');
  }
  return playlist;
}

async function loadOwnerPlaylistForResponse(
  accountIdText: string,
  playlistIdText: string
): Promise<Playlist | null> {
  const playlist = await playlistService.getOnePrivate(accountIdText, playlistIdText);
  if (playlist === null) {
    return null;
  }
  return omitAccountNumericId(playlist);
}

const playlistResourceWithProfileRelations: FindOptionsRelations<PlaylistResource> = {
  playlist: { account: { account_profile: true } },
};

export const verifyPlaylistOwnership = () => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const account = getAuthenticatedUser(req);
    const playlist_id_text = getParamRequired(req, 'playlist_id_text');

    try {
      const playlist = await playlistService.getByIdText(playlist_id_text, {
        relations: { account: true },
      });
      if (!playlist) {
        res.status(404).json({ message: 'Playlist not found' });
        return;
      }

      if (playlist.account.id !== account.id) {
        res.status(403).json({ message: 'Forbidden' });
        return;
      }

      next();
    } catch (err) {
      handleGenericErrorResponse(res, err);
    }
  };
};

export const verifyPrivatePlaylistOwnershipIfNeeded = () => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const account = req.user;
    const playlist_id_text = getParamRequired(req, 'playlist_id_text');

    try {
      const playlist = await playlistService.getByIdText(playlist_id_text, {
        relations: { account: true, sharable_status: true },
      });

      if (!playlist) {
        res.status(404).json({ message: 'Playlist not found' });
        return;
      }

      const isOwner = !!account?.id && playlist.account.id === account.id;

      const sharableStatusId = resolveSharableStatusId(playlist);
      if (sharableStatusId === SharableStatusEnum.Private) {
        if (!isOwner) {
          res.status(404).json({ message: 'Playlist not found' });
          return;
        }
      }

      next();
    } catch (err) {
      handleGenericErrorResponse(res, err);
    }
  };
};

class PlaylistController {
  private static statsPopularityPlaylistService = new StatsPopularityPlaylistService();
  private static playlistResourceService = new PlaylistResourceService();
  private static itemService = new ItemService();
  private static clipService = new ClipService();

  static async createPlaylist(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        const schema = Joi.object({
          title: Joi.string().allow(null, ''),
          description: Joi.string().allow(null, ''),
          medium: Joi.string()
            .valid(...QUERY_PARAMS_QUEUE_MEDIUMS)
            .required(),
          sharable_status_id: Joi.number().min(1).required(),
          tags: playlistTagsField(),
        });

        validateBodyObject(schema, req, res, async () => {
          const account = getAuthenticatedUser(req);

          const body = readRequestBody(req);
          const title = readOptionalString(body, 'title');
          const description = readOptionalString(body, 'description');
          const medium = readQueryParamsQueueMedium(body);
          const sharable_status_id = readRequiredNumber(body, 'sharable_status_id');
          const tags = readOptionalStringArray(body, 'tags');

          const medium_id = getQueueMediumIdFromType(medium);

          if (!medium_id) {
            res.status(400).json({ message: 'Invalid medium type' });
            return;
          }

          if (tags !== undefined && rejectInvalidPlaylistTags(res, tags)) {
            return;
          }

          const dto = {
            title,
            description,
            medium_id,
            sharable_status_id,
          };

          try {
            const created = await playlistService.create(account.id, dto);
            if (tags !== undefined) {
              const playlistId = await playlistIdForTagReplace(created, created.id_text);
              if (playlistId === null) {
                res.status(404).json({ message: 'Playlist not found' });
                return;
              }
              await playlistTagService.replaceForPlaylist(playlistId, tags, playlistTagLimits());
            }
            const playlist = await loadOwnerPlaylistForResponse(account.id_text, created.id_text);
            if (playlist === null) {
              res.status(404).json({ message: 'Playlist not found' });
              return;
            }
            await applyPlaylistTags([playlist], account.id_text);
            res.status(201).json(preparePlaylistForJson(playlist));
          } catch (err) {
            handleGenericErrorResponse(res, err);
          }
        });
      },
      { skipMembershipStatus: false, apiKeyAccess: { resource: 'playlists', action: 'create' } }
    );
  }

  static async updatePlaylist(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateParamsObject(Joi.object(playlistIdTextParamSchema), req, res, async () => {
          verifyPlaylistOwnership()(req, res, async () => {
            const schema = Joi.object({
              title: Joi.string().allow(null, ''),
              description: Joi.string().allow(null, ''),
              sharable_status_id: Joi.number().min(1).required(),
              tags: playlistTagsField(),
            });

            validateBodyObject(schema, req, res, async () => {
              const account = getAuthenticatedUser(req);
              const playlist_id_text = getParamRequired(req, 'playlist_id_text');

              const body = readRequestBody(req);
              const title = readOptionalString(body, 'title');
              const description = readOptionalString(body, 'description');
              const sharable_status_id = readRequiredNumber(body, 'sharable_status_id');
              const tags = readOptionalStringArray(body, 'tags');

              if (tags !== undefined && rejectInvalidPlaylistTags(res, tags)) {
                return;
              }

              const dto = {
                title,
                description,
                sharable_status_id,
              };

              try {
                const updated = await playlistService.update(account.id, playlist_id_text, dto);
                if (tags !== undefined) {
                  const playlistId = await playlistIdForTagReplace(updated, playlist_id_text);
                  if (playlistId === null) {
                    res.status(404).json({ message: 'Playlist not found' });
                    return;
                  }
                  await playlistTagService.replaceForPlaylist(
                    playlistId,
                    tags,
                    playlistTagLimits()
                  );
                }
                const playlist = await loadOwnerPlaylistForResponse(
                  account.id_text,
                  playlist_id_text
                );
                if (playlist === null) {
                  res.status(404).json({ message: 'Playlist not found' });
                  return;
                }
                await applyPlaylistTags([playlist], account.id_text);
                res.status(200).json(preparePlaylistForJson(playlist));
              } catch (err) {
                handleGenericErrorResponse(res, err);
              }
            });
          });
        });
      },
      { skipMembershipStatus: false, apiKeyAccess: { resource: 'playlists', action: 'update' } }
    );
  }

  static async deletePlaylist(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateParamsObject(Joi.object(playlistIdTextParamSchema), req, res, async () => {
          verifyPlaylistOwnership()(req, res, async () => {
            const account = getAuthenticatedUser(req);
            const playlist_id_text = getParamRequired(req, 'playlist_id_text');

            try {
              await playlistService.delete(account.id, playlist_id_text);
              res.status(204).end();
            } catch (err) {
              handleGenericErrorResponse(res, err);
            }
          });
        });
      },
      { skipMembershipStatus: true, apiKeyAccess: { resource: 'playlists', action: 'delete' } }
    );
  }

  static async getManyPublicTop(req: Request, res: Response): Promise<void> {
    validateQueryObject(Joi.object(playlistPublicTopQuerySchema), req, res, async () => {
      try {
        const query = readRequestQuery(req);
        const medium = readQueryParamsQueueMedium(query);
        const range = readQueryParamsStatsRange(query);
        const tag = readOptionalString(query, 'tag');
        const { page, limit, offset } = getPaginationParams(req);
        const tagArgument = publicListTagArgument(tag);
        const term = readDirectoryFilterTerm(req.query.q);
        const resolution = await resolvePlaylistDirectoryFilter({
          term,
          medium,
          limit,
          offset,
        });
        if (resolution.mode === 'error') {
          sendDirectoryFilterError(res, resolution);
          return;
        }

        if (resolution.mode === 'hits') {
          await respondWithPublicPlaylistHits(res, {
            medium,
            page,
            limit,
            ids: resolution.ids,
            estimatedTotal: resolution.estimatedTotal,
            tagName: tagArgument,
          });
          return;
        }

        const order = getStatsOrder(range);
        const config: FindManyOptions<StatsPopularityPlaylist> = {
          order: { [order]: 'DESC', playlist_id: 'ASC' },
          skip: offset,
          take: pageLookaheadTake(limit),
        };

        const statsResults = await PlaylistController.statsPopularityPlaylistService.getManyPublic(
          config,
          medium,
          order,
          tagArgument,
          resolution.mode === 'column' ? resolution.term : undefined
        );
        const playlists = statsResults
          .map((stat: { playlist: Playlist }) => stat.playlist)
          .filter(Boolean);
        const lookahead = resolvePageLookahead(playlists, limit, offset);
        await applyPlaylistTags(lookahead.rows, null);

        const response: ApiListResponse<PlaylistApiJson> = {
          data: preparePlaylistsForJson(lookahead.rows),
          meta: { page, count: lookahead.count, limit },
        };
        res.status(200).json(response);
      } catch (err) {
        handleGenericErrorResponse(res, err);
      }
    });
  }

  static async searchPlaylistTags(req: Request, res: Response): Promise<void> {
    validateQueryObject(Joi.object(playlistTagSearchQuerySchema), req, res, async () => {
      try {
        const query = readRequestQuery(req);
        const q = readRequiredString(query, 'q');
        const data = await playlistTagService.searchVisiblePrefix(q);
        res.status(200).json({ data });
      } catch (err) {
        handleGenericErrorResponse(res, err);
      }
    });
  }

  static async getManyPublicRecent(req: Request, res: Response): Promise<void> {
    validateQueryObject(Joi.object(playlistPublicRecentQuerySchema), req, res, async () => {
      try {
        const query = readRequestQuery(req);
        const medium = readQueryParamsQueueMedium(query);
        const tag = readOptionalString(query, 'tag');
        const { page, limit, offset } = getPaginationParams(req);
        const tagArgument = publicListTagArgument(tag);
        const term = readDirectoryFilterTerm(req.query.q);
        const resolution = await resolvePlaylistDirectoryFilter({
          term,
          medium,
          limit,
          offset,
        });
        if (resolution.mode === 'error') {
          sendDirectoryFilterError(res, resolution);
          return;
        }

        if (resolution.mode === 'hits') {
          await respondWithPublicPlaylistHits(res, {
            medium,
            page,
            limit,
            ids: resolution.ids,
            estimatedTotal: resolution.estimatedTotal,
            tagName: tagArgument,
          });
          return;
        }

        const playlists = await loadPublicRecentPlaylists(
          medium,
          offset,
          limit,
          tagArgument,
          resolution.mode === 'column' ? resolution.term : undefined
        );
        const lookahead = resolvePageLookahead(playlists, limit, offset);
        await applyPlaylistTags(lookahead.rows, null);
        const response: ApiListResponse<PlaylistApiJson> = {
          data: preparePlaylistsForJson(lookahead.rows),
          meta: { page, count: lookahead.count, limit },
        };
        res.status(200).json(response);
      } catch (err) {
        handleGenericErrorResponse(res, err);
      }
    });
  }

  static async getManyPrivateTop(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateQueryObject(Joi.object(mediumPageRangeQuerySchema), req, res, async () => {
          try {
            const account = getAuthenticatedUser(req);

            const query = readRequestQuery(req);
            const medium = readQueryParamsQueueMedium(query);
            const range = readQueryParamsStatsRange(query);

            const { page, limit, offset } = getPaginationParams(req);

            const order = getStatsOrder(range);
            const config: FindManyOptions<StatsPopularityPlaylist> = {
              order: { [order]: 'DESC', playlist_id: 'ASC' },
              skip: offset,
              take: limit,
            };

            const statsResults =
              await PlaylistController.statsPopularityPlaylistService.getManyPrivate(
                config,
                account.id,
                medium
              );
            const privateTopPlaylists = statsResults[0]
              .map((stat: { playlist: Playlist }) => stat.playlist)
              .filter(Boolean);
            await applyOwnedPlaylistTags(privateTopPlaylists, account.id_text);
            const data = preparePlaylistsForJson(privateTopPlaylists);
            const count = statsResults[1];

            const response: ApiListResponse<PlaylistApiJson> = {
              data: data,
              meta: { page, count, limit },
            };

            res.status(200).json(response);
          } catch (err) {
            handleGenericErrorResponse(res, err);
          }
        });
      },
      { skipMembershipStatus: true, apiKeyAccess: { resource: 'playlists', action: 'read' } }
    );
  }

  static async getManyPrivateRecent(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateQueryObject(Joi.object(mediumPageQuerySchema), req, res, async () => {
          try {
            const account = getAuthenticatedUser(req);
            const query = readRequestQuery(req);
            const medium = readQueryParamsQueueMedium(query);
            const { page, limit, offset } = getPaginationParams(req);

            const config: FindManyOptions<Playlist> = {
              skip: offset,
              take: limit,
              order: { last_updated: 'DESC' },
            };

            const results = await playlistService.getManyPrivate(account.id, medium, config);
            await applyOwnedPlaylistTags(results[0], account.id_text);

            const response: ApiListResponse<PlaylistApiJson> = {
              data: preparePlaylistsForJson(results[0]),
              meta: { page, count: results[1], limit },
            };

            res.status(200).json(response);
          } catch (err) {
            handleGenericErrorResponse(res, err);
          }
        });
      },
      { skipMembershipStatus: true, apiKeyAccess: { resource: 'playlists', action: 'read' } }
    );
  }

  static async getManyPrivateOldest(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateQueryObject(Joi.object(mediumPageQuerySchema), req, res, async () => {
          try {
            const account = getAuthenticatedUser(req);
            const query = readRequestQuery(req);
            const medium = readQueryParamsQueueMedium(query);
            const { page, limit, offset } = getPaginationParams(req);

            const config: FindManyOptions<Playlist> = {
              skip: offset,
              take: limit,
              order: { last_updated: 'ASC' },
            };

            const results = await playlistService.getManyPrivate(account.id, medium, config);
            await applyOwnedPlaylistTags(results[0], account.id_text);

            const response: ApiListResponse<PlaylistApiJson> = {
              data: preparePlaylistsForJson(results[0]),
              meta: { page, count: results[1], limit },
            };

            res.status(200).json(response);
          } catch (err) {
            handleGenericErrorResponse(res, err);
          }
        });
      },
      { skipMembershipStatus: true, apiKeyAccess: { resource: 'playlists', action: 'read' } }
    );
  }

  static async getManyPrivateAZ(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateQueryObject(Joi.object(mediumPageQuerySchema), req, res, async () => {
          try {
            const account = getAuthenticatedUser(req);
            const query = readRequestQuery(req);
            const medium = readQueryParamsQueueMedium(query);
            const { page, limit, offset } = getPaginationParams(req);

            const config: FindManyOptions<Playlist> = {
              skip: offset,
              take: limit,
              order: { title: 'ASC' },
            };

            const results = await playlistService.getManyPrivate(account.id, medium, config);
            await applyOwnedPlaylistTags(results[0], account.id_text);

            const response: ApiListResponse<PlaylistApiJson> = {
              data: preparePlaylistsForJson(results[0]),
              meta: { page, count: results[1], limit },
            };

            res.status(200).json(response);
          } catch (err) {
            handleGenericErrorResponse(res, err);
          }
        });
      },
      { skipMembershipStatus: true, apiKeyAccess: { resource: 'playlists', action: 'read' } }
    );
  }

  static async getManyFollowedPrivateTop(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateQueryObject(Joi.object(mediumPageRangeQuerySchema), req, res, async () => {
          const { page, limit, offset } = getPaginationParams(req);
          const query = readRequestQuery(req);
          const range = readQueryParamsStatsRange(query);
          const medium = readQueryParamsQueueMedium(query);
          const jwtUser = getAuthenticatedUser(req);
          const account_id = jwtUser.id;

          const playlist_ids = await getFollowedPlaylistIdsPrivate(account_id, medium);
          const order = getStatsOrder(range);
          const config: FindManyOptions<StatsPopularityPlaylist> = {
            order: { [order]: 'DESC', playlist_id: 'ASC' },
            skip: offset,
            take: limit,
            relations: playlistResourceWithProfileRelations,
          };
          const statsResults =
            await PlaylistController.statsPopularityPlaylistService.getManyPrivateByPlaylists(
              playlist_ids,
              config
            );

          const followedTopPlaylists = statsResults[0]
            .map((stat: { playlist: Playlist }) => stat.playlist)
            .filter(Boolean);
          await applyPlaylistTags(followedTopPlaylists, jwtUser.id_text);
          const playlists = preparePlaylistsForJson(followedTopPlaylists);
          const count = statsResults[1];

          const response: ApiListResponse<PlaylistApiJson> = {
            data: playlists,
            meta: { page, count, limit },
          };
          res.json(response);
        });
      },
      { skipMembershipStatus: true, apiKeyAccess: { resource: 'subscriptions', action: 'read' } }
    );
  }

  static async getManyFollowedPrivateRecent(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateQueryObject(Joi.object(mediumPageQuerySchema), req, res, async () => {
          const { page, limit, offset } = getPaginationParams(req);
          const query = readRequestQuery(req);
          const medium = readQueryParamsQueueMedium(query);
          const jwtUser = getAuthenticatedUser(req);
          const account_id = jwtUser.id;

          const accountFollowingPlaylistService = new AccountFollowingPlaylistService();
          const config: FindManyOptions<AccountFollowingPlaylist> = {
            skip: offset,
            take: limit,
            relations: playlistResourceWithProfileRelations,
            order: { playlist: { last_updated: 'DESC' } },
          };
          const results =
            await accountFollowingPlaylistService.getFollowedPlaylistsPrivateWithCount(
              account_id,
              medium,
              config
            );
          const followedRecentPlaylists = results[0]
            .map(
              (account_following_playlist: { playlist: Playlist }) =>
                account_following_playlist.playlist
            )
            .filter(Boolean);
          await applyPlaylistTags(followedRecentPlaylists, jwtUser.id_text);
          const playlists = preparePlaylistsForJson(followedRecentPlaylists);
          const count = results[1];

          const response: ApiListResponse<PlaylistApiJson> = {
            data: playlists,
            meta: { page, count, limit },
          };
          res.json(response);
        });
      },
      { skipMembershipStatus: true, apiKeyAccess: { resource: 'subscriptions', action: 'read' } }
    );
  }

  static async getManyFollowedPrivateOldest(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateQueryObject(Joi.object(mediumPageQuerySchema), req, res, async () => {
          const { page, limit, offset } = getPaginationParams(req);
          const query = readRequestQuery(req);
          const medium = readQueryParamsQueueMedium(query);
          const jwtUser = getAuthenticatedUser(req);
          const account_id = jwtUser.id;

          const accountFollowingPlaylistService = new AccountFollowingPlaylistService();
          const config: FindManyOptions<AccountFollowingPlaylist> = {
            skip: offset,
            take: limit,
            relations: playlistResourceWithProfileRelations,
            order: { playlist: { last_updated: 'ASC' } },
          };
          const results =
            await accountFollowingPlaylistService.getFollowedPlaylistsPrivateWithCount(
              account_id,
              medium,
              config
            );
          const followedOldestPlaylists = results[0]
            .map(
              (account_following_playlist: { playlist: Playlist }) =>
                account_following_playlist.playlist
            )
            .filter(Boolean);
          await applyPlaylistTags(followedOldestPlaylists, jwtUser.id_text);
          const playlists = preparePlaylistsForJson(followedOldestPlaylists);
          const count = results[1];

          const response: ApiListResponse<PlaylistApiJson> = {
            data: playlists,
            meta: { page, count, limit },
          };
          res.json(response);
        });
      },
      { skipMembershipStatus: true, apiKeyAccess: { resource: 'subscriptions', action: 'read' } }
    );
  }

  static async getManyFollowedPrivateAZ(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateQueryObject(Joi.object(mediumPageQuerySchema), req, res, async () => {
          const { page, limit, offset } = getPaginationParams(req);
          const query = readRequestQuery(req);
          const medium = readQueryParamsQueueMedium(query);
          const jwtUser = getAuthenticatedUser(req);
          const account_id = jwtUser.id;

          const accountFollowingPlaylistService = new AccountFollowingPlaylistService();
          const config: FindManyOptions<AccountFollowingPlaylist> = {
            skip: offset,
            take: limit,
            relations: playlistResourceWithProfileRelations,
            order: { playlist: { title: 'ASC' } },
          };
          const results =
            await accountFollowingPlaylistService.getFollowedPlaylistsPrivateWithCount(
              account_id,
              medium,
              config
            );
          const followedAzPlaylists = results[0]
            .map(
              (account_following_playlist: { playlist: Playlist }) =>
                account_following_playlist.playlist
            )
            .filter(Boolean);
          await applyPlaylistTags(followedAzPlaylists, jwtUser.id_text);
          const playlists = preparePlaylistsForJson(followedAzPlaylists);
          const count = results[1];

          const response: ApiListResponse<PlaylistApiJson> = {
            data: playlists,
            meta: { page, count, limit },
          };
          res.json(response);
        });
      },
      { skipMembershipStatus: true, apiKeyAccess: { resource: 'subscriptions', action: 'read' } }
    );
  }

  static async getAllLikesPrivate(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        try {
          const account = getAuthenticatedUser(req);
          const includeResources = req.query['include_resources'] !== '0';
          const likes = await playlistService.getAllLikesPrivate(account.id, includeResources);
          await applyOwnedPlaylistTags(likes, account.id_text);
          res.status(200).json(likes);
        } catch (err) {
          handleGenericErrorResponse(res, err);
        }
      },
      { skipMembershipStatus: true, apiKeyAccess: { resource: 'playlists', action: 'read' } }
    );
  }

  static async getPrivateContains(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateBodyObject(
          Joi.object({
            item_id_text: Joi.string().trim().min(1),
            clip_id_text: Joi.string().trim().min(1),
            item_soundbite_id_text: Joi.string().trim().min(1),
            add_by_rss_resource_data: Joi.object().unknown(true),
          }).xor(
            'item_id_text',
            'clip_id_text',
            'item_soundbite_id_text',
            'add_by_rss_resource_data'
          ),
          req,
          res,
          async () => {
            try {
              const account = getAuthenticatedUser(req);
              const target = playlistContainsTarget(req.body);
              const playlistIdTexts = await playlistService.getPrivateContainingIdTexts(
                account.id,
                target
              );
              res.status(200).json({ playlist_id_texts: playlistIdTexts });
            } catch (err) {
              handleGenericErrorResponse(res, err);
            }
          }
        );
      },
      { skipMembershipStatus: true, apiKeyAccess: { resource: 'playlists', action: 'read' } }
    );
  }

  static async getLikesMembership(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateBodyObject(
          Joi.object({
            item_id_texts: Joi.array()
              .items(Joi.string())
              .max(PLAYLIST_LIKES_MEMBERSHIP_MAX_IDS)
              .default([]),
            clip_id_texts: Joi.array()
              .items(Joi.string())
              .max(PLAYLIST_LIKES_MEMBERSHIP_MAX_IDS)
              .default([]),
            add_by_rss_hash_ids: Joi.array()
              .items(Joi.string())
              .max(PLAYLIST_LIKES_MEMBERSHIP_MAX_IDS)
              .default([]),
          }),
          req,
          res,
          async () => {
            try {
              const account = getAuthenticatedUser(req);
              const membership = await playlistService.getLikesMembership(account.id, req.body);
              res.status(200).json(membership);
            } catch (err) {
              handleGenericErrorResponse(res, err);
            }
          }
        );
      },
      { skipMembershipStatus: true, apiKeyAccess: { resource: 'playlists', action: 'read' } }
    );
  }

  static async toggleLike(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateBodyObject(
          Joi.object({
            resource_type: Joi.string().valid('item', 'clip', 'add_by_rss').required(),
            item_id_text: Joi.string().when('resource_type', {
              is: 'item',
              then: Joi.required(),
              otherwise: Joi.optional(),
            }),
            clip_id_text: Joi.string().when('resource_type', {
              is: 'clip',
              then: Joi.required(),
              otherwise: Joi.optional(),
            }),
            add_by_rss_hash_id: Joi.string().when('resource_type', {
              is: 'add_by_rss',
              then: Joi.required(),
              otherwise: Joi.optional(),
            }),
            add_by_rss_resource_data: Joi.object().when('resource_type', {
              is: 'add_by_rss',
              then: Joi.required(),
              otherwise: Joi.optional(),
            }),
          }),
          req,
          res,
          async () => {
            try {
              const account = getAuthenticatedUser(req);
              const resourceTypeRaw = req.body.resource_type;
              if (
                resourceTypeRaw !== 'item' &&
                resourceTypeRaw !== 'clip' &&
                resourceTypeRaw !== 'add_by_rss'
              ) {
                res.status(400).json({ message: 'Invalid resource type' });
                return;
              }
              const resourceType = resourceTypeRaw;
              const itemIdText =
                typeof req.body.item_id_text === 'string' ? req.body.item_id_text : '';
              const clipIdText =
                typeof req.body.clip_id_text === 'string' ? req.body.clip_id_text : '';
              const addByRSSResourceData = normalizeAddByRSSResourceData(
                req.body.add_by_rss_resource_data &&
                  typeof req.body.add_by_rss_resource_data === 'object'
                  ? req.body.add_by_rss_resource_data
                  : {}
              );

              if (resourceType === 'item') {
                const item = await PlaylistController.itemService.getByIdText(itemIdText, {
                  channel: true,
                });
                if (!item) {
                  res.status(404).json({ message: 'Item not found' });
                  return;
                }

                const mediumId =
                  item.channel.medium_id === MediumEnum.Music ||
                  item.channel.medium_id === MediumEnum.PublisherMusic
                    ? MediumEnum.Music
                    : MediumEnum.AV;
                const likesPlaylist = await playlistService.getOrCreateDefaultLikesPlaylist(
                  account.id,
                  mediumId
                );
                const liked = await playlistService.hasItemLike(likesPlaylist.id, item.id);

                if (liked) {
                  await PlaylistController.playlistResourceService.removeItemFromPlaylist(
                    likesPlaylist.id_text,
                    item.id_text
                  );
                } else {
                  await PlaylistController.playlistResourceService.addItemToPlaylistLast(
                    likesPlaylist.id_text,
                    item.id_text
                  );
                }

                res.status(200).json({ liked: !liked, resource_type: resourceType });
                return;
              }

              if (resourceType === 'clip') {
                const clip = await PlaylistController.clipService.getByIdText(clipIdText);
                if (!clip) {
                  res.status(404).json({ message: 'Clip not found' });
                  return;
                }

                const likesPlaylist = await playlistService.getOrCreateDefaultLikesPlaylist(
                  account.id,
                  MediumEnum.AV
                );
                const liked = await playlistService.hasClipLike(likesPlaylist.id, clip.id);

                if (liked) {
                  await PlaylistController.playlistResourceService.removeClipFromPlaylist(
                    likesPlaylist.id_text,
                    clip.id_text
                  );
                } else {
                  await PlaylistController.playlistResourceService.addClipToPlaylistLast(
                    likesPlaylist.id_text,
                    clip.id_text
                  );
                }

                res.status(200).json({ liked: !liked, resource_type: resourceType });
                return;
              }

              const likesPlaylist = await playlistService.getOrCreateDefaultLikesPlaylist(
                account.id,
                MediumEnum.AV
              );
              const likedHashIds = await playlistService.getAddByRSSLikeHashIds(
                likesPlaylist.id,
                getAddByRSSHashIdsForResourceData(addByRSSResourceData)
              );
              const liked = likedHashIds.length > 0;

              if (liked) {
                for (const likedHashId of likedHashIds) {
                  await PlaylistController.playlistResourceService.removeItemAddByRSSFromPlaylist(
                    likesPlaylist.id_text,
                    likedHashId
                  );
                }
              } else {
                await PlaylistController.playlistResourceService.addItemAddByRSSToPlaylistLast(
                  likesPlaylist.id_text,
                  addByRSSResourceData
                );
              }

              res.status(200).json({ liked: !liked, resource_type: resourceType });
            } catch (err) {
              handleGenericErrorResponse(res, err);
            }
          }
        );
      },
      { skipMembershipStatus: true, apiKeyAccess: { resource: 'playlists', action: 'update' } }
    );
  }

  static async getPlaylistById(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(playlistIdTextParamSchema), req, res, async () => {
      optionalEnsureAuthenticated(
        req,
        res,
        async () => {
          verifyPrivatePlaylistOwnershipIfNeeded()(req, res, async () => {
            try {
              const playlist_id_text = getParamRequired(req, 'playlist_id_text');
              const account = req.user;

              const ownedPlaylist =
                account !== undefined
                  ? await playlistService.getOnePrivate(account.id_text, playlist_id_text)
                  : null;
              const playlist =
                ownedPlaylist ?? (await playlistService.getOnePublic(playlist_id_text));

              if (playlist === null) {
                res.status(404).json({ message: 'Playlist not found' });
                return;
              }

              const visiblePlaylist = omitAccountNumericId(playlist);
              await applyPlaylistTags([visiblePlaylist], account?.id_text ?? null);
              res.status(200).json(preparePlaylistForJson(visiblePlaylist));
            } catch (err) {
              handleGenericErrorResponse(res, err);
            }
          });
        },
        { skipMembershipStatus: true, apiKeyAccess: { resource: 'playlists', action: 'read' } }
      );
    });
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function playlistContainsTarget(body: unknown): PlaylistContainsTarget {
  if (!isRecord(body)) {
    throw new Error('Playlist contains body is missing');
  }
  const itemIdText = body.item_id_text;
  if (typeof itemIdText === 'string') {
    return { kind: 'item', idText: itemIdText };
  }
  const clipIdText = body.clip_id_text;
  if (typeof clipIdText === 'string') {
    return { kind: 'clip', idText: clipIdText };
  }
  const soundbiteIdText = body.item_soundbite_id_text;
  if (typeof soundbiteIdText === 'string') {
    return { kind: 'soundbite', idText: soundbiteIdText };
  }
  const resourceData = body.add_by_rss_resource_data;
  if (isRecord(resourceData)) {
    return {
      kind: 'add-by-rss',
      hashIds: getAddByRSSHashIdsForResourceData(normalizeAddByRSSResourceData(resourceData)),
    };
  }
  throw new Error('Playlist contains body is missing a resource');
}

export { PlaylistController };
