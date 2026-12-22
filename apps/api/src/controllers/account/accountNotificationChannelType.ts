import { ensureAuthenticated, getAuthenticatedUser } from '@api/lib/auth/index.js';
import { getParamRequired } from '@api/lib/params.js';
import {
  channelIdTextParamSchema,
  validateBodyObject,
  validateParamsObject,
} from '@api/lib/validation/index.js';
import type { Request, Response } from 'express';
import Joi from 'joi';

import {
  ACCOUNT_ENTITLEMENT_CAPABILITY,
  ACCOUNT_NOTIFICATION_TYPE_VALUES,
} from '@podverse/helpers';
import { AccountNotificationChannelTypeService } from '@podverse/orm';

import { handleGenericErrorResponse } from '../helpers/error.js';
import {
  readAccountNotificationType,
  readRequestBody,
  readRequiredBoolean,
  readRequiredString,
} from '../helpers/requestFields.js';

class AccountNotificationChannelTypeController {
  private static accountNotificationChannelTypeService =
    new AccountNotificationChannelTypeService();

  static async create(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        const bodySchema = Joi.object({
          ...channelIdTextParamSchema,
          type: Joi.string()
            .valid(...ACCOUNT_NOTIFICATION_TYPE_VALUES)
            .required(),
        });

        validateBodyObject(bodySchema, req, res, async () => {
          try {
            const jwtUser = getAuthenticatedUser(req);
            const body = readRequestBody(req);
            const channel_id_text = readRequiredString(body, 'channel_id_text');
            const type = readAccountNotificationType(body.type);
            const notificationChannelType =
              await AccountNotificationChannelTypeController.accountNotificationChannelTypeService.create(
                jwtUser.id,
                channel_id_text,
                type
              );
            res.status(201).json(notificationChannelType);
          } catch (err) {
            handleGenericErrorResponse(res, err);
          }
        });
      },
      {
        skipMembershipStatus: false,
        requiredCapability: ACCOUNT_ENTITLEMENT_CAPABILITY.allowNotifications,
        apiKeyAccess: { resource: 'notifications', action: 'create' },
      }
    );
  }

  static async delete(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        const paramsSchema = Joi.object({
          ...channelIdTextParamSchema,
          type: Joi.string()
            .valid(...ACCOUNT_NOTIFICATION_TYPE_VALUES)
            .required(),
        });

        validateParamsObject(paramsSchema, req, res, async () => {
          try {
            const jwtUser = getAuthenticatedUser(req);
            const channel_id_text = getParamRequired(req, 'channel_id_text');
            const type = readAccountNotificationType(getParamRequired(req, 'type'));
            await AccountNotificationChannelTypeController.accountNotificationChannelTypeService.delete(
              jwtUser.id,
              channel_id_text,
              type
            );
            res.status(204).end();
          } catch (err) {
            handleGenericErrorResponse(res, err);
          }
        });
      },
      {
        skipMembershipStatus: true,
        apiKeyAccess: { resource: 'notifications', action: 'delete' },
      }
    );
  }

  static async bulkSetType(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        const bodySchema = Joi.object({
          type: Joi.string()
            .valid(...ACCOUNT_NOTIFICATION_TYPE_VALUES)
            .required(),
          enabled: Joi.boolean().required(),
        });

        validateBodyObject(bodySchema, req, res, async () => {
          try {
            const jwtUser = getAuthenticatedUser(req);
            const body = readRequestBody(req);
            const type = readAccountNotificationType(body.type);
            const enabled = readRequiredBoolean(body, 'enabled');
            const result =
              await AccountNotificationChannelTypeController.accountNotificationChannelTypeService.setTypeForAllChannels(
                jwtUser.id,
                type,
                enabled
              );
            res.json(result);
          } catch (err) {
            handleGenericErrorResponse(res, err);
          }
        });
      },
      {
        skipMembershipStatus: false,
        requiredCapability: ACCOUNT_ENTITLEMENT_CAPABILITY.allowNotifications,
        apiKeyAccess: { resource: 'notifications', action: 'update' },
      }
    );
  }
}

export { AccountNotificationChannelTypeController };
