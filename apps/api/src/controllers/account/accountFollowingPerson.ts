import { loggerService } from '@api/factories/loggerService.js';
import { ensureAuthenticated, getAuthenticatedUser } from '@api/lib/auth/index.js';
import { resolveAccountAllowsNotifications } from '@api/lib/tasteSubscribeSeed.js';
import { personIdTextParamSchema, validateBodyObject } from '@api/lib/validation/index.js';
import type { Request, Response } from 'express';
import Joi from 'joi';

import { followLimitRefusal } from '@podverse/helpers';
import {
  AccountFollowingPersonService,
  AccountNotificationPersonService,
  AccountSettingsNotificationService,
  FollowLimitReachedError,
  PersonMissingError,
} from '@podverse/orm';

import { handleGenericErrorResponse } from '../helpers/error.js';

class AccountFollowingPersonController {
  private static service = new AccountFollowingPersonService();
  private static notificationService = new AccountNotificationPersonService();
  private static settingsService = new AccountSettingsNotificationService();

  /**
   * Read as off when the settings row cannot be loaded: a follow must never turn notifications on
   * by accident.
   */
  private static async isAutoEnableOnSubscribeEnabled(accountId: number): Promise<boolean> {
    try {
      const settings =
        await AccountFollowingPersonController.settingsService.getByAccountId(accountId);
      return settings?.auto_enable_on_subscribe === true;
    } catch (err) {
      loggerService.error('Could not read auto_enable_on_subscribe for person follow', {
        account_id: accountId,
        error: err,
      });
      return false;
    }
  }

  /**
   * Whether a follow should enable person notifications: the account asked for it, and it still
   * has a valid membership with the notifications capability. Read as no when the account cannot be
   * loaded, so the follow still succeeds.
   */
  private static async shouldEnableNotificationsForFollow(accountId: number): Promise<boolean> {
    if (!(await AccountFollowingPersonController.isAutoEnableOnSubscribeEnabled(accountId))) {
      return false;
    }
    try {
      return await resolveAccountAllowsNotifications(accountId);
    } catch (err) {
      loggerService.error('Could not check notification access for person follow', {
        account_id: accountId,
        error: err,
      });
      return false;
    }
  }

  static async followPerson(req: Request, res: Response): Promise<void> {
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
            await AccountFollowingPersonController.service.followPerson(account.id, personIdText);
            if (
              await AccountFollowingPersonController.shouldEnableNotificationsForFollow(account.id)
            ) {
              try {
                await AccountFollowingPersonController.notificationService.enable(
                  account.id,
                  personIdText
                );
              } catch (err) {
                loggerService.error('Could not enable person notifications after follow', {
                  account_id: account.id,
                  error: err,
                  person_id_text: personIdText,
                });
              }
            }
            res.status(201).json({ message: 'Successfully followed person' });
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
        skipMembershipStatus: true,
        apiKeyAccess: { resource: 'subscriptions', action: 'create' },
      }
    );
  }

  static async unfollowPerson(req: Request, res: Response): Promise<void> {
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
            await AccountFollowingPersonController.service.unfollowPerson(account.id, personIdText);
            res.status(204).end();
          } catch (err) {
            handleGenericErrorResponse(res, err);
          }
        });
      },
      {
        skipMembershipStatus: true,
        apiKeyAccess: { resource: 'subscriptions', action: 'delete' },
      }
    );
  }
}

export { AccountFollowingPersonController };
