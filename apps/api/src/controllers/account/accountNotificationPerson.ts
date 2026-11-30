import { ensureAuthenticated, getAuthenticatedUser } from '@api/lib/auth/index.js';
import { getParamRequired } from '@api/lib/params.js';
import {
  personIdTextParamSchema,
  validateBodyObject,
  validateParamsObject,
} from '@api/lib/validation/index.js';
import type { Request, Response } from 'express';
import Joi from 'joi';

import { ACCOUNT_ENTITLEMENT_CAPABILITY, followLimitRefusal } from '@podverse/helpers';
import {
  AccountNotificationPersonService,
  FollowLimitReachedError,
  PersonMissingError,
  PersonNotificationMissingError,
} from '@podverse/orm';

import { handleGenericErrorResponse } from '../helpers/error.js';

const personHostedShowsBodySchema = {
  ...personIdTextParamSchema,
  notify_for_hosted_shows: Joi.boolean().required(),
};

class AccountNotificationPersonController {
  private static service = new AccountNotificationPersonService();

  static async enable(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateBodyObject(Joi.object(personIdTextParamSchema), req, res, async () => {
          const account = getAuthenticatedUser(req);
          const personIdText = req.body.person_id_text;
          if (typeof personIdText !== 'string') {
            res.status(400).json({ message: 'Validation error' });
            return;
          }
          try {
            const row = await AccountNotificationPersonController.service.enable(
              account.id,
              personIdText
            );
            res.status(201).json(row);
          } catch (err) {
            if (err instanceof PersonMissingError) {
              res.status(404).json({ message: 'Person not found' });
              return;
            }
            if (err instanceof FollowLimitReachedError) {
              res.status(403).json(followLimitRefusal(err.limit));
              return;
            }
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

  static async disable(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateParamsObject(Joi.object(personIdTextParamSchema), req, res, async () => {
          const account = getAuthenticatedUser(req);
          try {
            await AccountNotificationPersonController.service.disable(
              account.id,
              getParamRequired(req, 'person_id_text')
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

  static async setHostedShows(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateBodyObject(Joi.object(personHostedShowsBodySchema), req, res, async () => {
          const account = getAuthenticatedUser(req);
          const personIdText = req.body.person_id_text;
          const notifyForHostedShows = req.body.notify_for_hosted_shows;
          if (typeof personIdText !== 'string' || typeof notifyForHostedShows !== 'boolean') {
            res.status(400).json({ message: 'Validation error' });
            return;
          }
          try {
            const row = await AccountNotificationPersonController.service.setHostedShows(
              account.id,
              personIdText,
              notifyForHostedShows
            );
            res.status(200).json(row);
          } catch (err) {
            if (err instanceof PersonNotificationMissingError) {
              res.status(404).json({ message: 'Person notifications are off' });
              return;
            }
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

export { AccountNotificationPersonController };
