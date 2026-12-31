/**
 * Canonical Podverse test environment for Vitest integration tests and Playwright E2E servers.
 * Shares the repo-local backing infra (Postgres :5432, Valkey :6379, MQ :5684) and isolates
 * parallel git worktrees via slot-scoped DB names, Valkey DB indices, and host ports.
 */

const envOr = (keys: readonly string[], fallback: string): string => {
  const proc = typeof process !== 'undefined' ? process.env : undefined;
  if (proc) {
    for (const key of keys) {
      const value = proc[key];
      if (typeof value === 'string' && value.trim() !== '') {
        return value.trim();
      }
    }
  }
  return fallback;
};

const isSandboxContainer = (): boolean => envOr(['ORG_SANDBOX_CONTAINER'], '') === '1';

const testDbHost = (): string =>
  envOr(['TEST_DB_HOST'], isSandboxContainer() ? 'podverse_local_db' : '127.0.0.1');

const testKeyvaldbHost = (): string =>
  envOr(
    ['TEST_KEYVALDB_HOST'],
    isSandboxContainer() ? 'podverse_local_keyvaldb' : '127.0.0.1'
  );

const testMqHost = (): string =>
  envOr(['TEST_MQ_HOST'], isSandboxContainer() ? 'podverse_local_mq' : 'localhost');

const testMqPort = (): string => {
  const port = envOr(['TEST_MQ_PORT'], isSandboxContainer() ? '5672' : '5684');
  return isSandboxContainer() && port === '5684' ? '5672' : port;
};

const testMailerHost = (): string => {
  const explicit = envOr(['TEST_MAILER_HOST'], '');
  if (explicit !== '') {
    return explicit;
  }
  return isSandboxContainer() ? envOr(['MAILER_HOST'], 'podverse_e2e_mailpit') : 'localhost';
};

/** Default seconds for most `*_EXPIRATION` keys in test env (1 day). Mobile access stays at 900. */
export const PODVERSE_TEST_MIN_EXPIRATION = 86400;

const exp = String(PODVERSE_TEST_MIN_EXPIRATION);

/**
 * Playback presence leave grace for the web E2E API. Short, so the browser of one spec has left
 * the device menu before the next spec opens and expects to be the only device.
 */
export const WEB_E2E_PLAYBACK_PRESENCE_LEAVE_GRACE_MS = 500;

export type PodverseApiTestEnvProfile = 'apiVitest' | 'apiWebE2e' | 'apiMobileE2e';

export type BuildPodverseApiTestEnvOptions = {
  profile: PodverseApiTestEnvProfile;
};

export type PodverseManagementApiTestEnvProfile = 'managementApiVitest' | 'managementApiE2e';

export type ManagementApiE2eBucketMode = 'off' | 'fakeAws';

export type BuildPodverseManagementApiTestEnvOptions = {
  profile: PodverseManagementApiTestEnvProfile;
  /** Only used when profile is managementApiE2e. */
  bucketMode?: ManagementApiE2eBucketMode;
};

const apiTestEnvBase = (): Record<string, string> => ({
  NODE_ENV: 'test',
  LOG_LEVEL: 'error',
  LOG_DIR: '',
  BRAND_NAME: 'PodverseTest',
  USER_AGENT: 'Example Bot test/API/5',
  AUTH_JWT_SECRET: '11111111-1111-4111-8111-111111111111',
  AUTH_SESSION_IDLE_EXPIRATION: '31536000',
  AUTH_ACCESS_TOKEN_EXPIRATION: '900',
  AUTH_ALLOW_TOKEN_IN_RESPONSE_BODY: 'false',
  AUTH_SECOND_FACTOR_MODE: 'optional',
  AUTH_SECOND_FACTOR_KEY: '0123456789abcdef'.repeat(4),
  API_PREFIX: '/api',
  API_VERSION: '/v2',
  API_RELEASE: 'test-release',
  COOKIE_DOMAIN: 'localhost',
  DB_HOST: testDbHost(),
  DB_PORT: envOr(['TEST_DB_PORT'], '5432'),
  DB_APP_NAME: envOr(['TEST_DB_NAME'], 'podverse_app_test'),
  DB_APP_READ_USER: 'podverse_app_read',
  DB_APP_READ_PASSWORD: envOr(['TEST_DB_APP_READ_PASSWORD'], 'test'),
  DB_APP_READ_WRITE_USER: 'podverse_app_read_write',
  DB_APP_READ_WRITE_PASSWORD: envOr(['TEST_DB_APP_READ_WRITE_PASSWORD'], 'test'),
  WEB_PROTOCOL: 'http',
  WEB_DOMAIN: 'localhost',
  MESSAGE_QUEUE_PROTOCOL: 'tcp',
  MESSAGE_QUEUE_HOST: testMqHost(),
  MESSAGE_QUEUE_USERNAME: envOr(['TEST_MQ_USERNAME'], 'test'),
  MESSAGE_QUEUE_PASSWORD: envOr(['TEST_MQ_PASSWORD'], 'test'),
  MESSAGE_QUEUE_PORT: testMqPort(),
  KEYVALDB_HOST: testKeyvaldbHost(),
  KEYVALDB_PORT: envOr(['TEST_KEYVALDB_PORT'], '6379'),
  KEYVALDB_DB: envOr(['TEST_KEYVALDB_DB'], '1'),
  KEYVALDB_CACHE_EXPIRATION: exp,
  MAILER_HOST: testMailerHost(),
  MAILER_PORT: envOr(['MAILER_PORT'], '1025'),
  MAILER_USERNAME: 'test',
  MAILER_PASSWORD: 'test',
  MAILER_FROM: 'test@localhost',
  BRAND_COLOR_PRIMARY: '#000000',
  BRAND_BANNER_IMAGE_3X1_URL: 'https://example.test/brand-banner-3x1.png',
  ADD_BY_RSS_CREDENTIALS_ENCRYPTION_KEY: '0123456789abcdef'.repeat(4),
  OPML_IMPORT_MAX_FEEDS_PER_HOUR: '50',
  PLAYLIST_TAG_MAX_PER_PLAYLIST: '5',
  PLAYLIST_TAG_NAME_MAX_LENGTH: '50',
  EMAIL_CHANGE_VERIFICATION_TOKEN_EXPIRATION: exp,
  LEGAL_NAME: 'Test Legal',
  LEGAL_ADDRESS: 'Test Address',
  TERMS_OF_SERVICE_VERSION: '2026-10-15',
  TERMS_OF_SERVICE_CONTENT_DIR: '',
  CONTACT_EMAIL: 'contact@example.test',
  STATS_TRACK_EVENT_RETENTION_DAYS: '90',
  TASTE_PROFILE_AGREEMENT_VERSION: '2026-10-21',
  TASTE_PROFILE_AGREEMENT_CONTENT_DIR: '',
  VALUE_FOR_VALUE_AGREEMENT_VERSION: '2026-12-18',
  VALUE_FOR_VALUE_AGREEMENT_CONTENT_DIR: '',
  PODCAST_INDEX_AUTH_KEY: 'test',
  PODCAST_INDEX_BASE_URL: 'https://api.podcastindex.org/api/1.8.1',
  PODCAST_INDEX_SECRET_KEY: 'test',
  SOCIAL_FACEBOOK_PAGE_URL: '',
  SOCIAL_FACEBOOK_IMAGE_URL: '',
  SOCIAL_GITHUB_PAGE_URL: '',
  SOCIAL_GITHUB_IMAGE_URL: '',
  SOCIAL_REDDIT_PAGE_URL: '',
  SOCIAL_REDDIT_IMAGE_URL: '',
  SOCIAL_TWITTER_PAGE_URL: '',
  SOCIAL_TWITTER_IMAGE_URL: '',
  VERIFY_EMAIL_TOKEN_EXPIRATION: exp,
  RESET_PASSWORD_TOKEN_EXPIRATION: exp,
  MEMBERSHIP_PREMIUM_COST_MONTHLY: '3',
  MEMBERSHIP_PREMIUM_COST_ANNUALLY: '30',
  MEMBERSHIP_FREE_TRIAL_EXPIRATION: exp,
  METABOOST_SIGNING_KEY_PEM: '',
  METABOOST_APP_ASSERTION_ISS: '',
  PODCAST_FEED_URL: '',
  OTEL_SERVICE_NAME: 'podverse-api',
  OTEL_TRACES_EXPORT: 'none',
  DEFAULT_ACCOUNT_SETTINGS_LOCALE: 'en',
  // Off in every test profile. These overwrite a developer .env, so local sandbox
  // credentials cannot register PayPal, Apple, Google Play, or Strike during tests.
  BILLING_PAYPAL_ENABLED: '',
  BILLING_APPLE_IAP_ENABLED: '',
  BILLING_GOOGLE_PLAY_ENABLED: '',
  BILLING_STRIKE_ENABLED: '',
  // Blank in every test profile so a developer .env cannot narrow the catalog during tests.
  CATALOG_MUSIC_DISABLED: '',
  CATALOG_ADD_BY_RSS_DISABLED: '',
  CATALOG_PODCAST_INDEX_ID_ALLOWLIST: '',
});

const getApiProfileOverrides = (): Record<PodverseApiTestEnvProfile, Record<string, string>> => {
  const vitestApiPort = envOr(['VITEST_API_PORT'], '29999');
  const e2eWebApiPort = envOr(['E2E_WEB_API_PORT'], '4030');
  const e2eWebPort = envOr(['E2E_WEB_PORT'], '4032');
  const e2eMobileApiPort = envOr(['E2E_MOBILE_API_PORT'], '4230');
  const keyvaldbPassword = envOr(['TEST_KEYVALDB_PASSWORD'], 'test');

  return {
    apiVitest: {
      SERVER_ENV: 'local',
      API_PORT: vitestApiPort,
      API_ALLOWED_CORS_ORIGINS: `http://localhost:${envOr(['API_PORT'], '3000')}`,
      KEYVALDB_PASSWORD: keyvaldbPassword,
      ACCOUNT_SIGNUP_MODE: 'user_signup_email',
      AUTH_LOGIN_MAX_PER_MINUTE: '100',
      // POST /account cases in account.test.ts share one IP limiter. The production default
      // (3 per 10 minutes) 429s the later cases. The dedicated 429 case still walks until the cap.
      ACCOUNT_CREATE_MAX_PER_10_MINUTES: '30',
      // The signed-out remote-item resolve 429 case walks to this cap; the production default
      // (120 per minute) would make that case 121 requests.
      ACCOUNT_ADD_BY_RSS_REMOTE_ITEM_RESOLVE_ANON_MAX_PER_MINUTE: '10',
      // Directory match has no 429 case. The cap stays above what the API suite sends from one IP.
      CHANNEL_ADD_BY_RSS_MATCH_ANON_MAX_PER_MINUTE: '1000',
      // Legacy podcast lookup has no 429 case. The cap stays above what the API suite sends from one IP.
      LEGACY_PODCAST_LOOKUP_MAX_PER_MINUTE: '1000',
      LEGACY_PODCAST_LOOKUP_INSTALL_MAX_PER_MINUTE: '1000',
      // Episode lookup has no 429 case, so the cap stays above one IP's API-suite calls.
      LEGACY_EPISODE_LOOKUP_MAX_PER_MINUTE: '1000',
      LEGACY_EPISODE_LOOKUP_INSTALL_MAX_PER_MINUTE: '1000',
      API_PUBLIC_BASE_URL: `http://localhost:${vitestApiPort}`,
      PLAYBACK_PRESENCE_LEAVE_GRACE_MS: '5000',
    },
    apiWebE2e: {
      SERVER_ENV: 'local',
      API_PORT: e2eWebApiPort,
      // The web app shows this brand from the API public config, over the Next public env.
      BRAND_NAME: 'PodverseE2E',
      API_ALLOWED_CORS_ORIGINS: `http://localhost:${e2eWebPort}`,
      KEYVALDB_PASSWORD: keyvaldbPassword,
      ACCOUNT_SIGNUP_MODE: 'admin_only_email',
      API_PUBLIC_BASE_URL: `http://localhost:${e2eWebApiPort}`,
      PODVERSE_STARTUP_VALIDATION_SILENT: '1',
      // Effectively disable the /auth/login IP limiter for the full web E2E suite: every spec logs
      // in from the same localhost IP, so the production default (5/min) 429s the whole login-heavy
      // cluster. Login-429 behavior is covered by auth.test.ts under the apiVitest profile.
      AUTH_LOGIN_MAX_PER_MINUTE: '100000',
      // The default of 4 per 10 minutes is what a retry of this spec, or a mobile slot that
      // changes and restores, would trip. The route's own tests keep the default under apiVitest.
      ACCOUNT_CHANGE_PASSWORD_MAX_PER_10_MINUTES: '100000',
      // Every signed-in page load in a fresh browser runs the Add by RSS background refresh, which
      // first-parses the seeded follows. The default (20/hour per account) 429s later specs.
      ACCOUNT_ADD_BY_RSS_PARSE_ENQUEUE_MAX_PER_HOUR: '100000',
      // Same sentinel search / unparsed-feed fixtures as mobile E2E (no live Podcast Index).
      PODVERSE_E2E_FIXTURES: '1',
      // Seeded accounts listen in fast bursts across the whole suite. Keep both botted-listener
      // signals off so no account is flagged out of popularity; API integration tests cover them.
      STATS_FLAG_TOO_SOON_MINUTES: '0',
      STATS_FLAG_STORED_CAP_WITHIN_HOURS: '0',
      PLAYBACK_PRESENCE_LEAVE_GRACE_MS: String(WEB_E2E_PLAYBACK_PRESENCE_LEAVE_GRACE_MS),
    },
    apiMobileE2e: {
      SERVER_ENV: 'local',
      API_PORT: e2eMobileApiPort,
      API_ALLOWED_CORS_ORIGINS: 'http://localhost:8081,http://localhost:19006,http://127.0.0.1:8081',
      KEYVALDB_PASSWORD: keyvaldbPassword,
      ACCOUNT_SIGNUP_MODE: 'admin_only_email',
      API_PUBLIC_BASE_URL: `http://localhost:${e2eMobileApiPort}`,
      PODVERSE_STARTUP_VALIDATION_SILENT: '1',
      // Same reason as apiWebE2e: all Maestro flows log in from one host, so keep the login limiter
      // effectively off (sparse mobile logins only avoided the 5/min default by luck).
      AUTH_LOGIN_MAX_PER_MINUTE: '100000',
      // The default of 4 per 10 minutes is what a retry of this spec, or a mobile slot that
      // changes and restores, would trip. The route's own tests keep the default under apiVitest.
      ACCOUNT_CHANGE_PASSWORD_MAX_PER_10_MINUTES: '100000',
      // Multi-flow E2E repeatedly refreshes the seeded account's feeds; keep the enqueue limiter
      // effectively off so one flow cannot contaminate another through the long-lived API process.
      ACCOUNT_ADD_BY_RSS_PARSE_ENQUEUE_MAX_PER_HOUR: '100000',
      // Deterministic Podcast Index search + add-by-RSS parse (no live PI / MQ).
      PODVERSE_E2E_FIXTURES: '1',
      // Keep parity with production/default policy. E2E seed now clears OPML hourly
      // counter state in Valkey, so same-hour reruns remain deterministic at this cap.
      OPML_IMPORT_MAX_FEEDS_PER_HOUR: '50',
      // Seeded accounts listen in fast bursts across the whole suite. Keep both botted-listener
      // signals off so no account is flagged out of popularity; API integration tests cover them.
      STATS_FLAG_TOO_SOON_MINUTES: '0',
      STATS_FLAG_STORED_CAP_WITHIN_HOURS: '0',
      // The product grace: the mobile handoff flow waits it out after relaunch.
      PLAYBACK_PRESENCE_LEAVE_GRACE_MS: '5000',
    },
  };
};

export const buildPodverseApiTestEnv = (
  options: BuildPodverseApiTestEnvOptions
): Record<string, string> => ({
  ...apiTestEnvBase(),
  ...getApiProfileOverrides()[options.profile],
});

const managementApiTestEnvBase = (): Record<string, string> => ({
  NODE_ENV: 'test',
  LOG_LEVEL: 'error',
  LOG_DIR: '',
  AUTH_JWT_SECRET: '11111111-1111-4111-8111-111111111111',
  AUTH_SESSION_IDLE_EXPIRATION: '31536000',
  AUTH_ACCESS_TOKEN_EXPIRATION: '900',
  AUTH_ALLOW_TOKEN_IN_RESPONSE_BODY: 'false',
  MANAGEMENT_AUTH_SECOND_FACTOR_MODE: 'optional',
  MANAGEMENT_AUTH_SECOND_FACTOR_KEY: '0123456789abcdef'.repeat(4),
  MAILER_HOST: testMailerHost(),
  MAILER_PORT: envOr(['MAILER_PORT'], '1025'),
  MAILER_USERNAME: 'test',
  MAILER_PASSWORD: 'test',
  MAILER_FROM: 'test@localhost',
  API_PREFIX: '/api',
  API_VERSION: '/v2',
  API_RELEASE: 'test-release',
  COOKIE_DOMAIN: 'localhost',
  DB_HOST: testDbHost(),
  DB_PORT: envOr(['TEST_DB_PORT'], '5432'),
  DB_APP_NAME: envOr(['TEST_DB_NAME'], 'podverse_app_test'),
  DB_APP_READ_USER: 'podverse_app_read',
  DB_APP_READ_PASSWORD: envOr(['TEST_DB_APP_READ_PASSWORD'], 'test'),
  DB_APP_READ_WRITE_USER: 'podverse_app_read_write',
  DB_APP_READ_WRITE_PASSWORD: envOr(['TEST_DB_APP_READ_WRITE_PASSWORD'], 'test'),
  DB_MANAGEMENT_NAME: envOr(['TEST_MANAGEMENT_DB_NAME'], 'podverse_management_test'),
  DB_MANAGEMENT_READ_USER: 'podverse_management_read',
  DB_MANAGEMENT_READ_PASSWORD: envOr(['TEST_DB_MANAGEMENT_READ_PASSWORD'], 'test'),
  DB_MANAGEMENT_READ_WRITE_USER: 'podverse_management_read_write',
  DB_MANAGEMENT_READ_WRITE_PASSWORD: envOr(['TEST_DB_MANAGEMENT_READ_WRITE_PASSWORD'], 'test'),
  KEYVALDB_HOST: testKeyvaldbHost(),
  KEYVALDB_PORT: envOr(['TEST_KEYVALDB_PORT'], '6379'),
  KEYVALDB_DB: envOr(['TEST_KEYVALDB_DB'], '1'),
  KEYVALDB_PASSWORD: envOr(['TEST_KEYVALDB_PASSWORD'], 'test'),
  APP_WEB_PROTOCOL: 'http',
  APP_WEB_DOMAIN: 'localhost',
  MANAGEMENT_WEB_PROTOCOL: 'http',
  MANAGEMENT_WEB_DOMAIN: 'localhost',
  PROMETHEUS_ENABLED: 'false',
  OTEL_SERVICE_NAME: 'podverse-management-api',
  OTEL_TRACES_EXPORT: 'none',
  OTEL_EXPORTER_OTLP_ENDPOINT: '',
  // Off in every test profile. These overwrite a developer .env, so local sandbox
  // credentials cannot register PayPal, Apple, Google Play, or Strike during tests.
  BILLING_PAYPAL_ENABLED: '',
  BILLING_APPLE_IAP_ENABLED: '',
  BILLING_GOOGLE_PLAY_ENABLED: '',
  BILLING_STRIKE_ENABLED: '',
});

const getManagementProfileOverrides = (): Record<
  PodverseManagementApiTestEnvProfile,
  Record<string, string>
> => ({
  managementApiVitest: {
    BRAND_NAME: 'VitestBrand',
    USER_AGENT: 'Example Bot test/Management-API/5',
    API_PORT: envOr(['VITEST_MANAGEMENT_API_PORT'], '19999'),
    API_ALLOWED_CORS_ORIGINS: `http://localhost:${envOr(['API_PORT'], '3000')}`,
  },
  managementApiE2e: {
    SERVER_ENV: 'local',
    BRAND_NAME: 'PodverseTest',
    USER_AGENT: 'Example Bot test/API/5',
    API_PORT: envOr(['E2E_MANAGEMENT_API_PORT'], '4130'),
    API_ALLOWED_CORS_ORIGINS: `http://localhost:${envOr(['E2E_MANAGEMENT_WEB_PORT'], '4132')}`,
    PODVERSE_STARTUP_VALIDATION_SILENT: '1',
  },
});

const managementE2eBucketOff: Record<string, string> = {
  BUCKET_PROVIDER: '',
};

const managementE2eBucketFakeAws: Record<string, string> = {
  BUCKET_PROVIDER: 'aws-s3',
  BUCKET_ACCESS_KEY: 'test-e2e-access-key',
  BUCKET_SECRET_KEY: 'test-e2e-secret-key',
  BUCKET_REGION: 'us-east-1',
  BUCKET_NAME: 'test-e2e-bucket',
  BUCKET_CDN_BASE_URL: 'https://cdn.example.test',
};

export const buildPodverseManagementApiTestEnv = (
  options: BuildPodverseManagementApiTestEnvOptions
): Record<string, string> => {
  const base = {
    ...managementApiTestEnvBase(),
    ...getManagementProfileOverrides()[options.profile],
  };
  if (options.profile !== 'managementApiE2e') {
    return base;
  }
  const bucketMode = options.bucketMode ?? 'off';
  return {
    ...base,
    ...(bucketMode === 'fakeAws' ? managementE2eBucketFakeAws : managementE2eBucketOff),
  };
};

export const applyPodverseTestEnv = (env: Record<string, string>): void => {
  for (const [key, value] of Object.entries(env)) {
    process.env[key] = value;
  }
};

const shellQuote = (value: string): string => {
  if (value === '') {
    return '""';
  }
  if (/[\s"'\\$`!]/.test(value)) {
    return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
  }
  return value;
};

/** Build a shell prefix `KEY=value ...` safe for Playwright webServer `sh -c` commands. */
export const toShellEnvPrefix = (env: Record<string, string>): string =>
  Object.entries(env)
    .map(([key, value]) => `${key}=${shellQuote(value)}`)
    .join(' ');

export const PODVERSE_SKIP_DOTENV_ENV: Record<string, string> = {
  PODVERSE_SKIP_DOTENV: 'true',
};

/** When set to `1`, startup env validation logs failures only (E2E / Vitest drift tests). */
export const PODVERSE_STARTUP_VALIDATION_SILENT_ENV = {
  PODVERSE_STARTUP_VALIDATION_SILENT: '1',
} as const satisfies Record<string, string>;

/** Observability env for Playwright-spawned Next.js web app (instrumentation hook). */
export const PODVERSE_WEB_E2E_OBSERVABILITY_ENV = {
  OTEL_SERVICE_NAME: 'podverse-web',
  OTEL_TRACES_EXPORT: 'none',
} as const satisfies Record<string, string>;

/** Observability env for Playwright-spawned Next.js management-web app (instrumentation hook). */
export const PODVERSE_MANAGEMENT_WEB_E2E_OBSERVABILITY_ENV = {
  OTEL_SERVICE_NAME: 'podverse-management-web',
  OTEL_TRACES_EXPORT: 'none',
} as const satisfies Record<string, string>;
