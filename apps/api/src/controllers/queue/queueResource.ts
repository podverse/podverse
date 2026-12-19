import { verifyQueueOwnership } from '@api/controllers/queue/queue.js';
import {
  handleQueuePlaybackError,
  queuePlaybackAllowsCreate,
} from '@api/controllers/queue/queuePlaybackMembership.js';
import { normalizeAddByRSSResourceData } from '@api/lib/addByRSSResourceData.js';
import { ensureAuthenticated, getAuthenticatedUser } from '@api/lib/auth/index.js';
import { attachCanShowBoostAction } from '@api/lib/canShowBoostAction.js';
import { getParamRequired } from '@api/lib/params.js';
import type { QueuePlaybackReplayBodyEvent } from '@api/lib/validation/index.js';
import {
  queueIdTextParamSchema,
  queuePlaybackReplayBodySchema,
  validateBodyObject,
  validateParamsObject,
} from '@api/lib/validation/index.js';
import { attachVerifiedPublishers, itemsOfMediaResources } from '@api/lib/verifiedPublishers.js';
import type { Request, Response } from 'express';
import Joi from 'joi';

import type { DTOQueueResourceAbridgedResponseData } from '@podverse/helpers';
import type { ApiListResponse } from '@podverse/helpers-requests';
import type { QueueResource } from '@podverse/orm';
import { QueueResourceService } from '@podverse/orm';

import { handleGenericErrorResponse } from '../helpers/error.js';
import { getPaginationParams } from '../helpers/pagination.js';

class QueueResourceController {
  private static queueResourceService = new QueueResourceService();

  static async getAllByAccountAbridged(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        const account = getAuthenticatedUser(req);

        try {
          const queueResources =
            await QueueResourceController.queueResourceService.getAllByAccountAbridged(account.id);

          const minimized = queueResources.map((row: DTOQueueResourceAbridgedResponseData) =>
            Object.fromEntries(Object.entries(row).filter(([_, v]) => v !== null && v !== false))
          );

          res.status(200).json(minimized);
        } catch (err) {
          handleGenericErrorResponse(res, err);
        }
      },
      { skipMembershipStatus: true, apiKeyAccess: { resource: 'queue', action: 'read' } }
    );
  }

  static async getNowPlayingByQueueIdText(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(queueIdTextParamSchema), req, res, async () => {
      ensureAuthenticated(
        req,
        res,
        async () => {
          verifyQueueOwnership()(req, res, async () => {
            const queue_id_text = getParamRequired(req, 'queue_id_text');

            try {
              const queueResources =
                await QueueResourceController.queueResourceService.getNowPlayingByQueueIdText(
                  queue_id_text
                );
              await attachVerifiedPublishers({
                items: itemsOfMediaResources([queueResources]),
              });
              await attachCanShowBoostAction({
                items: itemsOfMediaResources([queueResources]),
              });
              res.status(200).json(queueResources);
            } catch (err) {
              handleGenericErrorResponse(res, err);
            }
          });
        },
        { skipMembershipStatus: true, apiKeyAccess: { resource: 'queue', action: 'read' } }
      );
    });
  }

  static async promoteFirstUpcomingToNowPlaying(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(queueIdTextParamSchema), req, res, async () => {
      ensureAuthenticated(
        req,
        res,
        async () => {
          verifyQueueOwnership()(req, res, async () => {
            const queue_id_text = getParamRequired(req, 'queue_id_text');

            try {
              const queueResource =
                await QueueResourceController.queueResourceService.promoteFirstUpcomingToNowPlaying(
                  queue_id_text
                );
              await attachVerifiedPublishers({
                items: itemsOfMediaResources([queueResource]),
              });
              await attachCanShowBoostAction({
                items: itemsOfMediaResources([queueResource]),
              });
              res.status(200).json(queueResource);
            } catch (err) {
              handleGenericErrorResponse(res, err);
            }
          });
        },
        { skipMembershipStatus: true, apiKeyAccess: { resource: 'queue', action: 'update' } }
      );
    });
  }

  static async getAllUpcomingByQueueIdText(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(queueIdTextParamSchema), req, res, async () => {
      ensureAuthenticated(
        req,
        res,
        async () => {
          verifyQueueOwnership()(req, res, async () => {
            const queue_id_text = getParamRequired(req, 'queue_id_text');

            try {
              const queueResources =
                await QueueResourceController.queueResourceService.getAllUpcomingByQueueIdText(
                  queue_id_text
                );
              await attachVerifiedPublishers({
                items: itemsOfMediaResources(queueResources),
              });
              await attachCanShowBoostAction({
                items: itemsOfMediaResources(queueResources),
              });
              res.status(200).json(queueResources);
            } catch (err) {
              handleGenericErrorResponse(res, err);
            }
          });
        },
        { skipMembershipStatus: true, apiKeyAccess: { resource: 'queue', action: 'read' } }
      );
    });
  }

  static async getHistoryResourcesByQueueIdText(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(queueIdTextParamSchema), req, res, async () => {
      ensureAuthenticated(
        req,
        res,
        async () => {
          verifyQueueOwnership()(req, res, async () => {
            const queue_id_text = getParamRequired(req, 'queue_id_text');
            const { page, limit, offset } = getPaginationParams(req);

            try {
              const queueResources =
                await QueueResourceController.queueResourceService.getHistoryResourcesByQueueIdText(
                  queue_id_text,
                  {
                    skip: offset,
                    take: limit,
                  }
                );

              await attachVerifiedPublishers({
                items: itemsOfMediaResources(queueResources[0]),
              });
              await attachCanShowBoostAction({
                items: itemsOfMediaResources(queueResources[0]),
              });

              const response: ApiListResponse<QueueResource> = {
                data: queueResources[0],
                meta: { page, count: queueResources[1], limit },
              };

              res.status(200).json(response);
            } catch (err) {
              handleGenericErrorResponse(res, err);
            }
          });
        },
        { skipMembershipStatus: true, apiKeyAccess: { resource: 'queue', action: 'read' } }
      );
    });
  }

  static async replayPlaybackEvents(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(queueIdTextParamSchema), req, res, async () => {
      validateBodyObject(queuePlaybackReplayBodySchema, req, res, async () => {
        ensureAuthenticated(
          req,
          res,
          async () => {
            verifyQueueOwnership()(req, res, async () => {
              const queue_id_text = getParamRequired(req, 'queue_id_text');
              const events: QueuePlaybackReplayBodyEvent[] = req.body.events;

              // Replay is idempotent from merge semantics; no dedupe id is required.
              const replayRows = events.map((event) => ({
                ...event,
                add_by_rss_resource_data:
                  event.add_by_rss_resource_data === undefined
                    ? undefined
                    : normalizeAddByRSSResourceData(event.add_by_rss_resource_data),
                media_file_duration:
                  event.media_file_duration === undefined
                    ? undefined
                    : String(event.media_file_duration),
                playback_position:
                  event.playback_position === undefined
                    ? undefined
                    : String(event.playback_position),
              }));

              try {
                const allowCreate = await queuePlaybackAllowsCreate(req);
                const queueResources =
                  await QueueResourceController.queueResourceService.replayPlaybackEvents(
                    queue_id_text,
                    replayRows,
                    allowCreate
                  );
                await attachVerifiedPublishers({
                  items: itemsOfMediaResources(queueResources),
                });
                await attachCanShowBoostAction({
                  items: itemsOfMediaResources(queueResources),
                });
                res.status(200).json({ data: queueResources });
              } catch (err) {
                handleQueuePlaybackError(res, err);
              }
            });
          },
          { skipMembershipStatus: true, apiKeyAccess: { resource: 'queue', action: 'update' } }
        );
      });
    });
  }
}

export { QueueResourceController };
