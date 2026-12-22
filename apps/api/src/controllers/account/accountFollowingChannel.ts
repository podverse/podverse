import { loggerService } from '@api/factories/loggerService.js';
import {
  ensureAuthenticated,
  getAuthenticatedUser,
  optionalEnsureAuthenticated,
} from '@api/lib/auth/index.js';
import { getParamRequired } from '@api/lib/params.js';
import {
  dropUnusedSubscribeSeedsForChannels,
  resolveAccountAllowsNotifications,
  resolveAccountStoresListens,
  resolveChannelIdsFromIdTexts,
  seedTasteFromSubscriptions,
} from '@api/lib/tasteSubscribeSeed.js';
import {
  accountIdTextParamSchema,
  channelIdTextParamSchema,
  validateBodyObject,
  validateParamsObject,
  validateQueryObject,
} from '@api/lib/validation/index.js';
import type { Request, Response } from 'express';
import Joi from 'joi';

import type { BulkFollowChannelsResponse } from '@podverse/helpers';
import {
  followLimitRefusal,
  MAX_BULK_FOLLOW_CHANNELS,
  QUERY_PARAMS_MEDIUMS,
  SharableStatusEnum,
  summarizeBulkFollowResults,
} from '@podverse/helpers';
import {
  AccountFollowingChannelService,
  AccountNotificationChannelService,
  AccountService,
  AccountSettingsNotificationService,
  FollowLimitReachedError,
} from '@podverse/orm';

import { handleGenericErrorResponse } from '../helpers/error.js';
import { readQueryParamsMedium, readRequestQuery } from '../helpers/requestFields.js';

class AccountFollowingChannelController {
  private static accountFollowingChannelService = new AccountFollowingChannelService();
  private static accountNotificationChannelService = new AccountNotificationChannelService();
  private static accountService = new AccountService();
  private static accountSettingsNotificationService = new AccountSettingsNotificationService();

  /**
   * Whether this account asked for notifications to follow along with its subscriptions.
   *
   * Read as off when the settings row cannot be loaded: a follow must never turn notifications on
   * by accident.
   */
  private static async isAutoEnableOnSubscribeEnabled(account_id: number): Promise<boolean> {
    try {
      const settings =
        await AccountFollowingChannelController.accountSettingsNotificationService.getByAccountId(
          account_id
        );
      return settings?.auto_enable_on_subscribe === true;
    } catch (err) {
      loggerService.error('Could not read auto_enable_on_subscribe for follow', {
        account_id,
        error: err,
      });
      return false;
    }
  }

  /**
   * Whether a follow should create notification rows: the account asked for it, and it still has
   * a valid membership with the notifications capability. Read as no when the account cannot be
   * loaded, so the follow still succeeds.
   */
  private static async shouldCreateNotificationsForFollow(account_id: number): Promise<boolean> {
    if (!(await AccountFollowingChannelController.isAutoEnableOnSubscribeEnabled(account_id))) {
      return false;
    }
    try {
      return await resolveAccountAllowsNotifications(account_id);
    } catch (err) {
      loggerService.error('Could not check notification access for follow', {
        account_id,
        error: err,
      });
      return false;
    }
  }

  /**
   * Whether this follow seeds Taste Profile rows. Read as no when the account cannot be loaded, so
   * the follow still succeeds.
   */
  private static async storesListensForFollow(account_id: number): Promise<boolean> {
    try {
      return await resolveAccountStoresListens(account_id);
    } catch (err) {
      loggerService.error('Could not check Taste Profile storage for follow', {
        account_id,
        error: err,
      });
      return false;
    }
  }

  /**
   * Create the per-channel notification row for a channel the account just followed.
   *
   * The follow has already succeeded and been recorded by the time this runs, so a failure here is
   * logged and swallowed — losing notifications is recoverable from Settings, losing the follow is
   * not.
   */
  private static async createNotificationChannelForFollow(
    account_id: number,
    channel_id_text: string
  ): Promise<void> {
    try {
      const existing =
        await AccountFollowingChannelController.accountNotificationChannelService.getByAccountIdAndChannelIdText(
          account_id,
          channel_id_text
        );
      if (existing !== null) {
        return;
      }

      await AccountFollowingChannelController.accountNotificationChannelService.create(
        account_id,
        channel_id_text
      );
    } catch (err) {
      loggerService.error('Could not auto-enable notifications for a followed channel', {
        account_id,
        channel_id_text,
        error: err,
      });
    }
  }

  static async getFollowedChannels(req: Request, res: Response): Promise<void> {
    const querySchema = Joi.object({
      medium: Joi.string()
        .valid(...QUERY_PARAMS_MEDIUMS)
        .required(),
    });

    validateParamsObject(Joi.object(accountIdTextParamSchema), req, res, async () => {
      validateQueryObject(querySchema, req, res, async () => {
        optionalEnsureAuthenticated(
          req,
          res,
          async (): Promise<void> => {
            try {
              const jwtUser = req.user;
              const account_id_text = getParamRequired(req, 'account_id_text');
              const query = readRequestQuery(req);
              const medium = readQueryParamsMedium(query);
              const account = await AccountFollowingChannelController.accountService.getByIdText(
                account_id_text,
                { relations: { sharable_status: true } }
              );
              if (!account) {
                res.status(404).json({ message: 'Account not found' });
                return;
              }

              if (account.sharable_status.id === SharableStatusEnum.Private) {
                if (!jwtUser?.id || account.id !== jwtUser.id) {
                  res.status(404).json({ message: 'Account not found' });
                  return;
                }
              }

              const followedChannels =
                await AccountFollowingChannelController.accountFollowingChannelService.getFollowedChannels(
                  account.id,
                  medium,
                  { relations: { channel: true } }
                );
              res.json(followedChannels);
            } catch (err) {
              handleGenericErrorResponse(res, err);
            }
          },
          { skipMembershipStatus: true }
        );
      });
    });
  }

  static async followChannel(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateBodyObject(Joi.object(channelIdTextParamSchema), req, res, async () => {
          const account = getAuthenticatedUser(req);
          const { channel_id_text } = req.body;

          try {
            const follow =
              await AccountFollowingChannelController.accountFollowingChannelService.followChannel(
                account.id,
                channel_id_text
              );

            await seedTasteFromSubscriptions(
              account.id,
              await AccountFollowingChannelController.storesListensForFollow(account.id),
              [follow.channel_id]
            );

            if (
              await AccountFollowingChannelController.shouldCreateNotificationsForFollow(account.id)
            ) {
              await AccountFollowingChannelController.createNotificationChannelForFollow(
                account.id,
                channel_id_text
              );
            }

            res.status(201).json({ message: 'Successfully followed channel' });
          } catch (err) {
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

  /**
   * Follow many channels at once, reporting an outcome per channel.
   *
   * Exists for mobile's sign-up merge: a signed-out user subscribes locally, and those follows are
   * pushed up in one request when they create an account. One single-follow call per channel would
   * hit rate limits and leave a partial merge behind on the first failure.
   *
   * Matches single follow: a session may follow without a valid membership, and an API key may
   * not. The follow limit still applies per channel.
   */
  static async followChannelsBulk(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        const bodySchema = Joi.object({
          channel_id_texts: Joi.array()
            .items(Joi.string().required())
            .min(1)
            .max(MAX_BULK_FOLLOW_CHANNELS)
            .required(),
        });

        validateBodyObject(bodySchema, req, res, async () => {
          const account = getAuthenticatedUser(req);
          const { channel_id_texts } = req.body;

          try {
            const results =
              await AccountFollowingChannelController.accountFollowingChannelService.followChannelsBulk(
                account.id,
                channel_id_texts
              );

            const followedIdTexts = results
              .filter((result) => result.outcome === 'followed')
              .map((result) => result.channel_id_text);
            const followedChannelIds = await resolveChannelIdsFromIdTexts(followedIdTexts);
            await seedTasteFromSubscriptions(
              account.id,
              await AccountFollowingChannelController.storesListensForFollow(account.id),
              followedChannelIds
            );

            if (
              await AccountFollowingChannelController.shouldCreateNotificationsForFollow(account.id)
            ) {
              // Only the channels this request actually followed: an already-followed channel was
              // handled when it was first followed, and its notification row is the user's to keep
              // or remove.
              for (const result of results) {
                if (result.outcome === 'followed') {
                  await AccountFollowingChannelController.createNotificationChannelForFollow(
                    account.id,
                    result.channel_id_text
                  );
                }
              }
            }

            const limited = results.find((result) => result.outcome === 'follow_limit');
            const response: BulkFollowChannelsResponse = {
              totals: summarizeBulkFollowResults(results),
              results,
              ...(limited?.limit === undefined
                ? {}
                : { follow_limit: followLimitRefusal(limited.limit) }),
            };
            // 200, not 201: a repeat submission creates nothing, and the caller reads the outcomes
            // to find out what actually changed.
            res.status(200).json(response);
          } catch (err) {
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

  static async unfollowChannel(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        validateBodyObject(Joi.object(channelIdTextParamSchema), req, res, async () => {
          const account = getAuthenticatedUser(req);
          const { channel_id_text } = req.body;

          try {
            await AccountFollowingChannelController.accountFollowingChannelService.unfollowChannel(
              account.id,
              channel_id_text
            );
            await dropUnusedSubscribeSeedsForChannels(account.id, [channel_id_text]);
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

export { AccountFollowingChannelController };
