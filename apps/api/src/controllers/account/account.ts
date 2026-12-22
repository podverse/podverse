import { config } from '@api/config/index.js';
import { handleReturnDataOrNotFound } from '@api/controllers/helpers/data.js';
import { handleGenericErrorResponse } from '@api/controllers/helpers/error.js';
import { getPaginationParams } from '@api/controllers/helpers/pagination.js';
import { loggerService } from '@api/factories/loggerService.js';
import { accountToJson } from '@api/lib/accountApiSerialization.js';
import {
  clearAuthCookie,
  ensureAuthenticated,
  getAuthenticatedSessionIdText,
  getAuthenticatedUser,
  optionalEnsureAuthenticated,
} from '@api/lib/auth//index.js';
import { endAccountSessions } from '@api/lib/auth/accountSessionStore.js';
import { verifyPassword } from '@api/lib/auth/password.js';
import {
  DIRECTORY_FILTER_INDEX,
  readDirectoryFilterTerm,
  resolveDirectoryFilter,
  sendDirectoryFilterError,
} from '@api/lib/directoryFilter/query.js';
import { getFollowedAccountIds } from '@api/lib/followed.js';
import {
  isConfiguredTermsVersion,
  sendInvalidTermsVersionResponse,
  TERMS_VERSION_MAX_LENGTH,
} from '@api/lib/legal/termsVersion.js';
import type { MailerSendResult } from '@api/lib/mailer/mailerSendResult.js';
import { sendEmailChangeVerificationEmail } from '@api/lib/mailer/sendChangeEmailVerificationEmail.js';
import { sendResetPasswordEmail } from '@api/lib/mailer/sendResetPasswordEmail.js';
import {
  probeVerificationMailer,
  sendVerificationEmail,
} from '@api/lib/mailer/sendVerificationEmail.js';
import { getParamRequired } from '@api/lib/params.js';
import { resolveSharableStatusId } from '@api/lib/resolveSharableStatusId.js';
import { getStatsOrder } from '@api/lib/stats.js';
import {
  directoryFilterTermSchema,
  emailBodySchema,
  pageQuerySchema,
  pageRangeQuerySchema,
  tokenBodySchema,
  validateBodyObject,
  validateParamsObject,
  validateQueryObject,
} from '@api/lib/validation/index.js';
import { ZipArchive } from 'archiver';
import type { Request, Response } from 'express';
import Joi from 'joi';
import { v4 as uuidv4 } from 'uuid';

import { getDirectoryFilterEngine } from '@podverse/directory-filter-engine';
import {
  ACCOUNT_CHANGE_PASSWORD_ERROR_CODES,
  ACCOUNT_RESPONSE_CODES,
  ERROR_MESSAGES,
  getAccountSignupModeCapabilities,
  getSharableStatusIdsForProfileType,
  MS_PER_SECOND,
  pageLookaheadTake,
  resolvePageLookahead,
  SharableStatusEnum,
} from '@podverse/helpers';
import { normalizeEmail } from '@podverse/helpers-validation';
import type {
  Account,
  AccountFollowingAccount,
  FindManyOptions,
  FindOptionsRelations,
  StatsPopularityAccount,
} from '@podverse/orm';
import {
  AccountCredentialsService,
  AccountDataExportService,
  AccountEmailChangeVerificationService,
  AccountFollowingAccountService,
  AccountMetaboostService,
  AccountResetPasswordService,
  AccountService,
  AccountSetPasswordService,
  AccountTermsAcceptanceService,
  AccountVerificationService,
  findOptionsRelationsFromPaths,
  mergeFindOptionsRelations,
  StatsPopularityAccountService,
} from '@podverse/orm';

import {
  readNullableString,
  readOptionalString,
  readQueryParamsStatsRange,
  readRequestBody,
  readRequestQuery,
  readRequiredNumber,
  readRequiredString,
} from '../helpers/requestFields.js';

const readSharableStatus = (body: Record<string, unknown>): SharableStatusEnum => {
  const value = readRequiredNumber(body, 'sharable_status');
  if (
    value === SharableStatusEnum.Public ||
    value === SharableStatusEnum.Unlisted ||
    value === SharableStatusEnum.Private
  ) {
    return value;
  }
  throw new Error('Expected a valid sharable_status');
};

const publicRelations: FindOptionsRelations<Account> = {
  account_following_channels: true,
  account_profile: true,
};

const privateRelations: FindOptionsRelations<Account> = findOptionsRelationsFromPaths<Account>([
  'account_credentials',
  'account_following_accounts',
  'account_following_add_by_rss_channels',
  'account_following_playlists',
  'account_membership_status',
  'account_membership_status.account_membership',
  'account_notification_channels',
  'account_notification_channels.account_notification_channel_types',
  'account_notification_persons',
  'account_settings',
  'account_terms_acceptance',
  'account_settings.account_settings_notification',
  'account_settings.account_settings_notification.account_settings_notification_types',
  'account_settings.account_settings_playback',
]);

const accountPublicRelations = publicRelations;

const accountTopListRelations: FindOptionsRelations<Account> = {
  account_profile: true,
  sharable_status: true,
};

const accountFullRelations = mergeFindOptionsRelations<Account>(publicRelations, privateRelations);

const popularityAccountProfileRelations = [
  'account',
  'account.account_profile',
  'account.sharable_status',
] as const;

const statsPopularityAccountRelations: FindOptionsRelations<StatsPopularityAccount> =
  findOptionsRelationsFromPaths<StatsPopularityAccount>(popularityAccountProfileRelations);

const followingAccountListRelations: FindOptionsRelations<AccountFollowingAccount> = {
  following_account: {
    account_profile: true,
  },
};

const accountCredentialsRelations: FindOptionsRelations<Account> = {
  account_credentials: true,
};

const accountCreatedJson = (result: MailerSendResult): { message: string; code?: string } => {
  if (result === 'failed') {
    return {
      message: 'Account created',
      code: ACCOUNT_RESPONSE_CODES.VERIFICATION_EMAIL_NOT_SENT,
    };
  }
  return { message: 'Account created' };
};

export class AccountController {
  private static accountService = new AccountService();
  private static accountMetaboostService = new AccountMetaboostService();
  private static accountCredentialsService = new AccountCredentialsService();
  private static accountEmailChangeVerificationService =
    new AccountEmailChangeVerificationService();
  private static accountResetPasswordService = new AccountResetPasswordService();
  private static accountSetPasswordService = new AccountSetPasswordService();
  private static accountVerificationService = new AccountVerificationService();
  private static accountFollowingAccountService = new AccountFollowingAccountService();
  private static statsPopularityAccountService = new StatsPopularityAccountService();
  private static accountDataExportService = new AccountDataExportService();

  static async getByIdText(req: Request, res: Response): Promise<void> {
    const paramsSchema = Joi.object({
      id_text: Joi.string().required(),
    });

    validateParamsObject(paramsSchema, req, res, async () => {
      optionalEnsureAuthenticated(
        req,
        res,
        async () => {
          try {
            const id_text = getParamRequired(req, 'id_text');
            const jwtUser = req.user;

            const config = { relations: accountPublicRelations };
            const data = await AccountController.accountService.getByIdText(id_text, config);

            if (!data) {
              handleReturnDataOrNotFound(res, null, 'Account');
              return;
            }

            // If user is viewing their own account, return it (even if private)
            if (jwtUser?.id && data.id === jwtUser.id) {
              // User is viewing their own profile via public link - frontend will redirect
              handleReturnDataOrNotFound(res, accountToJson(data), 'Account');
              return;
            }

            // For non-owners, only return if public or unlisted
            const sharableStatusIds = getSharableStatusIdsForProfileType('subscribed');
            const sharableStatusId = resolveSharableStatusId(data);
            if (sharableStatusId === undefined || !sharableStatusIds.includes(sharableStatusId)) {
              // Private account, return not found
              handleReturnDataOrNotFound(res, null, 'Account');
              return;
            }

            // Remove private data before returning
            const cleanedAccount = AccountController.removePrivateInformation(data);
            handleReturnDataOrNotFound(res, cleanedAccount, 'Account');
          } catch (error) {
            handleGenericErrorResponse(res, error);
          }
        },
        {
          skipMembershipStatus: true,
          apiKeyAccess: { resource: 'account', action: 'read' },
        }
      );
    });
  }

  static async getLoggedInAccount(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        try {
          const jwtUser = getAuthenticatedUser(req);
          const account_id = jwtUser.id;

          // Each relation loads in its own query so the row count stays the sum of the list sizes.
          const [data, sender_guid] = await Promise.all([
            AccountController.accountService.get(account_id, {
              relations: accountFullRelations,
              relationLoadStrategy: 'query',
            }),
            AccountController.accountMetaboostService.getSenderGuidByAccountId(account_id),
          ]);

          if (data === null) {
            handleReturnDataOrNotFound(res, null, 'Account');
            return;
          }

          if (data.account_credentials) {
            Reflect.deleteProperty(data.account_credentials, 'password');
          }

          if (sender_guid !== null) {
            Object.assign(data, { sender_guid });
          }

          handleReturnDataOrNotFound(res, accountToJson(data), 'Account');
        } catch (error) {
          handleGenericErrorResponse(res, error);
        }
      },
      {
        skipMembershipStatus: true,
        skipTermsAcceptance: true,
        apiKeyAccess: { resource: 'account', action: 'read' },
      }
    );
  }

  static async checkIfValidAuthSession(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        res.json({
          message: 'Valid auth session',
        });
      },
      { skipMembershipStatus: true, skipTermsAcceptance: true }
    );
  }

  static async getManyPublicRecent(req: Request, res: Response): Promise<void> {
    validateQueryObject(
      Joi.object({ ...pageQuerySchema, ...directoryFilterTermSchema }),
      req,
      res,
      async () => {
        try {
          const { page, limit, offset } = getPaginationParams(req);
          const term = readDirectoryFilterTerm(req.query.q);
          const resolution = await resolveDirectoryFilter(getDirectoryFilterEngine(), {
            term,
            indexUid: DIRECTORY_FILTER_INDEX.accounts,
            filter: [],
            limit,
            offset,
          });
          if (resolution.mode === 'error') {
            sendDirectoryFilterError(res, resolution);
            return;
          }

          if (resolution.mode === 'hits') {
            const accounts = await AccountController.accountService.getManyPublic(
              { relations: accountPublicRelations },
              { idTexts: resolution.ids }
            );
            res.json({
              data: accounts.map((account) => AccountController.removePrivateInformation(account)),
              meta: {
                page,
                count: resolution.estimatedTotal,
                limit,
              },
            });
            return;
          }

          // Fetch accounts with public sharable status, sorted by newest first
          const accounts = await AccountController.accountService.getManyPublic(
            {
              order: { id: 'DESC' },
              skip: offset,
              take: pageLookaheadTake(limit),
              relations: accountPublicRelations,
            },
            resolution.mode === 'column' ? { titleTerm: resolution.term } : undefined
          );
          const lookahead = resolvePageLookahead(accounts, limit, offset);

          res.json({
            data: lookahead.rows.map((account) =>
              AccountController.removePrivateInformation(account)
            ),
            meta: {
              page,
              count: lookahead.count,
              limit,
            },
          });
        } catch (error) {
          handleGenericErrorResponse(res, error);
        }
      }
    );
  }

  static async getManySubscribedAZ(req: Request, res: Response): Promise<void> {
    validateQueryObject(Joi.object(pageQuerySchema), req, res, async () => {
      ensureAuthenticated(
        req,
        res,
        async () => {
          try {
            const { page, limit, offset } = getPaginationParams(req);
            const jwtUser = getAuthenticatedUser(req);
            const account_id = jwtUser.id;

            let accounts: Account[] = [];
            let count = 0;

            // Get the account entity first
            const account = await AccountController.accountService.get(account_id);
            if (!account) {
              res.json({
                data: [],
                meta: {
                  page,
                  count: 0,
                  limit,
                },
              });
              return;
            }

            // Get followed accounts with alphabetical ordering
            const order: FindManyOptions<AccountFollowingAccount>['order'] = {
              following_account: { account_profile: { display_name: 'ASC' } },
            };
            const config: FindManyOptions<AccountFollowingAccount> = {
              skip: offset,
              take: limit,
              relations: followingAccountListRelations,
              order,
            };

            const { results: followedResults, count: followedCount } =
              await AccountController.accountFollowingAccountService._getAllWithCount(
                account,
                config
              );

            count = followedCount;
            accounts = followedResults
              .map((fa: AccountFollowingAccount) => fa.following_account)
              .filter(
                (account: Account | undefined): account is Account =>
                  account !== undefined && account.account_profile?.display_name !== null
              );

            // Filter by sharable status
            const sharableStatusIds = getSharableStatusIdsForProfileType('subscribed');
            accounts = accounts.filter((account) => {
              const sharableStatusId = resolveSharableStatusId(account);
              return sharableStatusId !== undefined && sharableStatusIds.includes(sharableStatusId);
            });

            // Remove private information from accounts before returning
            const filteredAccounts = accounts.map((account) =>
              AccountController.removePrivateInformation(account)
            );

            res.json({
              data: filteredAccounts,
              meta: {
                page,
                count,
                limit,
              },
            });
          } catch (error) {
            handleGenericErrorResponse(res, error);
          }
        },
        {
          skipMembershipStatus: true,
          apiKeyAccess: { resource: 'subscriptions', action: 'read' },
        }
      );
    });
  }

  static async getManySubscribedRecent(req: Request, res: Response): Promise<void> {
    validateQueryObject(Joi.object(pageQuerySchema), req, res, async () => {
      ensureAuthenticated(
        req,
        res,
        async () => {
          try {
            const { page, limit, offset } = getPaginationParams(req);
            const jwtUser = getAuthenticatedUser(req);
            const account_id = jwtUser.id;

            let accounts: Account[] = [];
            let count = 0;

            // Get the account entity first
            const account = await AccountController.accountService.get(account_id);
            if (!account) {
              res.json({
                data: [],
                meta: {
                  page,
                  count: 0,
                  limit,
                },
              });
              return;
            }

            // Get followed accounts sorted by newest first
            const order: FindManyOptions<AccountFollowingAccount>['order'] = {
              following_account: { id: 'DESC' },
            };
            const config: FindManyOptions<AccountFollowingAccount> = {
              skip: offset,
              take: limit,
              relations: followingAccountListRelations,
              order,
            };

            const { results: followedResults, count: followedCount } =
              await AccountController.accountFollowingAccountService._getAllWithCount(
                account,
                config
              );

            count = followedCount;
            accounts = followedResults
              .map((fa: AccountFollowingAccount) => fa.following_account)
              .filter(
                (account: Account | undefined): account is Account =>
                  account !== undefined && account.account_profile?.display_name !== null
              );

            // Filter by sharable status
            const sharableStatusIds = getSharableStatusIdsForProfileType('subscribed');
            accounts = accounts.filter((account) => {
              const sharableStatusId = resolveSharableStatusId(account);
              return sharableStatusId !== undefined && sharableStatusIds.includes(sharableStatusId);
            });

            // Remove private information from accounts before returning
            const filteredAccounts = accounts.map((account) =>
              AccountController.removePrivateInformation(account)
            );

            res.json({
              data: filteredAccounts,
              meta: {
                page,
                count,
                limit,
              },
            });
          } catch (error) {
            handleGenericErrorResponse(res, error);
          }
        },
        {
          skipMembershipStatus: true,
          apiKeyAccess: { resource: 'subscriptions', action: 'read' },
        }
      );
    });
  }

  static async getManyPublicTop(req: Request, res: Response): Promise<void> {
    validateQueryObject(
      Joi.object({ ...pageRangeQuerySchema, ...directoryFilterTermSchema }),
      req,
      res,
      async () => {
        try {
          const { page, limit, offset } = getPaginationParams(req);
          const query = readRequestQuery(req);
          const range = readQueryParamsStatsRange(query);
          const term = readDirectoryFilterTerm(req.query.q);
          const resolution = await resolveDirectoryFilter(getDirectoryFilterEngine(), {
            term,
            indexUid: DIRECTORY_FILTER_INDEX.accounts,
            filter: [],
            limit,
            offset,
          });
          if (resolution.mode === 'error') {
            sendDirectoryFilterError(res, resolution);
            return;
          }

          if (resolution.mode === 'hits') {
            const accounts = await AccountController.accountService.getManyPublic(
              { relations: accountTopListRelations },
              { idTexts: resolution.ids }
            );
            res.json({
              data: accounts.map((account) => AccountController.removePrivateInformation(account)),
              meta: {
                page,
                count: resolution.estimatedTotal,
                limit,
              },
            });
            return;
          }

          const orderField = getStatsOrder(range);
          const topConfig: FindManyOptions<StatsPopularityAccount> = {
            order: { [orderField]: 'DESC', account_id: 'ASC' },
            skip: offset,
            take: pageLookaheadTake(limit),
            relations: statsPopularityAccountRelations,
          };
          const statsResults = await AccountController.statsPopularityAccountService.getMany(
            topConfig,
            'global',
            orderField,
            resolution.mode === 'column' ? resolution.term : undefined
          );
          const accounts = statsResults.map((s: { account: Account }) => s.account).filter(Boolean);
          const lookahead = resolvePageLookahead(accounts, limit, offset);

          res.json({
            data: lookahead.rows.map((account) =>
              AccountController.removePrivateInformation(account)
            ),
            meta: {
              page,
              count: lookahead.count,
              limit,
            },
          });
        } catch (error) {
          handleGenericErrorResponse(res, error);
        }
      }
    );
  }

  static async getManySubscribedTop(req: Request, res: Response): Promise<void> {
    validateQueryObject(Joi.object(pageRangeQuerySchema), req, res, async () => {
      ensureAuthenticated(
        req,
        res,
        async () => {
          try {
            const { page, limit, offset } = getPaginationParams(req);
            const query = readRequestQuery(req);
            const range = readQueryParamsStatsRange(query);
            const jwtUser = getAuthenticatedUser(req);
            const account_id = jwtUser.id;

            const accountIds = await getFollowedAccountIds(account_id);
            let accounts: Account[] = [];
            let count = 0;

            if (accountIds.length) {
              const orderField = getStatsOrder(range);
              const config: FindManyOptions<StatsPopularityAccount> = {
                order: { [orderField]: 'DESC', account_id: 'ASC' },
                skip: offset,
                take: limit,
                relations: statsPopularityAccountRelations,
              };
              const results =
                await AccountController.statsPopularityAccountService.getManyByAccountsAndCount(
                  accountIds,
                  config,
                  'subscribed'
                );
              const statsResults = results[0];
              accounts = statsResults.map((s: { account: Account }) => s.account).filter(Boolean);
              count = results[1];
            }

            // Remove private information from accounts before returning
            const filteredAccounts = accounts.map((account) =>
              AccountController.removePrivateInformation(account)
            );

            res.json({
              data: filteredAccounts,
              meta: {
                page,
                count,
                limit,
              },
            });
          } catch (error) {
            handleGenericErrorResponse(res, error);
          }
        },
        {
          skipMembershipStatus: true,
          apiKeyAccess: { resource: 'subscriptions', action: 'read' },
        }
      );
    });
  }

  static async create(req: Request, res: Response): Promise<void> {
    const mode = config.premium.signupMode;
    const capabilities = getAccountSignupModeCapabilities(mode);
    if (!capabilities.canPublicSignup) {
      res.status(403).json({ message: 'Public signup is not available' });
      return;
    }

    const bodySchema = Joi.object({
      email: Joi.string().email().required(),
      password: Joi.string().min(8).required(),
      locale: Joi.string().required(),
      terms_version: Joi.string().max(TERMS_VERSION_MAX_LENGTH).required(),
    });

    validateBodyObject(bodySchema, req, res, async () => {
      const body = readRequestBody(req);
      const email = readRequiredString(body, 'email');
      const password = readRequiredString(body, 'password');
      const locale = readRequiredString(body, 'locale');
      const terms_version = readRequiredString(body, 'terms_version');

      try {
        if (!isConfiguredTermsVersion(terms_version)) {
          sendInvalidTermsVersionResponse(res);
          return;
        }

        await AccountController.accountService.create({
          email,
          password,
          locale,
          terms_version,
        });
        const result = await AccountController.sendVerificationEmailHelper(email);
        res.json(accountCreatedJson(result));
      } catch (error) {
        if (error instanceof Error && error.message === ERROR_MESSAGES.ACCOUNT.ALREADY_EXISTS) {
          const result = await AccountController.duplicateSignupMailerResult(email);
          res.json(accountCreatedJson(result));
        } else {
          handleGenericErrorResponse(res, error);
        }
      }
    });
  }

  static async acceptTerms(req: Request, res: Response): Promise<void> {
    const bodySchema = Joi.object({
      terms_version: Joi.string().max(TERMS_VERSION_MAX_LENGTH).required(),
    });

    validateBodyObject(bodySchema, req, res, async () => {
      ensureAuthenticated(
        req,
        res,
        async () => {
          try {
            const jwtUser = getAuthenticatedUser(req);
            const body = readRequestBody(req);
            const terms_version = readRequiredString(body, 'terms_version');

            if (!isConfiguredTermsVersion(terms_version)) {
              sendInvalidTermsVersionResponse(res);
              return;
            }

            const service = new AccountTermsAcceptanceService();
            const acceptance = await service.upsert(jwtUser.id, terms_version);
            res.status(201).json({
              data: {
                terms_version: acceptance.terms_version,
                accepted_at: acceptance.accepted_at.toISOString(),
              },
            });
          } catch (error) {
            handleGenericErrorResponse(res, error);
          }
        },
        { skipMembershipStatus: true, skipTermsAcceptance: true }
      );
    });
  }

  static async update(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        const bodySchema = Joi.object({
          display_name: Joi.string().allow(null).required(),
          bio: Joi.string().allow(null).required(),
          sharable_status: Joi.number()
            .valid(...Object.values(SharableStatusEnum))
            .required(),
          locale: Joi.string().required(),
        });

        validateBodyObject(bodySchema, req, res, async () => {
          try {
            const jwtUser = getAuthenticatedUser(req);
            const account_id = jwtUser.id;
            const body = readRequestBody(req);
            const dto = {
              display_name: readNullableString(body, 'display_name'),
              bio: readNullableString(body, 'bio'),
              sharable_status: readSharableStatus(body),
              locale: readRequiredString(body, 'locale'),
            };

            const updatedAccount = await AccountController.accountService.update(account_id, dto);
            res.json(updatedAccount);
          } catch (error) {
            handleGenericErrorResponse(res, error);
          }
        });
      },
      {
        skipMembershipStatus: false,
        apiKeyAccess: { resource: 'account', action: 'update' },
      }
    );
  }

  static async sendVerificationEmail(req: Request, res: Response): Promise<void> {
    validateBodyObject(Joi.object(emailBodySchema), req, res, async () => {
      try {
        const { email } = req.body;
        const result = await AccountController.sendVerificationEmailHelper(email);
        if (result === 'failed') {
          res.status(503).json({
            message: 'Verification email not sent',
            code: ACCOUNT_RESPONSE_CODES.VERIFICATION_EMAIL_NOT_SENT,
          });
          return;
        }
        res.json({
          message: 'Verification email sent',
        });
      } catch (error) {
        handleGenericErrorResponse(res, error);
      }
    });
  }

  /**
   * A missing address returns skipped and sends nothing. The handler uses the same 200 body as a
   * sent message so the response does not say whether the address is registered.
   */
  private static async sendVerificationEmailHelper(email: string): Promise<MailerSendResult> {
    const account = await AccountController.accountService.getByEmail(email);

    if (!account) {
      return 'skipped';
    }

    const verificationToken = uuidv4();
    const verificationTokenExpiresAt = new Date(
      Date.now() + config.verifyEmail.tokenExpiration * MS_PER_SECOND
    );

    await AccountController.accountVerificationService.update(account, {
      verification_token: verificationToken,
      verification_token_expires_at: verificationTokenExpiresAt,
    });

    return sendVerificationEmail(email, account.id_text, verificationToken);
  }

  /**
   * A second signup for an existing email matches a first signup.
   * Unverified accounts get another verification email. Verified accounts are
   * left unchanged, and the response still follows the mailer result so a
   * failed mailer does not reveal that the address is registered.
   */
  private static async duplicateSignupMailerResult(email: string): Promise<MailerSendResult> {
    try {
      const account = await AccountController.accountService.getByEmail(email);
      if (account !== null && account.verified === false) {
        return await AccountController.sendVerificationEmailHelper(email);
      }
    } catch (error) {
      loggerService.logError('Duplicate signup could not load the account', error);
    }

    return probeVerificationMailer();
  }

  static async verifyEmail(req: Request, res: Response): Promise<void> {
    validateBodyObject(Joi.object(tokenBodySchema), req, res, async () => {
      try {
        const { token } = req.body;
        const accountVerification =
          await AccountController.accountVerificationService.getByToken(token);

        if (!accountVerification) {
          res.status(400).json({ message: 'Invalid or expired verification token' });
          return;
        }

        await AccountController.accountService.verifyEmail(accountVerification.account.id);

        res.json({ message: 'Email verified successfully' });
      } catch (error) {
        handleGenericErrorResponse(res, error);
      }
    });
  }

  static async sendEmailChangeVerificationEmail(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        const bodySchema = Joi.object({
          new_email: Joi.string().email().required(),
        });

        validateBodyObject(bodySchema, req, res, async () => {
          try {
            const jwtUser = getAuthenticatedUser(req);
            const account_id = jwtUser.id;
            const { new_email } = req.body;

            await AccountController.sendEmailChangeVerificationEmailHelper(account_id, new_email);
            res.json({
              message: 'Email change verification email sent',
            });
          } catch (error) {
            console.error('[AccountController.sendEmailChangeVerificationEmail] error', error);
            handleGenericErrorResponse(res, error);
          }
        });
      },
      { skipMembershipStatus: false }
    );
  }

  private static async sendEmailChangeVerificationEmailHelper(
    account_id: number,
    pending_email_address: string
  ): Promise<void> {
    const account = await AccountController.accountService.get(account_id, {
      relations: accountCredentialsRelations,
    });
    if (!account) {
      console.warn('[AccountController.sendEmailChangeVerificationEmailHelper] account not found', {
        account_id,
      });
      throw new Error('Account not found.');
    }

    const verificationToken = uuidv4();
    const verificationTokenExpiresAt = new Date(
      Date.now() + config.emailChangeVerification.tokenExpiration * MS_PER_SECOND
    );

    await AccountController.accountEmailChangeVerificationService.create(account, {
      verification_token: verificationToken,
      verification_token_expires_at: verificationTokenExpiresAt,
      pending_email_address: normalizeEmail(pending_email_address),
    });

    const result = await sendEmailChangeVerificationEmail(pending_email_address, verificationToken);
    if (result === 'failed') {
      throw new Error('Internal Server Error');
    }
  }

  static async verifyEmailChange(req: Request, res: Response): Promise<void> {
    validateBodyObject(Joi.object(tokenBodySchema), req, res, async () => {
      try {
        const { token } = req.body;
        const accountEmailChangeVerification =
          await AccountController.accountEmailChangeVerificationService.getByToken(token);

        if (!accountEmailChangeVerification) {
          res.status(400).json({ message: 'Invalid or expired verification token' });
          return;
        }

        const dto = {
          email: accountEmailChangeVerification.pending_email_address,
        };

        const existingByEmail = await AccountController.accountCredentialsService.getByEmail(
          dto.email
        );
        if (
          existingByEmail !== null &&
          existingByEmail.account_id !== accountEmailChangeVerification.account.id
        ) {
          res.status(409).json({ message: 'Email already in use' });
          return;
        }

        await AccountController.accountCredentialsService.update(
          accountEmailChangeVerification.account,
          dto
        );

        await AccountController.accountEmailChangeVerificationService.deleteByAccountId(
          accountEmailChangeVerification.account.id
        );

        res.json({ message: 'Email change verified successfully' });
      } catch (error) {
        handleGenericErrorResponse(res, error);
      }
    });
  }

  static async sendResetPasswordEmail(req: Request, res: Response): Promise<void> {
    validateBodyObject(Joi.object(emailBodySchema), req, res, async () => {
      try {
        const { email } = req.body;
        await AccountController.sendResetPasswordEmailHelper(email);
        res.json({
          message: 'Reset password email sent',
        });
      } catch (error) {
        handleGenericErrorResponse(res, error);
      }
    });
  }

  /**
   * A missing address returns without sending. The handler still answers 200 so the response
   * does not say whether the address is registered.
   */
  private static async sendResetPasswordEmailHelper(email: string): Promise<void> {
    const account = await AccountController.accountService.getByEmail(email);

    if (!account) {
      return;
    }

    const resetToken = uuidv4();
    const resetTokenExpiresAt = new Date(
      Date.now() + config.resetPassword.tokenExpiration * MS_PER_SECOND
    );

    await AccountController.accountResetPasswordService.update(account, {
      reset_token: resetToken,
      reset_token_expires_at: resetTokenExpiresAt,
    });

    await sendResetPasswordEmail(email, account.id_text, resetToken);
  }

  static async changePassword(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        const bodySchema = Joi.object({
          current_password: Joi.string().required(),
          new_password: Joi.string().required(),
        });

        validateBodyObject(bodySchema, req, res, async () => {
          try {
            const jwtUser = getAuthenticatedUser(req);
            const { current_password, new_password } = req.body;

            const account = await AccountController.accountService.get(jwtUser.id, {
              relations: accountCredentialsRelations,
            });
            const passwordHash = account?.account_credentials?.password;
            const currentPasswordMatches =
              passwordHash !== undefined &&
              passwordHash !== '' &&
              (await verifyPassword(current_password, passwordHash));
            if (!currentPasswordMatches) {
              res.status(400).json({
                message: 'Current password is incorrect',
                code: ACCOUNT_CHANGE_PASSWORD_ERROR_CODES.CURRENT_PASSWORD_INCORRECT,
              });
              return;
            }

            const result = await AccountController.accountService.resetPassword(
              jwtUser.id,
              new_password
            );
            if (result === 'invalid_new_password') {
              res.status(400).json({
                message: 'New password does not meet the requirements',
                code: ACCOUNT_CHANGE_PASSWORD_ERROR_CODES.INVALID_NEW_PASSWORD,
              });
              return;
            }

            const revokedCount = await endAccountSessions({
              accountId: jwtUser.id,
              reason: 'password_changed',
              exceptSessionIdText: getAuthenticatedSessionIdText(req),
            });

            res.json({ message: 'Password changed', revoked_count: revokedCount });
          } catch (error) {
            handleGenericErrorResponse(res, error);
          }
        });
      },
      { skipMembershipStatus: true, skipTermsAcceptance: true }
    );
  }

  static async resetPassword(req: Request, res: Response): Promise<void> {
    const bodySchema = Joi.object({
      token: Joi.string().required(),
      password: Joi.string().required(),
    });

    validateBodyObject(bodySchema, req, res, async () => {
      try {
        const { token, password } = req.body;
        const accountResetPassword =
          await AccountController.accountResetPasswordService.getByToken(token);

        if (!accountResetPassword) {
          res.status(400).json({ message: 'Invalid or expired reset password token' });
          return;
        }

        const result = await AccountController.accountService.resetPassword(
          accountResetPassword.account.id,
          password
        );
        if (result === 'invalid_new_password') {
          res.status(400).json({ message: 'Password does not meet the requirements' });
          return;
        }

        await endAccountSessions({
          accountId: accountResetPassword.account.id,
          reason: 'password_changed',
          exceptSessionIdText: null,
        });
        clearAuthCookie(res);

        res.json({ message: 'Password reset successfully' });
      } catch (error) {
        handleGenericErrorResponse(res, error);
      }
    });
  }

  static async delete(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        try {
          const jwtUser = getAuthenticatedUser(req);
          const account_id = jwtUser.id;
          await AccountController.accountService.delete(account_id);
          clearAuthCookie(res);
          res.json({ message: 'Account deleted successfully' });
        } catch (error) {
          handleGenericErrorResponse(res, error);
        }
      },
      { skipMembershipStatus: true, skipTermsAcceptance: true }
    );
  }

  static async downloadData(req: Request, res: Response): Promise<void> {
    ensureAuthenticated(
      req,
      res,
      async () => {
        try {
          const jwtUser = getAuthenticatedUser(req);
          const account_id = jwtUser.id;

          const exportData =
            await AccountController.accountDataExportService.exportUserData(account_id);

          // Create zip file with JSON data
          const archive = new ZipArchive({
            zlib: { level: 9 }, // Maximum compression
          });

          // Set headers for zip file download
          const filename = `podverse-data-export-${new Date().toISOString().split('T')[0]}.zip`;
          res.setHeader('Content-Type', 'application/zip');
          res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

          // Pipe archive data to response
          archive.pipe(res);

          // Add JSON data to zip
          const jsonString = JSON.stringify(exportData, null, 2);
          archive.append(jsonString, { name: 'data.json' });

          // Finalize the archive
          await archive.finalize();
        } catch (error) {
          handleGenericErrorResponse(res, error);
        }
      },
      { skipMembershipStatus: true, skipTermsAcceptance: true }
    );
  }

  static async setPassword(req: Request, res: Response): Promise<void> {
    try {
      const body = readRequestBody(req);
      const token = readOptionalString(body, 'token');
      const password = readOptionalString(body, 'password');
      const email = readOptionalString(body, 'email');

      if (!token || !password) {
        res.status(400).json({ message: 'Token and password are required' });
        return;
      }

      const setPasswordRecord = await AccountController.accountSetPasswordService.getByToken(token);
      if (!setPasswordRecord) {
        res.status(400).json({ message: 'Invalid or expired token' });
        return;
      }

      if (new Date() > new Date(setPasswordRecord.set_password_token_expires_at)) {
        res.status(400).json({ message: 'Token has expired' });
        return;
      }

      const account = setPasswordRecord.account;
      if (!account) {
        res.status(400).json({ message: 'Account not found' });
        return;
      }

      const mode = config.premium.signupMode;
      const capabilities = getAccountSignupModeCapabilities(mode);

      const accountHasIdentifier =
        (account.account_credentials?.email !== null &&
          account.account_credentials?.email !== undefined) ||
        (account.account_credentials?.username !== null &&
          account.account_credentials?.username !== undefined);

      if (capabilities.requiresEmailAtInviteCompletion && !email && !accountHasIdentifier) {
        res
          .status(400)
          .json({ message: 'Email is required to complete account setup in this mode' });
        return;
      }

      const result = await AccountController.accountService.resetPassword(account.id, password);
      if (result === 'invalid_new_password') {
        res.status(400).json({ message: 'Password does not meet the requirements' });
        return;
      }

      if (email && account.account_credentials?.email === null) {
        const accountCredentialsService = new AccountCredentialsService();
        await accountCredentialsService.update(account, { email });
      }

      await AccountController.accountService.verifyEmail(account.id);

      await AccountController.accountSetPasswordService.deleteByAccountId(account.id);

      await endAccountSessions({
        accountId: account.id,
        reason: 'password_changed',
        exceptSessionIdText: null,
      });
      clearAuthCookie(res);

      res.json({ message: 'Password set successfully' });
    } catch (error) {
      handleGenericErrorResponse(res, error);
    }
  }

  /**
   * Removes private information from an account object to prevent data leakage in public endpoints.
   * This includes removing password and email from account_credentials, and account_membership_status.
   *
   * @param account - The account object to clean
   * @returns A new account object with private information removed
   */
  private static removePrivateInformation<
    T extends {
      account_credentials?: { password?: string; email?: string | null };
      account_membership_status?: unknown;
      sharable_status_id?: number | null;
      sharable_status?: unknown;
    },
  >(account: T): Omit<T, 'sharable_status'> {
    const cleanedAccount = { ...account };

    if (cleanedAccount.account_credentials) {
      cleanedAccount.account_credentials = { ...cleanedAccount.account_credentials };
      delete cleanedAccount.account_credentials.password;
      delete cleanedAccount.account_credentials.email;
    }

    if (cleanedAccount.account_membership_status) {
      delete cleanedAccount.account_membership_status;
    }

    return accountToJson(cleanedAccount);
  }
}
