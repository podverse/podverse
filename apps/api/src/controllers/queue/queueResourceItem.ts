import { handleGenericErrorResponse } from '@api/controllers/helpers/error.js';
import { verifyQueueOwnership } from '@api/controllers/queue/queue.js';
import {
  handleQueuePlaybackError,
  queuePlaybackAllowsCreate,
} from '@api/controllers/queue/queuePlaybackMembership.js';
import { ensureAuthenticated } from '@api/lib/auth/index.js';
import { getParamRequired } from '@api/lib/params.js';
import {
  itemIdTextParamSchema,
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

export const queueResourceNowPlayingSchema = Joi.object({
  playback_position: Joi.number().min(0).optional(),
  media_file_duration: Joi.number().min(0).optional(),
  completed: Joi.boolean().optional(),
  ...queuePlaybackWriteFieldsSchema,
}).required();

export const queueResourceQueueWriteSchema = Joi.object({
  ...queuePlaybackWriteFieldsSchema,
}).default({});

export const queueResourceBetweenSchema = Joi.object({
  ...positionBetweenBodySchema,
  ...queuePlaybackWriteFieldsSchema,
}).required();

class QueueResourceItemController {
  private static queueResourceService = new QueueResourceService();

  static async addItemToNowPlaying(req: Request, res: Response): Promise<void> {
    const paramsSchema = Joi.object({
      ...queueIdTextParamSchema,
      ...itemIdTextParamSchema,
    });

    validateParamsObject(paramsSchema, req, res, async () => {
      validateBodyObject(queueResourceNowPlayingSchema, req, res, async () => {
        ensureAuthenticated(
          req,
          res,
          async () => {
            verifyQueueOwnership()(req, res, async () => {
              const queue_id_text = getParamRequired(req, 'queue_id_text');
              const item_id_text = getParamRequired(req, 'item_id_text');

              const {
                playback_position,
                media_file_duration,
                completed,
                last_played_at,
                playback_event_kind,
              } = req.body;

              const dto = {
                ...(playback_position || playback_position === 0 ? { playback_position } : {}),
                ...(media_file_duration || media_file_duration === 0
                  ? { media_file_duration }
                  : {}),
                ...(completed !== undefined ? { completed } : {}),
                ...(last_played_at ? { last_played_at } : {}),
                ...(playback_event_kind ? { playback_event_kind } : {}),
              };

              try {
                const allowCreate = await queuePlaybackAllowsCreate(req);
                const queueResource =
                  await QueueResourceItemController.queueResourceService.addItemToNowPlaying(
                    queue_id_text,
                    item_id_text,
                    dto,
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

  static async addItemToQueueNext(req: Request, res: Response): Promise<void> {
    const paramsSchema = Joi.object({
      ...queueIdTextParamSchema,
      ...itemIdTextParamSchema,
    });

    validateParamsObject(paramsSchema, req, res, async () => {
      validateBodyObject(queueResourceQueueWriteSchema, req, res, async () => {
        ensureAuthenticated(
          req,
          res,
          async () => {
            verifyQueueOwnership()(req, res, async () => {
              const queue_id_text = getParamRequired(req, 'queue_id_text');
              const item_id_text = getParamRequired(req, 'item_id_text');

              try {
                const queueResource =
                  await QueueResourceItemController.queueResourceService.addItemToQueueNext(
                    queue_id_text,
                    item_id_text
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

  static async addItemToQueueLast(req: Request, res: Response): Promise<void> {
    const paramsSchema = Joi.object({
      ...queueIdTextParamSchema,
      ...itemIdTextParamSchema,
    });

    validateParamsObject(paramsSchema, req, res, async () => {
      validateBodyObject(queueResourceQueueWriteSchema, req, res, async () => {
        ensureAuthenticated(
          req,
          res,
          async () => {
            verifyQueueOwnership()(req, res, async () => {
              const queue_id_text = getParamRequired(req, 'queue_id_text');
              const item_id_text = getParamRequired(req, 'item_id_text');

              try {
                const queueResource =
                  await QueueResourceItemController.queueResourceService.addItemToQueueLast(
                    queue_id_text,
                    item_id_text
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

  static async addItemToQueueBetween(req: Request, res: Response): Promise<void> {
    const paramsSchema = Joi.object({
      ...queueIdTextParamSchema,
      ...itemIdTextParamSchema,
    });

    validateParamsObject(paramsSchema, req, res, async () => {
      ensureAuthenticated(
        req,
        res,
        async () => {
          validateBodyObject(queueResourceBetweenSchema, req, res, async () => {
            verifyQueueOwnership()(req, res, async () => {
              const queue_id_text = getParamRequired(req, 'queue_id_text');
              const item_id_text = getParamRequired(req, 'item_id_text');
              const { position1, position2 } = req.body;

              try {
                const queueResource =
                  await QueueResourceItemController.queueResourceService.addItemToQueueBetween(
                    queue_id_text,
                    item_id_text,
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

  static async addItemToHistory(req: Request, res: Response): Promise<void> {
    const paramsSchema = Joi.object({
      ...queueIdTextParamSchema,
      ...itemIdTextParamSchema,
    });

    validateParamsObject(paramsSchema, req, res, async () => {
      validateBodyObject(queueResourceNowPlayingSchema, req, res, async () => {
        ensureAuthenticated(
          req,
          res,
          async () => {
            verifyQueueOwnership()(req, res, async () => {
              const queue_id_text = getParamRequired(req, 'queue_id_text');
              const item_id_text = getParamRequired(req, 'item_id_text');
              const {
                playback_position,
                media_file_duration,
                completed,
                last_played_at,
                playback_event_kind,
              } = req.body;

              const dto = {
                ...(playback_position || playback_position === 0 ? { playback_position } : {}),
                ...(media_file_duration || media_file_duration === 0
                  ? { media_file_duration }
                  : {}),
                ...(completed !== undefined ? { completed } : {}),
                ...(last_played_at ? { last_played_at } : {}),
                ...(playback_event_kind ? { playback_event_kind } : {}),
              };

              try {
                const queueResource =
                  await QueueResourceItemController.queueResourceService.addItemToHistory(
                    queue_id_text,
                    item_id_text,
                    dto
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

  static async removeItemFromQueue(req: Request, res: Response): Promise<void> {
    const paramsSchema = Joi.object({
      ...queueIdTextParamSchema,
      ...itemIdTextParamSchema,
    });

    validateParamsObject(paramsSchema, req, res, async () => {
      validateBodyObject(queueRemovalTombstoneBodySchema, req, res, async () => {
        ensureAuthenticated(
          req,
          res,
          async () => {
            verifyQueueOwnership()(req, res, async () => {
              const queue_id_text = getParamRequired(req, 'queue_id_text');
              const item_id_text = getParamRequired(req, 'item_id_text');
              const { last_played_at } = req.body;

              try {
                await QueueResourceItemController.queueResourceService.removeItemFromQueue(
                  queue_id_text,
                  item_id_text,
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

export { QueueResourceItemController };
