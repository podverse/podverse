import { hasOption } from '@workers/commands/commandLineOption.js';
import type { CommandLineArgs } from '@workers/commands/index.js';
import { getLogger } from '@workers/factories/logger.js';

import { AccountMembershipEnum as Membership } from '@podverse/helpers';
import { validateEmail, validatePassword, validateUsername } from '@podverse/helpers-validation';
import {
  Account,
  AccountCredentials,
  AccountCredentialsService,
  AccountMembershipStatus,
  AccountMembershipStatusService,
  AccountProfile,
  AccountProfileService,
  AccountService,
  AccountSettingsListenStatsService,
  AccountTermsAcceptanceService,
  BillingMembershipExtensionService,
  getDataSourceReadWrite,
  hashPassword,
} from '@podverse/orm';

import type { SimAccountProfile } from './seedAlphaSimUsersLib.js';
import {
  alphaSimProfilesPath,
  premiumExtensionDue,
  premiumExtensionEnd,
  readSimProfiles,
  redactSecret,
  simEmail,
  utcDayKey,
} from './seedAlphaSimUsersLib.js';

const HELP = `alphaSimUsersSeed

Creates or refreshes the Alpha simulated listeners in tools/alpha-sim-users/profiles.json.
Each account is verified, accepts the current terms and Taste Profile agreement, and
holds Premium through 365 days from this run. A later run refreshes the password and
writes a new Premium end only when the current end is inside 60 days. It does not
remove follows or taste. Notifications stay off.

Requires ALPHA_SIM_PASSWORD, TERMS_OF_SERVICE_VERSION, and
TASTE_PROFILE_AGREEMENT_VERSION. Those version values must match the Alpha API.
Optional ALPHA_SIM_PROFILES points at the profiles file. The workers image also
ships it at /opt/apps/workers/alpha-sim-profiles.json.

  --dry-run   Read the database and print create or refresh. Write nothing.
  --help      Show this text.
`;

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim() ?? '';
  if (value === '') {
    throw new Error(`Set ${name} before alphaSimUsersSeed.`);
  }
  return value;
}

function asMembership(id: number): Membership {
  if (id === Membership.Premium) {
    return Membership.Premium;
  }
  if (id === Membership.Trial) {
    return Membership.Trial;
  }
  throw new Error(`Alpha sim membership ${id} is not Trial or Premium`);
}

function readExpiry(value: Date | string | null | undefined): Date | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

async function loadCredentials(email: string): Promise<AccountCredentials | null> {
  return getDataSourceReadWrite().getRepository(AccountCredentials).findOne({ where: { email } });
}

async function loadAccount(accountId: number): Promise<Account> {
  const account = await getDataSourceReadWrite()
    .getRepository(Account)
    .findOne({
      where: { id: accountId },
    });
  if (account === null) {
    throw new Error(`Alpha sim account ${accountId} was not readable`);
  }
  return account;
}

async function loadStatus(accountId: number): Promise<AccountMembershipStatus> {
  const status = await getDataSourceReadWrite()
    .getRepository(AccountMembershipStatus)
    .findOne({
      where: { account: { id: accountId } },
      relations: { account_membership: true },
    });
  if (status === null) {
    throw new Error(`Alpha sim account ${accountId} has no membership status`);
  }
  return status;
}

async function seedOne(
  profile: SimAccountProfile,
  options: {
    dryRun: boolean;
    password: string;
    termsVersion: string;
    agreementVersion: string;
    locale: string;
    now: Date;
  }
): Promise<string> {
  const email = simEmail(profile.slug);
  if (!validateEmail(email) || !validateUsername(profile.slug)) {
    throw new Error(`Invalid alpha sim identity for ${profile.slug}`);
  }
  let credentials = await loadCredentials(email);
  const action = credentials === null ? 'create' : 'refresh';
  if (!options.dryRun && credentials === null) {
    await new AccountService().create(
      {
        email,
        username: profile.slug,
        password: options.password,
        locale: options.locale,
        terms_version: options.termsVersion,
      },
      true
    );
    credentials = await loadCredentials(email);
    if (credentials === null) {
      throw new Error(`Created ${profile.slug} but the credentials row was not readable`);
    }
  }

  let grant = action === 'create';
  if (credentials !== null) {
    const account = await loadAccount(credentials.account_id);
    const status = await loadStatus(account.id);
    grant = premiumExtensionDue(readExpiry(status.membership_expires_at), options.now);
    if (!options.dryRun) {
      if (action === 'refresh') {
        await new AccountCredentialsService().update(account, {
          email,
          username: credentials.username,
          password: await hashPassword(options.password),
        });
      }
      if (account.verified !== true) {
        await getDataSourceReadWrite()
          .getRepository(Account)
          .update({ id: account.id }, { verified: true });
      }
      const profileRow = await getDataSourceReadWrite()
        .getRepository(AccountProfile)
        .findOne({ where: { account: { id: account.id } } });
      await new AccountProfileService().update(account, {
        display_name: profile.displayName,
        bio: profileRow?.bio ?? null,
      });
      await new AccountTermsAcceptanceService().upsert(account.id, options.termsVersion);
      const listenStats = new AccountSettingsListenStatsService();
      const allowed = await listenStats.isListenStatsAllowed(account.id, options.agreementVersion);
      if (!allowed) {
        await listenStats.update({
          account_id: account.id,
          accepted: true,
          agreement_version: options.agreementVersion,
        });
      }
      if (grant) {
        await new BillingMembershipExtensionService().extendToDate({
          accountId: account.id,
          accountMembershipId: Membership.Premium,
          expiresAt: premiumExtensionEnd(options.now),
          idempotencyKey: `alpha-sim:${profile.slug}:${utcDayKey(options.now)}`,
        });
      }
      const after = await loadStatus(account.id);
      const membership = after.account_membership;
      if (membership === undefined || membership === null) {
        throw new Error(`Alpha sim account ${account.id} has no membership`);
      }
      await new AccountMembershipStatusService().update(account, {
        account_membership_id: asMembership(membership.id),
        allow_notifications: false,
      });
    }
  }

  const prefix = options.dryRun ? 'alpha-sim dry-run' : 'alpha-sim';
  return `${prefix} slug=${profile.slug} email=${email} action=${action} grant=${grant ? 'yes' : 'no'}`;
}

export async function alphaSimUsersSeed(args: CommandLineArgs): Promise<void> {
  const logger = getLogger();
  if (hasOption(args, 'help')) {
    logger.info(HELP);
    return;
  }
  const dryRun = hasOption(args, 'dry-run');
  const password = requiredEnv('ALPHA_SIM_PASSWORD');
  if (!validatePassword(password)) {
    throw new Error('ALPHA_SIM_PASSWORD does not meet the password rules.');
  }
  const termsVersion = requiredEnv('TERMS_OF_SERVICE_VERSION');
  const agreementVersion = requiredEnv('TASTE_PROFILE_AGREEMENT_VERSION');
  const locale = requiredEnv('DEFAULT_ACCOUNT_SETTINGS_LOCALE');
  const profiles = readSimProfiles(
    alphaSimProfilesPath(process.env.ALPHA_SIM_PROFILES, process.cwd())
  );
  const now = new Date();
  const failures: string[] = [];
  for (const profile of profiles) {
    try {
      logger.info(
        await seedOne(profile, { dryRun, password, termsVersion, agreementVersion, locale, now })
      );
    } catch (error) {
      const message = redactSecret(
        error instanceof Error ? error.message : 'seed failed',
        password
      );
      failures.push(`${profile.slug}: ${message}`);
      logger.error(`alpha-sim slug=${profile.slug} failed: ${message}`);
    }
  }
  if (failures.length > 0) {
    throw new Error(`alphaSimUsersSeed failed for ${failures.length} account(s)`);
  }
  logger.info(`${dryRun ? 'alpha-sim dry-run' : 'alpha-sim'} finished accounts=${profiles.length}`);
}
