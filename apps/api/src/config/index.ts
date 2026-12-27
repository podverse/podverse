/* eslint-disable @typescript-eslint/no-non-null-assertion -- env vars validated at startup in lib/startup/validation.ts */

import type { DirectoryFilterEngineConfig } from '@podverse/directory-filter-engine';
import { readDirectoryFilterEngineConfig } from '@podverse/directory-filter-engine';
import type { AccountSignupMode, SecondFactorMode } from '@podverse/helpers';
import {
  ACCOUNT_SIGNUP_MODE_VALUES,
  DEFAULT_AUTH_ACCESS_TOKEN_EXPIRATION,
  DEFAULT_AUTH_SESSION_IDLE_EXPIRATION,
  DEFAULT_FREE_TRIAL_EXPIRATION,
  DEFAULT_RESET_PASSWORD_TOKEN_EXPIRATION,
  DEFAULT_VERIFY_AND_EMAIL_CHANGE_TOKEN_EXPIRATION,
  isSecondFactorMode,
  MS_PER_SECOND,
  parseCountPerWindowEnvFromKey,
  parseOptionalNonNegativeInt,
  PLAYLIST_TAG_MAX_PER_PLAYLIST,
  PLAYLIST_TAG_MAX_PER_PLAYLIST_ENV_CEILING,
  PLAYLIST_TAG_NAME_MAX_LENGTH,
  POPULARITY_DEFAULT_ALL_TIME_RECOUNT_DAYS,
  POPULARITY_DEFAULT_DAILY_LISTEN_POPULARITY_CAP,
  POPULARITY_DEFAULT_DAILY_LISTEN_STORED_CAP,
  POPULARITY_DEFAULT_DAILY_OPEN_CAP,
  POPULARITY_DEFAULT_FLAG_STORED_CAP_WITHIN_HOURS,
  POPULARITY_DEFAULT_FLAG_TOO_SOON_MINUTES,
  POPULARITY_DEFAULT_LISTEN_MIN_INTERVAL_SECONDS,
  readOptionalPositiveExpirationEnv,
  readRequiredPositiveExpirationEnv,
} from '@podverse/helpers';
import type { BillingProcessorEnv, CatalogConfig } from '@podverse/helpers-config';
import { buildCatalogConfigFromEnv, readBillingProcessorEnv } from '@podverse/helpers-config';
import type { ObservabilityConfig } from '@podverse/observability/config';
import { buildObservabilityConfigFromEnv } from '@podverse/observability/config';

type SocialConfig = {
  pageUrl: string;
  imageUrl: string;
};

const parseAccountSignupMode = (raw: string | undefined): AccountSignupMode => {
  if (raw !== undefined) {
    for (const mode of ACCOUNT_SIGNUP_MODE_VALUES) {
      if (mode === raw) {
        return mode;
      }
    }
  }
  throw new Error('ACCOUNT_SIGNUP_MODE is missing or invalid');
};

type Config = {
  rateLimits: {
    authLogin: { windowMs: number; max: number };
    accountCreate: { windowMs: number; max: number };
    accountSendVerificationEmail: { windowMs: number; max: number };
    accountVerifyEmail: { windowMs: number; max: number };
    accountSendChangeEmail: { windowMs: number; max: number };
    accountVerifyEmailChange: { windowMs: number; max: number };
    accountSendResetPasswordEmail: { windowMs: number; max: number };
    accountResetPassword: { windowMs: number; max: number };
    accountSetPassword: { windowMs: number; max: number };
    accountChangePassword: { windowMs: number; max: number };
    accountDownloadData: { windowMs: number; max: number };
    accountOpmlExport: { windowMs: number; max: number };
    accountOpmlImportEnqueue: { windowMs: number; max: number };
    accountAddByRssParseEnqueue: { windowMs: number; max: number };
    accountAddByRssChaptersTranscript: { windowMs: number; max: number };
    accountAddByRssRemoteItemResolve: { windowMs: number; max: number };
    accountAddByRssRemoteItemResolveAnon: { windowMs: number; max: number };
    channelAddByRssMatch: { windowMs: number; max: number };
    channelAddByRssMatchAnon: { windowMs: number; max: number };
    legacyPodcastLookup: { windowMs: number; max: number };
    legacyPodcastLookupInstall: { windowMs: number; max: number };
    legacyEpisodeLookup: { windowMs: number; max: number };
    legacyEpisodeLookupInstall: { windowMs: number; max: number };
    accountChannelSeenRead: { windowMs: number; max: number };
    statsTrack: { windowMs: number; max: number };
    mqRssOnDemand: { windowMs: number; max: number };
    billingPurchase: { windowMs: number; max: number };
    billingWebhook: { windowMs: number; max: number };
    recommendationsRefresh: { windowMs: number; max: number };
    recommendationsPreview: { windowMs: number; max: number };
  };
  nodeEnv: string;
  serverEnv: string;
  userAgent: string;
  brandName: string;
  brand: {
    bannerImage3x1Url: string;
    colorPrimary: string;
  };
  log: {
    level: string;
    dir: string;
  };
  observability: ObservabilityConfig;
  extensions: {
    prometheus: {
      enabled: boolean;
    };
    otel: {
      otlpEndpoint: string;
      serviceName: string;
      resourceAttributes: string | undefined;
    };
  };
  auth: {
    jwtSecret: string;
    /** From AUTH_SESSION_IDLE_EXPIRATION, in seconds. Bounds the session row, web JWT, and refresh JWT. */
    sessionIdleExpiration: number;
    sessionCookieMaxAgeMs: number;
    /** From AUTH_ACCESS_TOKEN_EXPIRATION. Silently refreshed; does not bound sign-in length. */
    accessTokenExpiration: number;
    /** When true, login may include JWT in JSON if the client sends includeTokenInResponseBody (non-cookie clients only). */
    allowTokenInResponseBody: boolean;
  };
  secondFactor: {
    mode: () => SecondFactorMode;
    keyHex: () => string;
    emailPerAccountHour: () => number;
    emailPerAccountDay: () => number;
    emailPerIpHour: () => number;
  };
  api: {
    port: string;
    prefix: string;
    version: string;
    release: string;
    cookie: {
      domain: string;
    };
    allowedCORSOrigins: string[];
  };
  emailChangeVerification: {
    tokenExpiration: number;
  };
  legal: {
    name: string;
    address: string;
  };
  terms: {
    version: string;
    contentDir: string;
    contactEmail: string;
    retentionDays: string;
  };
  tasteProfileAgreement: {
    version: string;
    contentDir: string;
  };
  valueForValueAgreement: {
    version: string;
    contentDir: string;
  };
  popularityTracking: {
    /** Stored listens per listener per UTC day; each feeds the listener's Taste Profile. */
    dailyListenStoredCap: number;
    /**
     * Stored listens per listener per UTC day that count toward popularity; never above
     * `dailyListenStoredCap`.
     */
    dailyListenPopularityCap: number;
    /** Server seconds between one listener's new stored listens; 0 turns the check off. */
    listenMinIntervalSeconds: number;
    /** Counted profile and playlist opens per listener per UTC day, both kinds together. */
    dailyOpenCap: number;
    /**
     * Days after an opt-out during which the listener's new listens and opens count toward no
     * popularity total. Also the number of days in which one listener adds to an entity's all-time
     * total at most once. Startup validation rejects a value above
     * `STATS_TRACK_EVENT_RETENTION_DAYS`.
     */
    allTimeRecountDays: number;
    /**
     * Too-soon minutes in one unbroken run that flag a listener out of popularity; 0 turns the
     * signal off.
     */
    flagTooSoonMinutes: number;
    /**
     * Hours from a listener's first stored listen of a UTC day within which reaching
     * `dailyListenStoredCap` flags the listener out of popularity; 0 turns the signal off.
     */
    flagStoredCapWithinHours: number;
  };
  managedCopy: {
    contentDir: string;
  };
  mailer: {
    disabled: boolean;
    host: string;
    port: string;
    username: string;
    password: string;
    from: string;
  };
  billing: {
    /** `BILLING_ALLOW_TEST_ADAPTER`, for staging deployments that run with production settings. */
    allowTestAdapter: boolean;
    /** Raw `BILLING_SANDBOX_ALLOWED_ACCOUNT_IDS`. */
    sandboxAllowedAccountIds: string | undefined;
    /** `BILLING_SANDBOX_GRANT_ALL`. Every sandbox purchase grants while `NODE_ENV` is production. */
    grantAllSandboxPurchases: boolean;
    processors: BillingProcessorEnv;
  };
  podcastIndex: {
    authKey: string;
    baseUrl: string;
    publicBaseUrl: string | undefined;
    searchMax: number;
    secretKey: string;
  };
  /** Instance catalog settings. Blank keys keep today's behavior. */
  catalog: CatalogConfig;
  directoryFilter: DirectoryFilterEngineConfig;
  activeMQArtemis: {
    protocol: string;
    host: string;
    username: string;
    password: string;
    port: number;
  };
  keyvaldb: {
    host: string;
    port: number;
    password: string;
    db?: number;
    cacheExpiration: number;
  };
  playback: {
    /**
     * From PLAYBACK_PRESENCE_LEAVE_GRACE_MS. How long a device stays in the device menu after its
     * account event stream closes, so a quick reconnect does not drop it.
     */
    presenceLeaveGraceMs: number;
  };
  resetPassword: {
    tokenExpiration: number;
  };
  social: {
    facebook: SocialConfig;
    github: SocialConfig;
    reddit: SocialConfig;
    twitter: SocialConfig;
  };
  verifyEmail: {
    tokenExpiration: number;
  };
  web: {
    protocol: string;
    domain: string;
  };
  premium: {
    costMonthly: number;
    costAnnually: number;
    signupMode: AccountSignupMode;
    freeTrialExpiration: number;
  };
  e2e: {
    /** When true (apiMobileE2e), use deterministic local fixtures instead of live PI / MQ. */
    fixturesEnabled: boolean;
  };
  opmlImport: {
    /** Max new (PI enqueue / add-by-RSS) feeds per account per hour. */
    maxFeedsPerHour: number;
  };
  playlistTags: {
    maxPerPlaylist: number;
    nameMaxLength: number;
  };
  addByRss: {
    /** 64-hex AES-256 key that seals Basic Auth credentials for the parse queue (transit only). */
    credentialsEncryptionKey: string;
    /** Previous key during rotation; the worker tries it after the current key. */
    credentialsEncryptionKeyOld: string | undefined;
    /** Permit credentials over plain http — local development and E2E fixtures only. */
    allowInsecureCredentials: boolean;
  };
};

function readPlaylistTagLimitEnv(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }
  const parsed = parseOptionalNonNegativeInt(raw);
  if (parsed === undefined || parsed < min || parsed > max) {
    throw new Error(`${name} must be an integer from ${min} through ${max}`);
  }
  return parsed;
}

function readWholeNumberEnv(name: string, fallback: number, min: number): number {
  const parsed = parseOptionalNonNegativeInt(process.env[name]);
  return parsed !== undefined && parsed >= min ? parsed : fallback;
}

const statsListenStoredCap = readWholeNumberEnv(
  'STATS_LISTEN_DAILY_STORED_CAP',
  POPULARITY_DEFAULT_DAILY_LISTEN_STORED_CAP,
  1
);

const statsListenPopularityCap = Math.min(
  readWholeNumberEnv(
    'STATS_LISTEN_DAILY_POPULARITY_CAP',
    POPULARITY_DEFAULT_DAILY_LISTEN_POPULARITY_CAP,
    1
  ),
  statsListenStoredCap
);

export const config: Config = {
  rateLimits: {
    authLogin: parseCountPerWindowEnvFromKey({
      envValue: process.env.AUTH_LOGIN_MAX_PER_MINUTE,
      key: 'AUTH_LOGIN_MAX_PER_MINUTE',
      defaultMax: 5,
    }),
    accountCreate: parseCountPerWindowEnvFromKey({
      envValue: process.env.ACCOUNT_CREATE_MAX_PER_10_MINUTES,
      key: 'ACCOUNT_CREATE_MAX_PER_10_MINUTES',
      defaultMax: 3,
    }),
    accountSendVerificationEmail: parseCountPerWindowEnvFromKey({
      envValue: process.env.ACCOUNT_SEND_VERIFICATION_EMAIL_MAX_PER_10_MINUTES,
      key: 'ACCOUNT_SEND_VERIFICATION_EMAIL_MAX_PER_10_MINUTES',
      defaultMax: 4,
    }),
    accountVerifyEmail: parseCountPerWindowEnvFromKey({
      envValue: process.env.ACCOUNT_VERIFY_EMAIL_MAX_PER_10_MINUTES,
      key: 'ACCOUNT_VERIFY_EMAIL_MAX_PER_10_MINUTES',
      defaultMax: 10,
    }),
    accountSendChangeEmail: parseCountPerWindowEnvFromKey({
      envValue: process.env.ACCOUNT_SEND_CHANGE_EMAIL_MAX_PER_10_MINUTES,
      key: 'ACCOUNT_SEND_CHANGE_EMAIL_MAX_PER_10_MINUTES',
      defaultMax: 4,
    }),
    accountVerifyEmailChange: parseCountPerWindowEnvFromKey({
      envValue: process.env.ACCOUNT_VERIFY_EMAIL_CHANGE_MAX_PER_10_MINUTES,
      key: 'ACCOUNT_VERIFY_EMAIL_CHANGE_MAX_PER_10_MINUTES',
      defaultMax: 10,
    }),
    accountSendResetPasswordEmail: parseCountPerWindowEnvFromKey({
      envValue: process.env.ACCOUNT_SEND_RESET_PASSWORD_EMAIL_MAX_PER_10_MINUTES,
      key: 'ACCOUNT_SEND_RESET_PASSWORD_EMAIL_MAX_PER_10_MINUTES',
      defaultMax: 4,
    }),
    accountResetPassword: parseCountPerWindowEnvFromKey({
      envValue: process.env.ACCOUNT_RESET_PASSWORD_MAX_PER_10_MINUTES,
      key: 'ACCOUNT_RESET_PASSWORD_MAX_PER_10_MINUTES',
      defaultMax: 4,
    }),
    accountSetPassword: parseCountPerWindowEnvFromKey({
      envValue: process.env.ACCOUNT_SET_PASSWORD_MAX_PER_10_MINUTES,
      key: 'ACCOUNT_SET_PASSWORD_MAX_PER_10_MINUTES',
      defaultMax: 4,
    }),
    accountChangePassword: parseCountPerWindowEnvFromKey({
      envValue: process.env.ACCOUNT_CHANGE_PASSWORD_MAX_PER_10_MINUTES,
      key: 'ACCOUNT_CHANGE_PASSWORD_MAX_PER_10_MINUTES',
      defaultMax: 4,
    }),
    accountDownloadData: parseCountPerWindowEnvFromKey({
      envValue: process.env.ACCOUNT_DOWNLOAD_DATA_MAX_PER_DAY,
      key: 'ACCOUNT_DOWNLOAD_DATA_MAX_PER_DAY',
      defaultMax: 3,
    }),
    accountOpmlExport: parseCountPerWindowEnvFromKey({
      envValue: process.env.ACCOUNT_OPML_EXPORT_MAX_PER_HOUR,
      key: 'ACCOUNT_OPML_EXPORT_MAX_PER_HOUR',
      defaultMax: 10,
    }),
    accountOpmlImportEnqueue: parseCountPerWindowEnvFromKey({
      envValue: process.env.ACCOUNT_OPML_IMPORT_ENQUEUE_MAX_PER_HOUR,
      key: 'ACCOUNT_OPML_IMPORT_ENQUEUE_MAX_PER_HOUR',
      defaultMax: 10,
    }),
    accountAddByRssParseEnqueue: parseCountPerWindowEnvFromKey({
      envValue: process.env.ACCOUNT_ADD_BY_RSS_PARSE_ENQUEUE_MAX_PER_HOUR,
      key: 'ACCOUNT_ADD_BY_RSS_PARSE_ENQUEUE_MAX_PER_HOUR',
      defaultMax: 20,
    }),
    accountAddByRssChaptersTranscript: parseCountPerWindowEnvFromKey({
      envValue: process.env.ACCOUNT_ADD_BY_RSS_CHAPTERS_TRANSCRIPT_MAX_PER_MINUTE,
      key: 'ACCOUNT_ADD_BY_RSS_CHAPTERS_TRANSCRIPT_MAX_PER_MINUTE',
      defaultMax: 30,
    }),
    accountAddByRssRemoteItemResolve: parseCountPerWindowEnvFromKey({
      envValue: process.env.ACCOUNT_ADD_BY_RSS_REMOTE_ITEM_RESOLVE_MAX_PER_MINUTE,
      key: 'ACCOUNT_ADD_BY_RSS_REMOTE_ITEM_RESOLVE_MAX_PER_MINUTE',
      defaultMax: 30,
    }),
    accountAddByRssRemoteItemResolveAnon: parseCountPerWindowEnvFromKey({
      envValue: process.env.ACCOUNT_ADD_BY_RSS_REMOTE_ITEM_RESOLVE_ANON_MAX_PER_MINUTE,
      key: 'ACCOUNT_ADD_BY_RSS_REMOTE_ITEM_RESOLVE_ANON_MAX_PER_MINUTE',
      defaultMax: 120,
    }),
    channelAddByRssMatch: parseCountPerWindowEnvFromKey({
      envValue: process.env.CHANNEL_ADD_BY_RSS_MATCH_MAX_PER_MINUTE,
      key: 'CHANNEL_ADD_BY_RSS_MATCH_MAX_PER_MINUTE',
      defaultMax: 60,
    }),
    channelAddByRssMatchAnon: parseCountPerWindowEnvFromKey({
      envValue: process.env.CHANNEL_ADD_BY_RSS_MATCH_ANON_MAX_PER_MINUTE,
      key: 'CHANNEL_ADD_BY_RSS_MATCH_ANON_MAX_PER_MINUTE',
      defaultMax: 120,
    }),
    legacyPodcastLookup: parseCountPerWindowEnvFromKey({
      envValue: process.env.LEGACY_PODCAST_LOOKUP_MAX_PER_MINUTE,
      key: 'LEGACY_PODCAST_LOOKUP_MAX_PER_MINUTE',
      defaultMax: 30,
    }),
    legacyPodcastLookupInstall: parseCountPerWindowEnvFromKey({
      envValue: process.env.LEGACY_PODCAST_LOOKUP_INSTALL_MAX_PER_MINUTE,
      key: 'LEGACY_PODCAST_LOOKUP_INSTALL_MAX_PER_MINUTE',
      defaultMax: 10,
    }),
    legacyEpisodeLookup: parseCountPerWindowEnvFromKey({
      envValue: process.env.LEGACY_EPISODE_LOOKUP_MAX_PER_MINUTE,
      key: 'LEGACY_EPISODE_LOOKUP_MAX_PER_MINUTE',
      defaultMax: 30,
    }),
    legacyEpisodeLookupInstall: parseCountPerWindowEnvFromKey({
      envValue: process.env.LEGACY_EPISODE_LOOKUP_INSTALL_MAX_PER_MINUTE,
      key: 'LEGACY_EPISODE_LOOKUP_INSTALL_MAX_PER_MINUTE',
      defaultMax: 10,
    }),
    accountChannelSeenRead: parseCountPerWindowEnvFromKey({
      envValue: process.env.ACCOUNT_CHANNEL_SEEN_READ_MAX_PER_MINUTE,
      key: 'ACCOUNT_CHANNEL_SEEN_READ_MAX_PER_MINUTE',
      defaultMax: 60,
    }),
    statsTrack: parseCountPerWindowEnvFromKey({
      envValue: process.env.STATS_TRACK_MAX_PER_MINUTE,
      key: 'STATS_TRACK_MAX_PER_MINUTE',
      defaultMax: 60,
    }),
    mqRssOnDemand: parseCountPerWindowEnvFromKey({
      envValue: process.env.MQ_RSS_ON_DEMAND_MAX_PER_HOUR,
      key: 'MQ_RSS_ON_DEMAND_MAX_PER_HOUR',
      defaultMax: 20,
    }),
    billingPurchase: parseCountPerWindowEnvFromKey({
      envValue: process.env.BILLING_PURCHASE_MAX_PER_10_MINUTES,
      key: 'BILLING_PURCHASE_MAX_PER_10_MINUTES',
      defaultMax: 20,
    }),
    billingWebhook: parseCountPerWindowEnvFromKey({
      envValue: process.env.BILLING_WEBHOOK_MAX_PER_MINUTE,
      key: 'BILLING_WEBHOOK_MAX_PER_MINUTE',
      defaultMax: 120,
    }),
    recommendationsRefresh: parseCountPerWindowEnvFromKey({
      envValue: process.env.RECOMMENDATIONS_REFRESH_MAX_PER_HOUR,
      key: 'RECOMMENDATIONS_REFRESH_MAX_PER_HOUR',
      defaultMax: 6,
    }),
    recommendationsPreview: parseCountPerWindowEnvFromKey({
      envValue: process.env.RECOMMENDATIONS_PREVIEW_MAX_PER_MINUTE,
      key: 'RECOMMENDATIONS_PREVIEW_MAX_PER_MINUTE',
      defaultMax: 30,
    }),
  },
  nodeEnv: process.env.NODE_ENV!,
  serverEnv: process.env.SERVER_ENV!,
  userAgent: process.env.USER_AGENT!,
  brandName: process.env.BRAND_NAME!,
  brand: {
    bannerImage3x1Url: process.env.BRAND_BANNER_IMAGE_3X1_URL!,
    colorPrimary: process.env.BRAND_COLOR_PRIMARY!,
  },
  log: {
    level: process.env.LOG_LEVEL!,
    dir: process.env.LOG_DIR ?? '',
  },
  observability: buildObservabilityConfigFromEnv(process.env),
  extensions: {
    prometheus: {
      enabled: process.env.PROMETHEUS_ENABLED === 'true',
    },
    otel: {
      otlpEndpoint: process.env.OTEL_EXPORTER_OTLP_ENDPOINT!,
      serviceName: process.env.OTEL_SERVICE_NAME!,
      resourceAttributes: process.env.OTEL_RESOURCE_ATTRIBUTES,
    },
  },
  auth: (() => {
    const sessionIdleExpiration = readOptionalPositiveExpirationEnv(
      'AUTH_SESSION_IDLE_EXPIRATION',
      DEFAULT_AUTH_SESSION_IDLE_EXPIRATION
    );
    return {
      jwtSecret: process.env.AUTH_JWT_SECRET!,
      sessionIdleExpiration,
      sessionCookieMaxAgeMs: sessionIdleExpiration * MS_PER_SECOND,
      accessTokenExpiration: readOptionalPositiveExpirationEnv(
        'AUTH_ACCESS_TOKEN_EXPIRATION',
        DEFAULT_AUTH_ACCESS_TOKEN_EXPIRATION
      ),
      allowTokenInResponseBody: process.env.AUTH_ALLOW_TOKEN_IN_RESPONSE_BODY === 'true',
    };
  })(),
  secondFactor: {
    mode(): SecondFactorMode {
      const value = process.env.AUTH_SECOND_FACTOR_MODE;
      if (!isSecondFactorMode(value)) {
        throw new Error('AUTH_SECOND_FACTOR_MODE must be optional or required');
      }
      return value;
    },
    keyHex(): string {
      return process.env.AUTH_SECOND_FACTOR_KEY ?? '';
    },
    emailPerAccountHour(): number {
      return parseCountPerWindowEnvFromKey({
        envValue: process.env.AUTH_SECOND_FACTOR_EMAIL_MAX_PER_HOUR,
        key: 'AUTH_SECOND_FACTOR_EMAIL_MAX_PER_HOUR',
        defaultMax: 3,
      }).max;
    },
    emailPerAccountDay(): number {
      return parseCountPerWindowEnvFromKey({
        envValue: process.env.AUTH_SECOND_FACTOR_EMAIL_MAX_PER_DAY,
        key: 'AUTH_SECOND_FACTOR_EMAIL_MAX_PER_DAY',
        defaultMax: 5,
      }).max;
    },
    emailPerIpHour(): number {
      return parseCountPerWindowEnvFromKey({
        envValue: process.env.AUTH_SECOND_FACTOR_EMAIL_IP_MAX_PER_HOUR,
        key: 'AUTH_SECOND_FACTOR_EMAIL_IP_MAX_PER_HOUR',
        defaultMax: 5,
      }).max;
    },
  },
  api: {
    port: process.env.API_PORT!,
    prefix: process.env.API_PREFIX!,
    version: process.env.API_VERSION!,
    release: process.env.API_RELEASE!,
    cookie: {
      domain: process.env.COOKIE_DOMAIN!,
    },
    allowedCORSOrigins: process.env
      .API_ALLOWED_CORS_ORIGINS!.split(',')
      .map((origin) => origin.trim()),
  },
  emailChangeVerification: {
    tokenExpiration: readOptionalPositiveExpirationEnv(
      'EMAIL_CHANGE_VERIFICATION_TOKEN_EXPIRATION',
      DEFAULT_VERIFY_AND_EMAIL_CHANGE_TOKEN_EXPIRATION
    ),
  },
  legal: {
    name: process.env.LEGAL_NAME!,
    address: process.env.LEGAL_ADDRESS!,
  },
  terms: {
    version: process.env.TERMS_OF_SERVICE_VERSION ?? '',
    contentDir: process.env.TERMS_OF_SERVICE_CONTENT_DIR ?? '',
    contactEmail: process.env.CONTACT_EMAIL ?? '',
    retentionDays: process.env.STATS_TRACK_EVENT_RETENTION_DAYS ?? '',
  },
  tasteProfileAgreement: {
    version: process.env.TASTE_PROFILE_AGREEMENT_VERSION!,
    contentDir: process.env.TASTE_PROFILE_AGREEMENT_CONTENT_DIR ?? '',
  },
  valueForValueAgreement: {
    version: process.env.VALUE_FOR_VALUE_AGREEMENT_VERSION!,
    contentDir: process.env.VALUE_FOR_VALUE_AGREEMENT_CONTENT_DIR ?? '',
  },
  popularityTracking: {
    dailyListenStoredCap: statsListenStoredCap,
    dailyListenPopularityCap: statsListenPopularityCap,
    listenMinIntervalSeconds: readWholeNumberEnv(
      'STATS_LISTEN_MIN_INTERVAL_SECONDS',
      POPULARITY_DEFAULT_LISTEN_MIN_INTERVAL_SECONDS,
      0
    ),
    dailyOpenCap: readWholeNumberEnv('STATS_OPEN_DAILY_CAP', POPULARITY_DEFAULT_DAILY_OPEN_CAP, 1),
    allTimeRecountDays: readWholeNumberEnv(
      'STATS_ALL_TIME_RECOUNT_DAYS',
      POPULARITY_DEFAULT_ALL_TIME_RECOUNT_DAYS,
      1
    ),
    flagTooSoonMinutes: readWholeNumberEnv(
      'STATS_FLAG_TOO_SOON_MINUTES',
      POPULARITY_DEFAULT_FLAG_TOO_SOON_MINUTES,
      0
    ),
    flagStoredCapWithinHours: readWholeNumberEnv(
      'STATS_FLAG_STORED_CAP_WITHIN_HOURS',
      POPULARITY_DEFAULT_FLAG_STORED_CAP_WITHIN_HOURS,
      0
    ),
  },
  managedCopy: {
    contentDir: process.env.MANAGED_COPY_CONTENT_DIR ?? '',
  },
  mailer: {
    disabled:
      process.env.ACCOUNT_SIGNUP_MODE === 'admin_only_username' ||
      !process.env.MAILER_HOST ||
      !process.env.MAILER_PORT ||
      !process.env.MAILER_USERNAME ||
      !process.env.MAILER_PASSWORD ||
      !process.env.MAILER_FROM,
    host: process.env.MAILER_HOST!,
    port: process.env.MAILER_PORT!,
    username: process.env.MAILER_USERNAME!,
    password: process.env.MAILER_PASSWORD!,
    from: process.env.MAILER_FROM!,
  },
  billing: {
    allowTestAdapter: process.env.BILLING_ALLOW_TEST_ADAPTER === 'true',
    sandboxAllowedAccountIds: process.env.BILLING_SANDBOX_ALLOWED_ACCOUNT_IDS,
    grantAllSandboxPurchases: process.env.BILLING_SANDBOX_GRANT_ALL === 'true',
    processors: readBillingProcessorEnv(process.env),
  },
  podcastIndex: {
    authKey: process.env.PODCAST_INDEX_AUTH_KEY!,
    baseUrl: process.env.PODCAST_INDEX_BASE_URL!,
    publicBaseUrl: process.env.PODCAST_INDEX_PUBLIC_BASE_URL,
    searchMax: process.env.PODCAST_INDEX_SEARCH_MAX
      ? parseInt(process.env.PODCAST_INDEX_SEARCH_MAX, 10)
      : 50,
    secretKey: process.env.PODCAST_INDEX_SECRET_KEY!,
  },
  catalog: buildCatalogConfigFromEnv(process.env, ''),
  directoryFilter: readDirectoryFilterEngineConfig(process.env),
  activeMQArtemis: {
    protocol: process.env.MESSAGE_QUEUE_PROTOCOL!,
    host: process.env.MESSAGE_QUEUE_HOST!,
    username: process.env.MESSAGE_QUEUE_USERNAME!,
    password: process.env.MESSAGE_QUEUE_PASSWORD!,
    port: Number(process.env.MESSAGE_QUEUE_PORT!),
  },
  keyvaldb: {
    host: process.env.KEYVALDB_HOST!,
    port: Number(process.env.KEYVALDB_PORT!),
    password: process.env.KEYVALDB_PASSWORD!,
    db: (() => {
      const raw = process.env.KEYVALDB_DB;
      if (!raw || raw.trim() === '') return 0;
      const parsed = Number.parseInt(raw, 10);
      return Number.isInteger(parsed) && parsed >= 0 ? parsed : 0;
    })(),
    cacheExpiration: readRequiredPositiveExpirationEnv('KEYVALDB_CACHE_EXPIRATION'),
  },
  playback: {
    presenceLeaveGraceMs: Number(process.env.PLAYBACK_PRESENCE_LEAVE_GRACE_MS!),
  },
  resetPassword: {
    tokenExpiration: readOptionalPositiveExpirationEnv(
      'RESET_PASSWORD_TOKEN_EXPIRATION',
      DEFAULT_RESET_PASSWORD_TOKEN_EXPIRATION
    ),
  },
  social: {
    facebook: {
      pageUrl: process.env.SOCIAL_FACEBOOK_PAGE_URL!,
      imageUrl: process.env.SOCIAL_FACEBOOK_IMAGE_URL!,
    },
    github: {
      pageUrl: process.env.SOCIAL_GITHUB_PAGE_URL!,
      imageUrl: process.env.SOCIAL_GITHUB_IMAGE_URL!,
    },
    reddit: {
      pageUrl: process.env.SOCIAL_REDDIT_PAGE_URL!,
      imageUrl: process.env.SOCIAL_REDDIT_IMAGE_URL!,
    },
    twitter: {
      pageUrl: process.env.SOCIAL_TWITTER_PAGE_URL!,
      imageUrl: process.env.SOCIAL_TWITTER_IMAGE_URL!,
    },
  },
  verifyEmail: {
    tokenExpiration: readOptionalPositiveExpirationEnv(
      'VERIFY_EMAIL_TOKEN_EXPIRATION',
      DEFAULT_VERIFY_AND_EMAIL_CHANGE_TOKEN_EXPIRATION
    ),
  },
  web: {
    protocol: process.env.WEB_PROTOCOL!,
    domain: process.env.WEB_DOMAIN!,
  },
  premium: {
    costMonthly: Number(process.env.MEMBERSHIP_PREMIUM_COST_MONTHLY!),
    costAnnually: Number(process.env.MEMBERSHIP_PREMIUM_COST_ANNUALLY!),
    signupMode: parseAccountSignupMode(process.env.ACCOUNT_SIGNUP_MODE),
    freeTrialExpiration: readOptionalPositiveExpirationEnv(
      'MEMBERSHIP_FREE_TRIAL_EXPIRATION',
      DEFAULT_FREE_TRIAL_EXPIRATION
    ),
  },
  e2e: {
    fixturesEnabled: process.env.PODVERSE_E2E_FIXTURES === '1',
  },
  opmlImport: {
    maxFeedsPerHour: (() => {
      const raw = process.env.OPML_IMPORT_MAX_FEEDS_PER_HOUR;
      if (raw === undefined || raw.trim() === '') {
        return 50;
      }
      const parsed = Number.parseInt(raw, 10);
      return Number.isFinite(parsed) && parsed >= 1 ? parsed : 50;
    })(),
  },
  playlistTags: {
    maxPerPlaylist: readPlaylistTagLimitEnv(
      'PLAYLIST_TAG_MAX_PER_PLAYLIST',
      PLAYLIST_TAG_MAX_PER_PLAYLIST,
      1,
      PLAYLIST_TAG_MAX_PER_PLAYLIST_ENV_CEILING
    ),
    nameMaxLength: readPlaylistTagLimitEnv(
      'PLAYLIST_TAG_NAME_MAX_LENGTH',
      PLAYLIST_TAG_NAME_MAX_LENGTH,
      1,
      PLAYLIST_TAG_NAME_MAX_LENGTH
    ),
  },
  addByRss: {
    credentialsEncryptionKey: process.env.ADD_BY_RSS_CREDENTIALS_ENCRYPTION_KEY!,
    credentialsEncryptionKeyOld: process.env.ADD_BY_RSS_CREDENTIALS_ENCRYPTION_KEY_OLD,
    allowInsecureCredentials:
      process.env.NODE_ENV === 'development' || process.env.PODVERSE_E2E_FIXTURES === '1',
  },
};
