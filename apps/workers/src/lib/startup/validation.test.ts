import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getRequiredEnvKeysForCommand,
  getValidationResultsForCommand,
  validateStartupRequirements,
} from './validation.js';

const CREDENTIALS_KEY = 'ADD_BY_RSS_CREDENTIALS_ENCRYPTION_KEY';

const missingRequiredMessage =
  'FATAL: 1 required environment variable(s) are missing or invalid. Please check the validation output above for details.';

/** Env that satisfies every workers category except the Add by RSS transit key. */
const startupEnv = (): Record<string, string> => ({
  USER_AGENT: 'Example Bot test/Workers/5',
  LOG_LEVEL: 'error',
  OTEL_SERVICE_NAME: 'podverse-workers',
  OTEL_TRACES_EXPORT: 'none',
  DB_HOST: '127.0.0.1',
  DB_PORT: '5732',
  DB_APP_NAME: 'podverse_app_test',
  DB_APP_READ_USER: 'podverse_app_read',
  DB_APP_READ_PASSWORD: 'test',
  DB_APP_READ_WRITE_USER: 'podverse_app_read_write',
  DB_APP_READ_WRITE_PASSWORD: 'test',
  DEFAULT_ACCOUNT_SETTINGS_LOCALE: 'en',
  MESSAGE_QUEUE_PROTOCOL: 'tcp',
  MESSAGE_QUEUE_HOST: 'localhost',
  MESSAGE_QUEUE_USERNAME: 'test',
  MESSAGE_QUEUE_PASSWORD: 'test',
  MESSAGE_QUEUE_PORT: '61616',
  KEYVALDB_HOST: '127.0.0.1',
  KEYVALDB_PORT: '6679',
  KEYVALDB_PASSWORD: 'test',
  KEYVALDB_CACHE_EXPIRATION: '86400',
  PODCAST_INDEX_BASE_URL: 'https://api.podcastindex.org/api/1.8.1',
  PODCAST_INDEX_DUPLICATE_MERGE_MODE: 'off',
  PODCAST_INDEX_DEAD_FEED_RETIRE_MODE: 'off',
  PODCAST_INDEX_AUTH_KEY: 'test',
  PODCAST_INDEX_SECRET_KEY: 'test',
  WEB_PROTOCOL: 'http',
  WEB_DOMAIN: 'localhost',
  BRAND_NAME: 'PodverseTest',
});

const snapshotProcessEnv = (): Record<string, string | undefined> => ({ ...process.env });

const restoreProcessEnv = (snapshot: Record<string, string | undefined>): void => {
  for (const key of Object.keys(process.env)) {
    if (!(key in snapshot)) {
      delete process.env[key];
    }
  }
  for (const [key, value] of Object.entries(snapshot)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
};

const installEnv = (values: Record<string, string>): void => {
  for (const key of Object.keys(process.env)) {
    delete process.env[key];
  }
  for (const [key, value] of Object.entries(values)) {
    process.env[key] = value;
  }
};

const consoleErrorText = (): string =>
  vi
    .mocked(console.error)
    .mock.calls.map((call) => call.map((part) => String(part)).join(' '))
    .join('\n');

const expectStartupSucceeds = (commandName: string): void => {
  try {
    validateStartupRequirements(commandName);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${commandName}: ${message}`, { cause: error });
  }
};

describe('Add by RSS credential key validation', () => {
  let envSnapshot: Record<string, string | undefined>;

  beforeEach(() => {
    envSnapshot = snapshotProcessEnv();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  });

  afterEach(() => {
    restoreProcessEnv(envSnapshot);
    vi.restoreAllMocks();
  });

  it('validates purge commands without the Add by RSS key', () => {
    installEnv(startupEnv());
    for (const commandName of [
      'accountContentLogPurge',
      'accountSessionPurge',
      'notificationsPlatformPurge',
    ]) {
      expectStartupSucceeds(commandName);
    }
    expect(consoleErrorText()).not.toContain(`${CREDENTIALS_KEY} (required)`);
  });

  it('validates the public RSS parser without the Add by RSS key', () => {
    installEnv(startupEnv());
    expectStartupSucceeds('mqRSSRunParser');
    expect(consoleErrorText()).not.toContain(`${CREDENTIALS_KEY} (required)`);
  });

  it('rejects mqAddByRSSRunParser when the Add by RSS key is missing', () => {
    installEnv(startupEnv());
    expect(() => validateStartupRequirements('mqAddByRSSRunParser')).toThrow(
      missingRequiredMessage
    );
    expect(consoleErrorText()).toContain(`${CREDENTIALS_KEY} (required)`);
    expect(consoleErrorText()).not.toContain(`${CREDENTIALS_KEY}_OLD`);
  });

  it('accepts mqAddByRSSRunParser when the key is set', () => {
    installEnv({
      ...startupEnv(),
      [CREDENTIALS_KEY]: '0123456789abcdef'.repeat(4),
    });
    expectStartupSucceeds('mqAddByRSSRunParser');
    expect(consoleErrorText()).not.toContain(`${CREDENTIALS_KEY} (required)`);
  });
});

describe('Catalog validation', () => {
  let envSnapshot: Record<string, string | undefined>;

  beforeEach(() => {
    envSnapshot = snapshotProcessEnv();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  });

  afterEach(() => {
    restoreProcessEnv(envSnapshot);
    vi.restoreAllMocks();
  });

  it('accepts mqRSSRunParser when the catalog keys are blank', () => {
    installEnv({
      ...startupEnv(),
      CATALOG_MUSIC_DISABLED: '',
      CATALOG_ADD_BY_RSS_DISABLED: '',
      CATALOG_PODCAST_INDEX_ID_ALLOWLIST: '',
    });
    expectStartupSucceeds('mqRSSRunParser');
  });

  it('accepts mqRSSRunParser when music is off and an allowlist is set', () => {
    installEnv({
      ...startupEnv(),
      CATALOG_MUSIC_DISABLED: 'true',
      CATALOG_PODCAST_INDEX_ID_ALLOWLIST: '920666,41504',
    });
    expectStartupSucceeds('mqRSSRunParser');
  });

  it('rejects mqRSSRunParser when CATALOG_MUSIC_DISABLED is not true or false', () => {
    installEnv({
      ...startupEnv(),
      CATALOG_MUSIC_DISABLED: 'yes',
    });
    expect(() => validateStartupRequirements('mqRSSRunParser')).toThrow(missingRequiredMessage);
    expect(consoleErrorText()).toContain('CATALOG_MUSIC_DISABLED');
  });

  it('rejects mqRSSRunParser when the allowlist has a non-numeric token', () => {
    installEnv({
      ...startupEnv(),
      CATALOG_PODCAST_INDEX_ID_ALLOWLIST: '920666,abc',
    });
    expect(() => validateStartupRequirements('mqRSSRunParser')).toThrow(missingRequiredMessage);
    expect(consoleErrorText()).toContain('CATALOG_PODCAST_INDEX_ID_ALLOWLIST');
  });

  it('accepts accountSessionPurge when catalog values are invalid', () => {
    installEnv({
      ...startupEnv(),
      CATALOG_MUSIC_DISABLED: 'yes',
    });
    expectStartupSucceeds('accountSessionPurge');
  });
});

const directoryFilterKey = '0123456789abcdef';
const directoryFilterUrl = 'http://directory-filter.example:7700';

describe('directory filter engine validation', () => {
  let envSnapshot: Record<string, string | undefined>;

  beforeEach(() => {
    envSnapshot = snapshotProcessEnv();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  });

  afterEach(() => {
    restoreProcessEnv(envSnapshot);
    vi.restoreAllMocks();
  });

  it('keeps the engine off when the engine and URL are empty, even if the API key is set', () => {
    const env = {
      ...startupEnv(),
      DIRECTORY_FILTER_API_KEY: directoryFilterKey,
    };
    installEnv(env);
    expectStartupSucceeds('accountSessionPurge');
    const results = getValidationResultsForCommand('accountSessionPurge', env, []).filter(
      (result) => result.category === 'Directory filter'
    );
    expect(results).toEqual([
      expect.objectContaining({
        isRequired: false,
        isValid: true,
        message: 'Skipped (directory filter column match)',
      }),
    ]);
    const required = getRequiredEnvKeysForCommand('accountSessionPurge', env, []);
    expect(required).not.toContain('DIRECTORY_FILTER_ENGINE');
    expect(required).not.toContain('DIRECTORY_FILTER_URL');
    expect(required).not.toContain('DIRECTORY_FILTER_API_KEY');
  });

  it('accepts off with an empty URL', () => {
    const env = {
      ...startupEnv(),
      DIRECTORY_FILTER_ENGINE: 'off',
      DIRECTORY_FILTER_API_KEY: directoryFilterKey,
    };
    installEnv(env);
    expectStartupSucceeds('accountSessionPurge');
    const results = getValidationResultsForCommand('accountSessionPurge', env, []).filter(
      (result) => result.category === 'Directory filter'
    );
    expect(results).toEqual([
      expect.objectContaining({
        name: 'DIRECTORY_FILTER_ENGINE',
        isRequired: false,
        isValid: true,
        message: 'Directory filter text search off',
      }),
    ]);
  });

  it('rejects off when a URL is set', () => {
    const env = {
      ...startupEnv(),
      DIRECTORY_FILTER_ENGINE: 'off',
      DIRECTORY_FILTER_URL: directoryFilterUrl,
    };
    installEnv(env);
    expect(() => validateStartupRequirements('accountSessionPurge')).toThrow(/FATAL:/);
    const invalid = getValidationResultsForCommand('accountSessionPurge', env, [])
      .filter((result) => result.category === 'Directory filter' && !result.isValid)
      .map((result) => result.name);
    expect(invalid).toEqual(['DIRECTORY_FILTER_URL']);
  });

  it('rejects a partial directory filter engine', () => {
    const env = {
      ...startupEnv(),
      DIRECTORY_FILTER_ENGINE: 'meilisearch',
    };
    installEnv(env);
    expect(() => validateStartupRequirements('accountSessionPurge')).toThrow(/FATAL:/);
    const invalid = getValidationResultsForCommand('accountSessionPurge', env, [])
      .filter((result) => result.category === 'Directory filter' && !result.isValid)
      .map((result) => result.name);
    expect(invalid).toEqual(['DIRECTORY_FILTER_URL', 'DIRECTORY_FILTER_API_KEY']);
  });

  it('rejects Meilisearch and a non-http URL', () => {
    const wrongEngine = {
      ...startupEnv(),
      DIRECTORY_FILTER_ENGINE: 'Meilisearch',
      DIRECTORY_FILTER_URL: directoryFilterUrl,
      DIRECTORY_FILTER_API_KEY: directoryFilterKey,
    };
    const engineNames = getValidationResultsForCommand('accountSessionPurge', wrongEngine, [])
      .filter((result) => !result.isValid)
      .map((result) => result.name);
    expect(engineNames).toContain('DIRECTORY_FILTER_ENGINE');

    const wrongUrl = {
      ...startupEnv(),
      DIRECTORY_FILTER_ENGINE: 'meilisearch',
      DIRECTORY_FILTER_URL: 'ftp://directory-filter.example:7700',
      DIRECTORY_FILTER_API_KEY: directoryFilterKey,
    };
    const urlNames = getValidationResultsForCommand('accountSessionPurge', wrongUrl, [])
      .filter((result) => !result.isValid)
      .map((result) => result.name);
    expect(urlNames).toContain('DIRECTORY_FILTER_URL');
  });

  it('accepts meilisearch when the URL and key are set', () => {
    const env = {
      ...startupEnv(),
      DIRECTORY_FILTER_ENGINE: 'meilisearch',
      DIRECTORY_FILTER_URL: directoryFilterUrl,
      DIRECTORY_FILTER_API_KEY: directoryFilterKey,
    };
    installEnv(env);
    expectStartupSucceeds('accountSessionPurge');
    const required = getRequiredEnvKeysForCommand('accountSessionPurge', env, []);
    expect(required).toEqual(
      expect.arrayContaining([
        'DIRECTORY_FILTER_ENGINE',
        'DIRECTORY_FILTER_URL',
        'DIRECTORY_FILTER_API_KEY',
      ])
    );
  });
});
