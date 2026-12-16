import { handleGenericErrorResponse } from '@api/controllers/helpers/error.js';
import { verifyQueueOwnership } from '@api/controllers/queue/queue.js';
import {
  handleQueuePlaybackError,
  queuePlaybackAllowsCreate,
} from '@api/controllers/queue/queuePlaybackMembership.js';
import { normalizeAddByRSSResourceData } from '@api/lib/addByRSSResourceData.js';
import { ensureAuthenticated } from '@api/lib/auth/index.js';
import { getParamRequired } from '@api/lib/params.js';
import {
  positionBetweenBodySchema,
  queueIdTextParamSchema,
  queuePlaybackWriteFieldsSchema,
  queueRemovalTombstoneBodySchema,
  validateBodyObject,
  validateParamsObject,
} from '@api/lib/validation/index.js';
import type { Request, Response } from 'express';
import Joi from 'joi';

import { QueueResourceService } from '@podverse/orm';

const queueResourceAddByRSSNowPlayingBodySchema = Joi.object({
  add_by_rss_resource_data: Joi.object().required(),
  playback_position: Joi.number().min(0).optional(),
  media_file_duration: Joi.number().min(0).optional(),
  completed: Joi.boolean().optional(),
  ...queuePlaybackWriteFieldsSchema,
}).required();

const queueResourceAddByRSSQueueWriteBodySchema = Joi.object({
  add_by_rss_resource_data: Joi.object().required(),
  ...queuePlaybackWriteFieldsSchema,
}).required();

const queueResourceAddByRSSBetweenBodySchema = Joi.object({
  add_by_rss_resource_data: Joi.object().required(),
  ...positionBetweenBodySchema,
  ...queuePlaybackWriteFieldsSchema,
}).required();

class QueueResourceItemAddByRSSController {
  private static queueResourceService = new QueueResourceService();

  static async addItemAddByRSSToQueueNext(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(queueIdTextParamSchema), req, res, async () => {
      ensureAuthenticated(
        req,
        res,
        async () => {
          verifyQueueOwnership()(req, res, async () => {
            validateBodyObject(queueResourceAddByRSSQueueWriteBodySchema, req, res, async () => {
              const queue_id_text = getParamRequired(req, 'queue_id_text');
              const add_by_rss_resource_data = normalizeAddByRSSResourceData(
                req.body.add_by_rss_resource_data
              );
              try {
                const queueResource =
                  await QueueResourceItemAddByRSSController.queueResourceService.addItemAddByRSSToQueueNext(
                    queue_id_text,
                    add_by_rss_resource_data
                  );
                res.status(201).json(queueResource);
              } catch (err) {
                handleGenericErrorResponse(res, err);
              }
            });
          });
        },
        { skipMembershipStatus: false, apiKeyAccess: { resource: 'queue', action: 'create' } }
      );
    });
  }

  static async addItemAddByRSSToQueueLast(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(queueIdTextParamSchema), req, res, async () => {
      ensureAuthenticated(
        req,
        res,
        async () => {
          verifyQueueOwnership()(req, res, async () => {
            validateBodyObject(queueResourceAddByRSSQueueWriteBodySchema, req, res, async () => {
              const queue_id_text = getParamRequired(req, 'queue_id_text');
              const add_by_rss_resource_data = normalizeAddByRSSResourceData(
                req.body.add_by_rss_resource_data
              );
              try {
                const queueResource =
                  await QueueResourceItemAddByRSSController.queueResourceService.addItemAddByRSSToQueueLast(
                    queue_id_text,
                    add_by_rss_resource_data
                  );
                res.status(201).json(queueResource);
              } catch (err) {
                handleGenericErrorResponse(res, err);
              }
            });
          });
        },
        { skipMembershipStatus: false, apiKeyAccess: { resource: 'queue', action: 'create' } }
      );
    });
  }

  static async addItemAddByRSSToQueueBetween(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(queueIdTextParamSchema), req, res, async () => {
      ensureAuthenticated(
        req,
        res,
        async () => {
          verifyQueueOwnership()(req, res, async () => {
            validateBodyObject(queueResourceAddByRSSBetweenBodySchema, req, res, async () => {
              const queue_id_text = getParamRequired(req, 'queue_id_text');
              const { position1, position2 } = req.body;
              const add_by_rss_resource_data = normalizeAddByRSSResourceData(
                req.body.add_by_rss_resource_data
              );
              try {
                const queueResource =
                  await QueueResourceItemAddByRSSController.queueResourceService.addItemAddByRSSToQueueBetween(
                    queue_id_text,
                    add_by_rss_resource_data,
                    position1,
                    position2
                  );
                res.status(201).json(queueResource);
              } catch (err) {
                handleGenericErrorResponse(res, err);
              }
            });
          });
        },
        { skipMembershipStatus: false, apiKeyAccess: { resource: 'queue', action: 'create' } }
      );
    });
  }

  static async addItemAddByRSSToNowPlaying(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(queueIdTextParamSchema), req, res, async () => {
      validateBodyObject(queueResourceAddByRSSNowPlayingBodySchema, req, res, async () => {
        ensureAuthenticated(
          req,
          res,
          async () => {
            verifyQueueOwnership()(req, res, async () => {
              const queue_id_text = getParamRequired(req, 'queue_id_text');
              const {
                playback_position,
                media_file_duration,
                completed,
                last_played_at,
                playback_event_kind,
              } = req.body;
              const add_by_rss_resource_data = normalizeAddByRSSResourceData(
                req.body.add_by_rss_resource_data
              );

              const params = {
                ...(completed !== undefined ? { completed } : {}),
                ...(playback_position !== undefined &&
                  playback_position !== null && {
                    playback_position: String(playback_position),
                  }),
                ...(media_file_duration !== undefined &&
                  media_file_duration !== null && {
                    media_file_duration: String(media_file_duration),
                  }),
                ...(last_played_at ? { last_played_at } : {}),
                ...(playback_event_kind ? { playback_event_kind } : {}),
              };

              try {
                const allowCreate = await queuePlaybackAllowsCreate(req);
                const queueResource =
                  await QueueResourceItemAddByRSSController.queueResourceService.addItemAddByRSSToNowPlaying(
                    queue_id_text,
                    add_by_rss_resource_data,
                    params,
                    allowCreate
                  );
                res.status(201).json(queueResource);
              } catch (err) {
                handleQueuePlaybackError(res, err);
              }
            });
          },
          { skipMembershipStatus: true, apiKeyAccess: { resource: 'queue', action: 'create' } }
        );
      });
    });
  }

  static async addItemAddByRSSToHistory(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(queueIdTextParamSchema), req, res, async () => {
      validateBodyObject(queueResourceAddByRSSNowPlayingBodySchema, req, res, async () => {
        ensureAuthenticated(
          req,
          res,
          async () => {
            verifyQueueOwnership()(req, res, async () => {
              const queue_id_text = getParamRequired(req, 'queue_id_text');
              const {
                completed,
                playback_position,
                media_file_duration,
                last_played_at,
                playback_event_kind,
              } = req.body;
              const add_by_rss_resource_data = normalizeAddByRSSResourceData(
                req.body.add_by_rss_resource_data
              );

              const params = {
                ...(completed !== undefined ? { completed } : {}),
                ...(playback_position !== undefined &&
                  playback_position !== null && {
                    playback_position: String(playback_position),
                  }),
                ...(media_file_duration !== undefined &&
                  media_file_duration !== null && {
                    media_file_duration: String(media_file_duration),
                  }),
                ...(last_played_at ? { last_played_at } : {}),
                ...(playback_event_kind ? { playback_event_kind } : {}),
              };

              try {
                const queueResource =
                  await QueueResourceItemAddByRSSController.queueResourceService.addItemAddByRSSToHistory(
                    queue_id_text,
                    add_by_rss_resource_data,
                    params
                  );
                res.status(201).json(queueResource);
              } catch (err) {
                handleGenericErrorResponse(res, err);
              }
            });
          },
          { skipMembershipStatus: false, apiKeyAccess: { resource: 'queue', action: 'create' } }
        );
      });
    });
  }

  static async removeItemAddByRSSFromQueue(req: Request, res: Response): Promise<void> {
    const paramsSchema = Joi.object({
      ...queueIdTextParamSchema,
      add_by_rss_hash_id: Joi.string().required(),
    });

    validateParamsObject(paramsSchema, req, res, async () => {
      validateBodyObject(queueRemovalTombstoneBodySchema, req, res, async () => {
        ensureAuthenticated(
          req,
          res,
          async () => {
            verifyQueueOwnership()(req, res, async () => {
              const queue_id_text = getParamRequired(req, 'queue_id_text');
              const add_by_rss_hash_id = getParamRequired(req, 'add_by_rss_hash_id');
              const { last_played_at } = req.body;
              try {
                await QueueResourceItemAddByRSSController.queueResourceService.removeItemAddByRSSFromQueue(
                  queue_id_text,
                  add_by_rss_hash_id,
                  { last_played_at }
                );
                res.status(204).end();
              } catch (err) {
                handleGenericErrorResponse(res, err);
              }
            });
          },
          { skipMembershipStatus: true, apiKeyAccess: { resource: 'queue', action: 'delete' } }
        );
      });
    });
  }
}

export { QueueResourceItemAddByRSSController };
