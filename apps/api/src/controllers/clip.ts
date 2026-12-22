import {
  DIRECTORY_FILTER_INDEX,
  mediumIdClauses,
  readDirectoryFilterTerm,
  resolveDirectoryFilter,
  sendDirectoryFilterError,
} from '@api/lib/directoryFilter/query.js';
import { getFollowedChannelIds } from '@api/lib/followed.js';
import { getParamRequired } from '@api/lib/params.js';
import { getStatsOrder } from '@api/lib/stats.js';
import {
  channelIdTextParamSchema,
  clipIdTextParamSchema,
  directoryFilterTermSchema,
  itemIdTextParamSchema,
  mediumCategoryPageQuerySchema,
  mediumCategoryPageRangeQuerySchema,
  mediumPageQuerySchema,
  mediumPageRangeQuerySchema,
  pageQuerySchema,
  pageRangeQuerySchema,
  validateBodyObject,
  validateParamsObject,
  validateQueryObject,
} from '@api/lib/validation/index.js';
import type { NextFunction, Request, Response } from 'express';
import Joi from 'joi';

import { getDirectoryFilterEngine } from '@podverse/directory-filter-engine';
import type { QueryParamsMedium } from '@podverse/helpers';
import {
  getCategoryEnumValue,
  getMediumIdArrayFromType,
  pageLookaheadTake,
  resolvePageLookahead,
  SharableStatusEnum,
} from '@podverse/helpers';
import type { ApiListResponse } from '@podverse/helpers-requests';
import { emptyApiListResponse } from '@podverse/helpers-requests';
import type {
  Clip,
  FindManyOptions,
  FindOptionsRelations,
  StatsPopularityClip,
} from '@podverse/orm';
import {
  ChannelService,
  CLIP_SOURCE_REMOVED_MESSAGE,
  ClipService,
  ClipUpdateRejectedError,
  findOptionsRelationsFromPaths,
  isClipSourceRemoved,
  ItemService,
  StatsPopularityClipService,
} from '@podverse/orm';

import {
  ensureAuthenticated,
  getAuthenticatedUser,
  optionalEnsureAuthenticated,
} from '../lib/auth/index.js';
import { handleGenericErrorResponse } from './helpers/error.js';
import { getPaginationParams } from './helpers/pagination.js';
import {
  readCategoryMappingKey,
  readQueryParamsMedium,
  readQueryParamsStatsRange,
  readRequestQuery,
} from './helpers/requestFields.js';

const clipPublicManyRelations: FindOptionsRelations<Clip> = findOptionsRelationsFromPaths<Clip>([
  'item',
  'item.item_enclosures',
  'item.item_enclosures.item_enclosure_sources',
  'item.item_images',
  'item.channel',
  'item.channel.channel_images',
  'account',
  'sharable_status',
]);

const clipPublicManyChannelRelations: FindOptionsRelations<Clip> =
  findOptionsRelationsFromPaths<Clip>([
    'item',
    'item.item_enclosures',
    'item.item_enclosures.item_enclosure_sources',
    'item.item_images',
    'account',
    'sharable_status',
  ]);

const clipPublicManyItemRelations: FindOptionsRelations<Clip> = {
  account: true,
  sharable_status: true,
};

const statsPopularityRelations: FindOptionsRelations<StatsPopularityClip> =
  findOptionsRelationsFromPaths<StatsPopularityClip>([
    'clip',
    'clip.item',
    'clip.item.item_enclosures',
    'clip.item.item_enclosures.item_enclosure_sources',
    'clip.item.item_images',
    'clip.item.channel',
    'clip.item.channel.channel_images',
    'clip.account',
    'clip.sharable_status',
  ]);

const statsPopularityChannelRelations: FindOptionsRelations<StatsPopularityClip> =
  findOptionsRelationsFromPaths<StatsPopularityClip>([
    'clip',
    'clip.item',
    'clip.item.item_enclosures',
    'clip.item.item_enclosures.item_enclosure_sources',
    'clip.item.item_images',
    'clip.account',
    'clip.sharable_status',
  ]);

const emptyClipPage = (page: number, limit: number): ApiListResponse<Clip> => {
  return {
    data: [],
    meta: { page, count: 0, limit },
  };
};

function resolveClipDirectoryFilter(args: {
  term: string | null;
  medium: QueryParamsMedium;
  limit: number;
  offset: number;
}) {
  return resolveDirectoryFilter(getDirectoryFilterEngine(), {
    term: args.term,
    indexUid: DIRECTORY_FILTER_INDEX.clips,
    filter: mediumIdClauses(getMediumIdArrayFromType(args.medium)),
    limit: args.limit,
    offset: args.offset,
  });
}

const statsPopularityItemRelations: FindOptionsRelations<StatsPopularityClip> =
  findOptionsRelationsFromPaths<StatsPopularityClip>([
    'clip',
    'clip.account',
    'clip.sharable_status',
  ]);

class ClipController {
  public static channelService = new ChannelService();
  public static itemService = new ItemService();
  public static clipService = new ClipService();
  private static statsPopularityClipService = new StatsPopularityClipService();

  static async createClip(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        const schema = Joi.object({
          start_time: Joi.number().min(0).required(),
          end_time: Joi.number().greater(0).allow(null, ''),
          title: Joi.string().allow(null, ''),
          description: Joi.string().allow(null, ''),
          item_id_text: Joi.string().required(),
          sharable_status_id: Joi.number().min(1).required(),
        });

        validateBodyObject(schema, req, res, async () => {
          const account = getAuthenticatedUser(req);
          const dto = req.body;

          const finalDto = {
            title: dto.title || null,
            description: dto.description || null,
            start_time: dto.start_time,
            end_time: dto.end_time || null,
            item_id_text: dto.item_id_text,
            sharable_status_id: dto.sharable_status_id,
          };

          try {
            const clip = await ClipController.clipService.create(account.id, finalDto);
            res.status(201).json(clip);
          } catch (err) {
            handleGenericErrorResponse(res, err);
          }
        });
      },
      { skipMembershipStatus: false, apiKeyAccess: { resource: 'clips', action: 'create' } }
    );
  }

  static async updateClip(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateParamsObject(Joi.object(clipIdTextParamSchema), req, res, () => {
          verifyClipOwnership()(req, res, () => {
            const schema = Joi.object({
              start_time: Joi.number().min(0).required(),
              end_time: Joi.number().greater(0).allow(null, ''),
              title: Joi.string().allow(null, ''),
              description: Joi.string().allow(null, ''),
              // Required unless the clip's episode was removed; the service enforces it.
              item_id_text: Joi.string().allow(null, ''),
              sharable_status_id: Joi.number().min(1).required(),
            });

            validateBodyObject(schema, req, res, async () => {
              const account = getAuthenticatedUser(req);
              const clip_id_text = getParamRequired(req, 'clip_id_text');
              const dto = req.body;

              const finalDto = {
                title: dto.title || null,
                description: dto.description || null,
                start_time: dto.start_time,
                end_time: dto.end_time || null,
                item_id_text: dto.item_id_text || null,
                sharable_status_id: dto.sharable_status_id,
              };

              try {
                const clip = await ClipController.clipService.update(
                  account.id,
                  clip_id_text,
                  finalDto
                );
                res.status(200).json(clip);
              } catch (err) {
                if (err instanceof ClipUpdateRejectedError) {
                  res.status(400).json({ message: err.message });
                  return;
                }
                handleGenericErrorResponse(res, err);
              }
            });
          });
        });
      },
      { skipMembershipStatus: false, apiKeyAccess: { resource: 'clips', action: 'update' } }
    );
  }

  static async deleteClip(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateParamsObject(Joi.object(clipIdTextParamSchema), req, res, () => {
          verifyClipOwnership()(req, res, async () => {
            const account = getAuthenticatedUser(req);
            const clip_id_text = getParamRequired(req, 'clip_id_text');

            try {
              await ClipController.clipService.delete(account.id, clip_id_text);
              res.status(204).end();
            } catch (err) {
              handleGenericErrorResponse(res, err);
            }
          });
        });
      },
      { skipMembershipStatus: true, apiKeyAccess: { resource: 'clips', action: 'delete' } }
    );
  }

  static async getClipByIdText(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(clipIdTextParamSchema), req, res, () => {
      optionalEnsureAuthenticated(
        req,
        res,
        () => {
          verifyPrivateClipOwnership()(req, res, async () => {
            try {
              const clip_id_text = getParamRequired(req, 'clip_id_text');
              const clip = await ClipController.clipService.getByIdText(clip_id_text, {
                relations: {
                  item: {
                    item_enclosures: { item_enclosure_sources: true },
                    item_images: true,
                    channel: { channel_images: true },
                  },
                  account: true,
                  sharable_status: true,
                },
              });
              if (!clip) {
                res.status(404).json({ message: 'Clip not found' });
                return;
              }

              // The snapshot names what the owner clipped; nobody else learns it.
              if (isClipSourceRemoved(clip) && req.user?.id !== clip.account.id) {
                res.status(410).json({ message: CLIP_SOURCE_REMOVED_MESSAGE, removed: true });
                return;
              }

              const { id: _id, ...clipWithoutId } = clip;
              res.status(200).json(clipWithoutId);
            } catch (err) {
              handleGenericErrorResponse(res, err);
            }
          });
        },
        { skipMembershipStatus: true, apiKeyAccess: { resource: 'clips', action: 'read' } }
      );
    });
  }

  static async getClipsPrivate(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        try {
          const account = getAuthenticatedUser(req);
          const clips = await ClipController.clipService.getManyByAccount(account.id);
          res.status(200).json(clips);
        } catch (err) {
          handleGenericErrorResponse(res, err);
        }
      },
      { skipMembershipStatus: true, apiKeyAccess: { resource: 'clips', action: 'read' } }
    );
  }

  static async getManyPublicRecent(req: Request, res: Response): Promise<void> {
    validateQueryObject(
      Joi.object({ ...mediumPageQuerySchema, ...directoryFilterTermSchema }),
      req,
      res,
      async () => {
        try {
          const { page, limit, offset } = getPaginationParams(req);
          const query = readRequestQuery(req);
          const medium = readQueryParamsMedium(query);
          const category_id = null;
          const term = readDirectoryFilterTerm(req.query.q);
          const resolution = await resolveClipDirectoryFilter({ term, medium, limit, offset });
          if (resolution.mode === 'error') {
            sendDirectoryFilterError(res, resolution);
            return;
          }

          if (resolution.mode === 'hits') {
            const clips = await ClipController.clipService.getManyPublic(
              medium,
              category_id,
              { relations: clipPublicManyRelations },
              { idTexts: resolution.ids }
            );
            const response: ApiListResponse<Clip> = {
              data: clips,
              meta: { page, count: resolution.estimatedTotal, limit },
            };
            res.status(200).json(response);
            return;
          }

          const clips = await ClipController.clipService.getManyPublic(
            medium,
            category_id,
            {
              order: { created_at: 'DESC' },
              skip: offset,
              take: pageLookaheadTake(limit),
              relations: clipPublicManyRelations,
            },
            resolution.mode === 'column' ? { titleTerm: resolution.term } : undefined
          );
          const lookahead = resolvePageLookahead(clips, limit, offset);

          const response: ApiListResponse<Clip> = {
            data: lookahead.rows,
            meta: { page, count: lookahead.count, limit },
          };

          res.status(200).json(response);
        } catch (err) {
          handleGenericErrorResponse(res, err);
        }
      }
    );
  }

  static async getManyPublicOldest(req: Request, res: Response): Promise<void> {
    validateQueryObject(
      Joi.object({ ...mediumPageQuerySchema, ...directoryFilterTermSchema }),
      req,
      res,
      async () => {
        try {
          const { page, limit, offset } = getPaginationParams(req);
          const query = readRequestQuery(req);
          const medium = readQueryParamsMedium(query);
          const category_id = null;
          const term = readDirectoryFilterTerm(req.query.q);
          const resolution = await resolveClipDirectoryFilter({ term, medium, limit, offset });
          if (resolution.mode === 'error') {
            sendDirectoryFilterError(res, resolution);
            return;
          }

          if (resolution.mode === 'hits') {
            const clips = await ClipController.clipService.getManyPublic(
              medium,
              category_id,
              { relations: clipPublicManyRelations },
              { idTexts: resolution.ids }
            );
            const response: ApiListResponse<Clip> = {
              data: clips,
              meta: { page, count: resolution.estimatedTotal, limit },
            };
            res.status(200).json(response);
            return;
          }

          const clips = await ClipController.clipService.getManyPublic(
            medium,
            category_id,
            {
              order: { created_at: 'ASC' },
              skip: offset,
              take: pageLookaheadTake(limit),
              relations: clipPublicManyRelations,
            },
            resolution.mode === 'column' ? { titleTerm: resolution.term } : undefined
          );
          const lookahead = resolvePageLookahead(clips, limit, offset);

          const response: ApiListResponse<Clip> = {
            data: lookahead.rows,
            meta: { page, count: lookahead.count, limit },
          };

          res.status(200).json(response);
        } catch (err) {
          handleGenericErrorResponse(res, err);
        }
      }
    );
  }

  static async getManyPublicTop(req: Request, res: Response): Promise<void> {
    validateQueryObject(
      Joi.object({ ...mediumPageRangeQuerySchema, ...directoryFilterTermSchema }),
      req,
      res,
      async () => {
        try {
          const { page, limit, offset } = getPaginationParams(req);
          const query = readRequestQuery(req);
          const range = readQueryParamsStatsRange(query);
          const medium = readQueryParamsMedium(query);
          const category_id = null;
          const term = readDirectoryFilterTerm(req.query.q);
          const resolution = await resolveClipDirectoryFilter({ term, medium, limit, offset });
          if (resolution.mode === 'error') {
            sendDirectoryFilterError(res, resolution);
            return;
          }

          if (resolution.mode === 'hits') {
            const clips = await ClipController.clipService.getManyPublic(
              medium,
              category_id,
              { relations: clipPublicManyRelations },
              { idTexts: resolution.ids }
            );
            const response: ApiListResponse<Clip> = {
              data: clips,
              meta: { page, count: resolution.estimatedTotal, limit },
            };
            res.status(200).json(response);
            return;
          }

          const order = getStatsOrder(range);
          const config: FindManyOptions<StatsPopularityClip> = {
            order: { [order]: 'DESC', clip_id: 'ASC' },
            skip: offset,
            take: pageLookaheadTake(limit),
            relations: statsPopularityRelations,
          };
          const statsResults = await ClipController.statsPopularityClipService.getManyPublic(
            config,
            medium,
            category_id,
            order,
            resolution.mode === 'column' ? resolution.term : undefined
          );
          const clips = statsResults.map((stat: { clip: Clip }) => stat.clip).filter(Boolean);
          const lookahead = resolvePageLookahead(clips, limit, offset);

          const response: ApiListResponse<Clip> = {
            data: lookahead.rows,
            meta: { page, count: lookahead.count, limit },
          };

          res.status(200).json(response);
        } catch (err) {
          handleGenericErrorResponse(res, err);
        }
      }
    );
  }

  static async getManyByCategoryPublicRecent(req: Request, res: Response): Promise<void> {
    validateQueryObject(Joi.object(mediumCategoryPageQuerySchema), req, res, async () => {
      try {
        const { page, limit, offset } = getPaginationParams(req);
        const query = readRequestQuery(req);
        const medium = readQueryParamsMedium(query);
        const category = readCategoryMappingKey(query);

        const category_id = getCategoryEnumValue(category);

        const clips = await ClipController.clipService.getManyPublic(medium, category_id, {
          order: { created_at: 'DESC' },
          skip: offset,
          take: pageLookaheadTake(limit),
          relations: clipPublicManyRelations,
        });
        const lookahead = resolvePageLookahead(clips, limit, offset);

        const response: ApiListResponse<Clip> = {
          data: lookahead.rows,
          meta: { page, count: lookahead.count, limit },
        };

        res.status(200).json(response);
      } catch (err) {
        handleGenericErrorResponse(res, err);
      }
    });
  }

  static async getManyByCategoryPublicOldest(req: Request, res: Response): Promise<void> {
    validateQueryObject(Joi.object(mediumCategoryPageQuerySchema), req, res, async () => {
      try {
        const { page, limit, offset } = getPaginationParams(req);
        const query = readRequestQuery(req);
        const medium = readQueryParamsMedium(query);
        const category = readCategoryMappingKey(query);

        const category_id = getCategoryEnumValue(category);

        const clips = await ClipController.clipService.getManyPublic(medium, category_id, {
          order: { created_at: 'ASC' },
          skip: offset,
          take: pageLookaheadTake(limit),
          relations: clipPublicManyRelations,
        });
        const lookahead = resolvePageLookahead(clips, limit, offset);

        const response: ApiListResponse<Clip> = {
          data: lookahead.rows,
          meta: { page, count: lookahead.count, limit },
        };

        res.status(200).json(response);
      } catch (err) {
        handleGenericErrorResponse(res, err);
      }
    });
  }

  static async getManyByCategoryPublicTop(req: Request, res: Response): Promise<void> {
    validateQueryObject(Joi.object(mediumCategoryPageRangeQuerySchema), req, res, async () => {
      try {
        const { page, limit, offset } = getPaginationParams(req);
        const query = readRequestQuery(req);
        const range = readQueryParamsStatsRange(query);
        const medium = readQueryParamsMedium(query);
        const category = readCategoryMappingKey(query);
        const category_id = getCategoryEnumValue(category);

        const order = getStatsOrder(range);
        const config: FindManyOptions<StatsPopularityClip> = {
          order: { [order]: 'DESC', clip_id: 'ASC' },
          skip: offset,
          take: limit,
          relations: statsPopularityRelations,
        };
        const [statsResults, count] =
          await ClipController.statsPopularityClipService.getManyAndCountPublic(
            config,
            medium,
            category_id,
            order
          );
        const clips = statsResults.map((stat: { clip: Clip }) => stat.clip).filter(Boolean);

        const response: ApiListResponse<Clip> = {
          data: clips,
          meta: { page, count, limit },
        };

        res.status(200).json(response);
      } catch (err) {
        handleGenericErrorResponse(res, err);
      }
    });
  }

  static async getManyByChannelPublicRecent(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(channelIdTextParamSchema), req, res, async () => {
      validateQueryObject(Joi.object(pageQuerySchema), req, res, async (): Promise<void> => {
        try {
          const channel_id_text = getParamRequired(req, 'channel_id_text');
          const { page, limit, offset } = getPaginationParams(req);

          const channel = await ClipController.channelService.getByIdText(channel_id_text);
          if (!channel) {
            res.json(emptyClipPage(page, limit));
            return;
          }

          const [clips, count] = await ClipController.clipService.getManyByChannelAndCountPublic(
            channel_id_text,
            {
              order: { created_at: 'DESC' },
              skip: offset,
              take: limit,
              relations: clipPublicManyChannelRelations,
            }
          );

          const response: ApiListResponse<Clip> = {
            data: clips,
            meta: { page, count, limit },
          };
          res.json(response);
        } catch (err) {
          handleGenericErrorResponse(res, err);
        }
      });
    });
  }

  static async getManyByChannelPublicOldest(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(channelIdTextParamSchema), req, res, async () => {
      validateQueryObject(Joi.object(pageQuerySchema), req, res, async (): Promise<void> => {
        try {
          const channel_id_text = getParamRequired(req, 'channel_id_text');
          const { page, limit, offset } = getPaginationParams(req);

          const channel = await ClipController.channelService.getByIdText(channel_id_text);
          if (!channel) {
            res.json(emptyClipPage(page, limit));
            return;
          }

          const [clips, count] = await ClipController.clipService.getManyByChannelAndCountPublic(
            channel_id_text,
            {
              order: { created_at: 'ASC' },
              skip: offset,
              take: limit,
              relations: clipPublicManyChannelRelations,
            }
          );

          const response: ApiListResponse<Clip> = {
            data: clips,
            meta: { page, count, limit },
          };
          res.json(response);
        } catch (err) {
          handleGenericErrorResponse(res, err);
        }
      });
    });
  }

  static async getManyByChannelPublicTop(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(channelIdTextParamSchema), req, res, async () => {
      validateQueryObject(Joi.object(pageRangeQuerySchema), req, res, async (): Promise<void> => {
        try {
          const channel_id_text = getParamRequired(req, 'channel_id_text');
          const { page, limit, offset } = getPaginationParams(req);
          const query = readRequestQuery(req);
          const range = readQueryParamsStatsRange(query);

          const order = getStatsOrder(range);

          const channel = await ClipController.channelService.getByIdText(channel_id_text);
          if (!channel) {
            res.json(emptyClipPage(page, limit));
            return;
          }

          const results =
            await ClipController.statsPopularityClipService.getManyByChannelsAndCountPublic(
              [channel.id],
              {
                order: { [order]: 'DESC', clip_id: 'ASC' },
                skip: offset,
                take: limit,
                relations: statsPopularityChannelRelations,
              }
            );
          const statsResults = results[0];
          const count = results[1];
          const clips = statsResults.map((s: { clip: Clip }) => s.clip).filter(Boolean);

          const response: ApiListResponse<Clip> = {
            data: clips,
            meta: { page, count, limit },
          };
          res.json(response);
        } catch (err) {
          handleGenericErrorResponse(res, err);
        }
      });
    });
  }

  static async getManyByItemPublicRecent(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(itemIdTextParamSchema), req, res, async () => {
      validateQueryObject(Joi.object(pageQuerySchema), req, res, async (): Promise<void> => {
        try {
          const item_id_text = getParamRequired(req, 'item_id_text');
          const { page, limit, offset } = getPaginationParams(req);

          const item = await ClipController.itemService.getByIdOrIdText(item_id_text);
          if (!item) {
            res.json(emptyClipPage(page, limit));
            return;
          }

          const [clips, count] = await ClipController.clipService.getManyByItemAndCountPublic(
            item.id_text ?? item_id_text,
            {
              order: { created_at: 'DESC' },
              skip: offset,
              take: limit,
              relations: clipPublicManyItemRelations,
            }
          );

          const response: ApiListResponse<Clip> = {
            data: clips,
            meta: { page, count, limit },
          };
          res.json(response);
        } catch (err) {
          handleGenericErrorResponse(res, err);
        }
      });
    });
  }

  static async getManyByItemPublicOldest(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(itemIdTextParamSchema), req, res, async () => {
      validateQueryObject(Joi.object(pageQuerySchema), req, res, async (): Promise<void> => {
        try {
          const item_id_text = getParamRequired(req, 'item_id_text');
          const { page, limit, offset } = getPaginationParams(req);

          const item = await ClipController.itemService.getByIdOrIdText(item_id_text);
          if (!item) {
            res.json(emptyClipPage(page, limit));
            return;
          }

          const [clips, count] = await ClipController.clipService.getManyByItemAndCountPublic(
            item.id_text ?? item_id_text,
            {
              order: { created_at: 'ASC' },
              skip: offset,
              take: limit,
              relations: clipPublicManyItemRelations,
            }
          );

          const response: ApiListResponse<Clip> = {
            data: clips,
            meta: { page, count, limit },
          };
          res.json(response);
        } catch (err) {
          handleGenericErrorResponse(res, err);
        }
      });
    });
  }

  static async getManyByItemPublicTop(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(itemIdTextParamSchema), req, res, async () => {
      validateQueryObject(Joi.object(pageRangeQuerySchema), req, res, async (): Promise<void> => {
        try {
          const item_id_text = getParamRequired(req, 'item_id_text');
          const { page, limit, offset } = getPaginationParams(req);
          const query = readRequestQuery(req);
          const range = readQueryParamsStatsRange(query);

          const order = getStatsOrder(range);

          const item = await ClipController.itemService.getByIdOrIdText(item_id_text);
          if (!item) {
            res.json(emptyClipPage(page, limit));
            return;
          }

          const results =
            await ClipController.statsPopularityClipService.getManyByItemAndCountPublic(item.id, {
              order: { [order]: 'DESC', clip_id: 'ASC' },
              skip: offset,
              take: limit,
              relations: statsPopularityItemRelations,
            });
          const statsResults = results[0];
          const count = results[1];
          const clips = statsResults.map((s: { clip: Clip }) => s.clip).filter(Boolean);

          const response: ApiListResponse<Clip> = {
            data: clips,
            meta: { page, count, limit },
          };
          res.json(response);
        } catch (err) {
          handleGenericErrorResponse(res, err);
        }
      });
    });
  }

  static async getManySubscribedPublicRecent(req: Request, res: Response): Promise<void> {
    validateQueryObject(Joi.object(mediumPageQuerySchema), req, res, async (): Promise<void> => {
      ensureAuthenticated(
        req,
        res,
        async (): Promise<void> => {
          try {
            const { page, limit, offset } = getPaginationParams(req);
            const query = readRequestQuery(req);
            const medium = readQueryParamsMedium(query);
            const jwtUser = getAuthenticatedUser(req);
            const account_id = jwtUser.id;

            const channel_ids = await getFollowedChannelIds(account_id, medium);
            if (!channel_ids.length) {
              const response: ApiListResponse<Clip> = emptyApiListResponse;
              res.json(response);
              return;
            }

            const config: FindManyOptions<Clip> = {
              order: { created_at: 'DESC' },
              skip: offset,
              take: limit,
              relations: clipPublicManyRelations,
            };

            const results = await ClipController.clipService.getManyByChannels(channel_ids, config);
            const clips = results[0];
            const count = results[1];

            const response: ApiListResponse<Clip> = {
              data: clips,
              meta: { page, count, limit },
            };
            res.json(response);
          } catch (error) {
            handleGenericErrorResponse(res, error);
          }
        },
        { skipMembershipStatus: true, apiKeyAccess: { resource: 'subscriptions', action: 'read' } }
      );
    });
  }

  static async getManySubscribedPublicTop(req: Request, res: Response): Promise<void> {
    validateQueryObject(
      Joi.object(mediumPageRangeQuerySchema),
      req,
      res,
      async (): Promise<void> => {
        ensureAuthenticated(
          req,
          res,
          async (): Promise<void> => {
            try {
              const { page, limit, offset } = getPaginationParams(req);
              const query = readRequestQuery(req);
              const range = readQueryParamsStatsRange(query);
              const medium = readQueryParamsMedium(query);
              const jwtUser = getAuthenticatedUser(req);
              const account_id = jwtUser.id;

              const channel_ids = await getFollowedChannelIds(account_id, medium);
              if (!channel_ids.length) {
                const response: ApiListResponse<Clip> = emptyApiListResponse;
                res.json(response);
                return;
              }

              const order = getStatsOrder(range);
              const config: FindManyOptions<StatsPopularityClip> = {
                order: { [order]: 'DESC', clip_id: 'ASC' },
                skip: offset,
                take: limit,
                relations: statsPopularityRelations,
              };
              const results =
                await ClipController.statsPopularityClipService.getManyByChannelsAndCountPublic(
                  channel_ids,
                  config
                );
              const statsResults = results[0];
              const count = results[1];
              const clips = statsResults.map((stat: { clip: Clip }) => stat.clip).filter(Boolean);

              const response: ApiListResponse<Clip> = {
                data: clips,
                meta: { page, count, limit },
              };
              res.json(response);
            } catch (error) {
              handleGenericErrorResponse(res, error);
            }
          },
          {
            skipMembershipStatus: true,
            apiKeyAccess: { resource: 'subscriptions', action: 'read' },
          }
        );
      }
    );
  }
}

const verifyClipOwnership = () => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const account = getAuthenticatedUser(req);
    const clip_id_text = getParamRequired(req, 'clip_id_text');

    try {
      const clip = await ClipController.clipService.getByIdText(clip_id_text, {
        relations: { account: true },
      });
      if (!clip) {
        res.status(404).json({ message: 'Clip not found' });
        return;
      }

      if (clip.account.id !== account.id) {
        res.status(403).json({ message: 'Forbidden' });
        return;
      }

      next();
    } catch (err) {
      handleGenericErrorResponse(res, err);
    }
  };
};

const verifyPrivateClipOwnership = () => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const account = req.user;
    const clip_id_text = getParamRequired(req, 'clip_id_text');

    try {
      const clip = await ClipController.clipService.getByIdText(clip_id_text, {
        relations: { account: true, sharable_status: true },
      });

      if (!clip) {
        res.status(404).json({ message: 'Clip not found' });
        return;
      }

      if (clip.sharable_status?.id === SharableStatusEnum.Private) {
        if (!account?.id || clip.account.id !== account.id) {
          res.status(404).json({ message: 'Clip not found' });
          return;
        }
      }

      next();
    } catch (err) {
      handleGenericErrorResponse(res, err);
    }
  };
};

export { ClipController };
