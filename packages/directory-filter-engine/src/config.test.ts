import { describe, expect, it } from 'vitest';

import {
  directoryFilterEngineEnvFailures,
  directoryFilterPublicMode,
  readDirectoryFilterEngineConfig,
} from './config.js';

const validKey = '0123456789abcdef';
const validUrl = 'http://directory-filter.example:7700';

const validEnv = {
  DIRECTORY_FILTER_ENGINE: 'meilisearch',
  DIRECTORY_FILTER_URL: validUrl,
  DIRECTORY_FILTER_API_KEY: validKey,
};

describe('readDirectoryFilterEngineConfig', () => {
  it('keeps the column match when the engine and URL are empty', () => {
    expect(readDirectoryFilterEngineConfig({})).toEqual({ enabled: false, mode: 'column' });
    expect(directoryFilterPublicMode(readDirectoryFilterEngineConfig({}))).toBe('column');
    expect(directoryFilterEngineEnvFailures({})).toEqual([
      {
        name: 'DIRECTORY_FILTER_ENGINE',
        isSet: false,
        isValid: true,
        isRequired: false,
        message: 'Skipped (directory filter column match)',
        category: 'Directory filter',
      },
    ]);
  });

  it('keeps the column match when only the API key is set, including whitespace-only engine and URL', () => {
    const env = {
      DIRECTORY_FILTER_ENGINE: '  ',
      DIRECTORY_FILTER_URL: '\n',
      DIRECTORY_FILTER_API_KEY: validKey,
    };
    expect(readDirectoryFilterEngineConfig(env)).toEqual({ enabled: false, mode: 'column' });
    const results = directoryFilterEngineEnvFailures(env);
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      isRequired: false,
      isValid: true,
      message: 'Skipped (directory filter column match)',
    });
    expect(directoryFilterEngineEnvFailures(env).every((result) => !result.isRequired)).toBe(true);
  });

  it('turns browse text search off when the engine is off and the URL is empty', () => {
    const env = {
      DIRECTORY_FILTER_ENGINE: 'off',
      DIRECTORY_FILTER_API_KEY: validKey,
    };
    expect(readDirectoryFilterEngineConfig(env)).toEqual({ enabled: false, mode: 'off' });
    expect(directoryFilterPublicMode(readDirectoryFilterEngineConfig(env))).toBe('off');
    expect(directoryFilterEngineEnvFailures(env)).toEqual([
      {
        name: 'DIRECTORY_FILTER_ENGINE',
        isSet: true,
        isValid: true,
        isRequired: false,
        message: 'Directory filter text search off',
        category: 'Directory filter',
      },
    ]);
  });

  it('fails when off is set with a URL', () => {
    const env = {
      DIRECTORY_FILTER_ENGINE: 'off',
      DIRECTORY_FILTER_URL: validUrl,
    };
    expect(readDirectoryFilterEngineConfig(env)).toEqual({ enabled: false, mode: 'column' });
    const invalid = directoryFilterEngineEnvFailures(env).filter((result) => !result.isValid);
    expect(invalid.map((result) => result.name)).toEqual(['DIRECTORY_FILTER_URL']);
    expect(invalid.every((result) => result.isRequired)).toBe(true);
  });

  it('fails when the engine or URL is set without the full trio', () => {
    const engineOnlyConfig = readDirectoryFilterEngineConfig({
      DIRECTORY_FILTER_ENGINE: 'meilisearch',
    });
    expect(engineOnlyConfig).toEqual({ enabled: false, mode: 'column' });
    const engineOnly = directoryFilterEngineEnvFailures({ DIRECTORY_FILTER_ENGINE: 'meilisearch' });
    expect(engineOnly.filter((result) => !result.isValid).map((result) => result.name)).toEqual([
      'DIRECTORY_FILTER_URL',
      'DIRECTORY_FILTER_API_KEY',
    ]);
    expect(engineOnly.every((result) => result.isRequired)).toBe(true);

    const urlOnly = directoryFilterEngineEnvFailures({
      DIRECTORY_FILTER_URL: validUrl,
    });
    expect(urlOnly.filter((result) => !result.isValid).map((result) => result.name)).toEqual([
      'DIRECTORY_FILTER_ENGINE',
      'DIRECTORY_FILTER_API_KEY',
    ]);
  });

  it('accepts meilisearch with an http URL and a key of at least 16 characters', () => {
    expect(readDirectoryFilterEngineConfig(validEnv)).toEqual({
      enabled: true,
      mode: 'engine',
      engine: 'meilisearch',
      url: validUrl,
      apiKey: validKey,
    });
    expect(directoryFilterPublicMode(readDirectoryFilterEngineConfig(validEnv))).toBe('engine');
    const results = directoryFilterEngineEnvFailures(validEnv);
    expect(results.map((result) => result.name)).toEqual([
      'DIRECTORY_FILTER_ENGINE',
      'DIRECTORY_FILTER_URL',
      'DIRECTORY_FILTER_API_KEY',
    ]);
    expect(results.every((result) => result.isValid && result.isRequired)).toBe(true);
  });

  it('accepts https and a trailing slash', () => {
    const env = {
      ...validEnv,
      DIRECTORY_FILTER_URL: 'https://directory-filter.example:7700/',
    };
    expect(readDirectoryFilterEngineConfig(env)).toMatchObject({
      enabled: true,
      mode: 'engine',
      url: 'https://directory-filter.example:7700/',
    });
  });

  it.each([
    ['Meilisearch', validUrl, validKey, 'DIRECTORY_FILTER_ENGINE'],
    ['meilisearch', 'ftp://directory-filter.example:7700', validKey, 'DIRECTORY_FILTER_URL'],
    ['meilisearch', 'http://user@directory-filter.example:7700', validKey, 'DIRECTORY_FILTER_URL'],
    [
      'meilisearch',
      'http://directory-filter.example:7700/indexes',
      validKey,
      'DIRECTORY_FILTER_URL',
    ],
    ['meilisearch', 'http://directory-filter.example:7700/?q=1', validKey, 'DIRECTORY_FILTER_URL'],
    ['meilisearch', 'http://directory-filter.example:7700/#top', validKey, 'DIRECTORY_FILTER_URL'],
    ['meilisearch', validUrl, '0123456789abcde', 'DIRECTORY_FILTER_API_KEY'],
    ['meilisearch', validUrl, '0123 456789abcdef', 'DIRECTORY_FILTER_API_KEY'],
  ])('rejects engine %j url %j', (engine, url, apiKey, invalidName) => {
    const env = {
      DIRECTORY_FILTER_ENGINE: engine,
      DIRECTORY_FILTER_URL: url,
      DIRECTORY_FILTER_API_KEY: apiKey,
    };
    expect(readDirectoryFilterEngineConfig(env)).toEqual({ enabled: false, mode: 'column' });
    const invalid = directoryFilterEngineEnvFailures(env).filter((result) => !result.isValid);
    expect(invalid.map((result) => result.name)).toContain(invalidName);
    expect(invalid.every((result) => result.isRequired)).toBe(true);
  });
});
