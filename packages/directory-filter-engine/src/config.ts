import type { ValidationResult } from '@podverse/helpers';

const DIRECTORY_FILTER_ENGINE = 'DIRECTORY_FILTER_ENGINE';
const DIRECTORY_FILTER_URL = 'DIRECTORY_FILTER_URL';
const DIRECTORY_FILTER_API_KEY = 'DIRECTORY_FILTER_API_KEY';
const MEILISEARCH_ENGINE = 'meilisearch';
const OFF_ENGINE = 'off';
const MIN_API_KEY_LENGTH = 16;
const DIRECTORY_FILTER_CATEGORY = 'Directory filter';
const COLUMN_MESSAGE = 'Skipped (directory filter column match)';
const OFF_MESSAGE = 'Directory filter text search off';

export type DirectoryFilterEnvSource = {
  readonly [key: string]: string | undefined;
};

export type DirectoryFilterPublicMode = 'column' | 'off' | 'engine';

export type DirectoryFilterEngineConfig =
  | { enabled: false; mode: 'column' }
  | { enabled: false; mode: 'off' }
  | { enabled: true; mode: 'engine'; engine: 'meilisearch'; url: string; apiKey: string };

function readTrimmed(env: DirectoryFilterEnvSource, name: string): string {
  const raw = env[name];
  if (typeof raw !== 'string') {
    return '';
  }
  return raw.trim();
}

function isDirectoryFilterUrl(value: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return false;
  }
  if (parsed.username !== '' || parsed.password !== '') {
    return false;
  }
  if (parsed.pathname !== '' && parsed.pathname !== '/') {
    return false;
  }
  if (parsed.search !== '' || parsed.hash !== '') {
    return false;
  }
  return parsed.hostname !== '';
}

function isDirectoryFilterApiKey(value: string): boolean {
  return value.length >= MIN_API_KEY_LENGTH && !/\s/.test(value);
}

function envResult(
  name: string,
  isSet: boolean,
  isValid: boolean,
  isRequired: boolean,
  message: string
): ValidationResult {
  return {
    name,
    isSet,
    isValid,
    isRequired,
    message,
    category: DIRECTORY_FILTER_CATEGORY,
  };
}

function engineResult(engine: string): ValidationResult {
  if (engine === '') {
    return envResult(DIRECTORY_FILTER_ENGINE, false, false, true, 'Missing or empty');
  }
  if (engine !== MEILISEARCH_ENGINE) {
    return envResult(DIRECTORY_FILTER_ENGINE, true, false, true, 'Must be meilisearch');
  }
  return envResult(DIRECTORY_FILTER_ENGINE, true, true, true, 'Set');
}

function urlResult(url: string): ValidationResult {
  if (url === '') {
    return envResult(DIRECTORY_FILTER_URL, false, false, true, 'Missing or empty');
  }
  if (!isDirectoryFilterUrl(url)) {
    return envResult(
      DIRECTORY_FILTER_URL,
      true,
      false,
      true,
      'Must be an http or https URL with a host and no user, path, query, or hash'
    );
  }
  return envResult(DIRECTORY_FILTER_URL, true, true, true, 'Set');
}

function apiKeyResult(apiKey: string): ValidationResult {
  if (apiKey === '') {
    return envResult(DIRECTORY_FILTER_API_KEY, false, false, true, 'Missing or empty');
  }
  if (!isDirectoryFilterApiKey(apiKey)) {
    return envResult(
      DIRECTORY_FILTER_API_KEY,
      true,
      false,
      true,
      'Must be at least 16 characters and contain no whitespace'
    );
  }
  return envResult(DIRECTORY_FILTER_API_KEY, true, true, true, 'Set');
}

/**
 * Empty engine and URL keep the column match, including when a key is set. `off` with an empty
 * URL turns browse text search off. `meilisearch` needs the URL and key. A partial or invalid
 * trio stays on the column match; startup validation is what refuses that process.
 */
export function readDirectoryFilterEngineConfig(
  env: DirectoryFilterEnvSource
): DirectoryFilterEngineConfig {
  const engine = readTrimmed(env, DIRECTORY_FILTER_ENGINE);
  const url = readTrimmed(env, DIRECTORY_FILTER_URL);
  const apiKey = readTrimmed(env, DIRECTORY_FILTER_API_KEY);
  if (engine === '' && url === '') {
    return { enabled: false, mode: 'column' };
  }
  if (engine === OFF_ENGINE && url === '') {
    return { enabled: false, mode: 'off' };
  }
  if (
    engine === MEILISEARCH_ENGINE &&
    isDirectoryFilterUrl(url) &&
    isDirectoryFilterApiKey(apiKey)
  ) {
    return { enabled: true, mode: 'engine', engine: 'meilisearch', url, apiKey };
  }
  return { enabled: false, mode: 'column' };
}

export function directoryFilterPublicMode(
  config: DirectoryFilterEngineConfig
): DirectoryFilterPublicMode {
  return config.mode;
}

export function directoryFilterEngineEnvFailures(
  env: DirectoryFilterEnvSource
): ValidationResult[] {
  const engine = readTrimmed(env, DIRECTORY_FILTER_ENGINE);
  const url = readTrimmed(env, DIRECTORY_FILTER_URL);
  if (engine === '' && url === '') {
    return [envResult(DIRECTORY_FILTER_ENGINE, false, true, false, COLUMN_MESSAGE)];
  }
  if (engine === OFF_ENGINE) {
    if (url !== '') {
      return [
        envResult(DIRECTORY_FILTER_ENGINE, true, true, true, 'Set'),
        envResult(
          DIRECTORY_FILTER_URL,
          true,
          false,
          true,
          'Must be empty when DIRECTORY_FILTER_ENGINE is off'
        ),
      ];
    }
    return [envResult(DIRECTORY_FILTER_ENGINE, true, true, false, OFF_MESSAGE)];
  }
  const apiKey = readTrimmed(env, DIRECTORY_FILTER_API_KEY);
  return [engineResult(engine), urlResult(url), apiKeyResult(apiKey)];
}
