import { existsSync } from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fossAndroidVersionCode } from './androidFlavor';
import packageJson from './package.json';

const CONFIG_ENV_KEYS = [
  'EXPO_PUBLIC_MOBILE_BILLING',
  'EXPO_PUBLIC_MOBILE_DEEP_LINK_SCHEMES',
  'EXPO_PUBLIC_MOBILE_PUSH_PROVIDER',
  'EXPO_PUBLIC_MOBILE_WEB_BASE_URL',
  'GOOGLE_SERVICES_INFO_PLIST',
  'GOOGLE_SERVICES_JSON',
  'MOBILE_ANDROID_FLAVOR',
  'EAS_BUILD_PROFILE',
] as const;

type ConfigEnvKey = (typeof CONFIG_ENV_KEYS)[number];

const fossEnvMessage =
  'MOBILE_ANDROID_FLAVOR=foss needs EXPO_PUBLIC_MOBILE_PUSH_PROVIDER="unifiedpush" and EXPO_PUBLIC_MOBILE_BILLING="unavailable".';

const existingGoogleServicesFile = path.join(__dirname, 'package.json');

const pluginIds = (plugins: readonly unknown[]): string[] => {
  const ids: string[] = [];
  for (const plugin of plugins) {
    if (typeof plugin === 'string') {
      ids.push(plugin);
      continue;
    }
    if (!Array.isArray(plugin)) {
      continue;
    }
    const [first] = plugin;
    if (typeof first === 'string') {
      ids.push(first);
    }
  }
  return ids;
};

const loadConfig = async (overrides: Partial<Record<ConfigEnvKey, string>> = {}) => {
  vi.resetModules();
  for (const key of CONFIG_ENV_KEYS) {
    vi.stubEnv(key, overrides[key] ?? '');
  }
  const loaded = await import('./app.config');
  return loaded.default;
};

type AppConfig = Awaited<ReturnType<typeof loadConfig>>;

const expectFreeSoftwareIdentity = (config: AppConfig): void => {
  expect(config.android?.package).toBe('com.podverse.fdroid');
  expect(config.android?.versionCode).toBe(fossAndroidVersionCode(packageJson.version));
  expect(config.ios?.bundleIdentifier).toBe('com.podverse.app.next');
  const ids = pluginIds(config.plugins ?? []);
  expect(ids).not.toContain('expo-iap');
  expect(ids.some((id) => id.startsWith('@react-native-firebase/'))).toBe(false);
};

describe('app.config', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('keeps the next-gen identity when the flavor is unset', async () => {
    const config = await loadConfig();
    expect(config.android?.package).toBe('com.podverse.app.next');
    expect(config.android).not.toHaveProperty('versionCode');
    expect(config.ios?.bundleIdentifier).toBe('com.podverse.app.next');
  });

  it('builds the free-software Android id and leaves iOS unchanged', async () => {
    const config = await loadConfig({
      EXPO_PUBLIC_MOBILE_BILLING: 'unavailable',
      EXPO_PUBLIC_MOBILE_PUSH_PROVIDER: 'unifiedpush',
      MOBILE_ANDROID_FLAVOR: 'foss',
    });
    expectFreeSoftwareIdentity(config);
  });

  it('omits the Android Google services file on the free-software flavor', async () => {
    expect(existsSync(existingGoogleServicesFile)).toBe(true);
    const config = await loadConfig({
      EXPO_PUBLIC_MOBILE_BILLING: 'unavailable',
      EXPO_PUBLIC_MOBILE_PUSH_PROVIDER: 'unifiedpush',
      GOOGLE_SERVICES_JSON: existingGoogleServicesFile,
      MOBILE_ANDROID_FLAVOR: 'foss',
    });
    expectFreeSoftwareIdentity(config);
    expect(config.android).not.toHaveProperty('googleServicesFile');
  });

  it('excludes SecureStore from Android cloud backup and device transfer', async () => {
    const config = await loadConfig();
    const plugin = (config.plugins ?? []).find(
      (entry) => Array.isArray(entry) && entry[0] === 'expo-secure-store'
    );
    expect(plugin).toEqual(['expo-secure-store', { configureAndroidBackup: true }]);
  });

  it('adds the bs-local.com ATS exception only to internal EAS builds', async () => {
    const internalConfig = await loadConfig({ EAS_BUILD_PROFILE: 'internal' });
    expect(internalConfig.ios?.infoPlist?.NSAppTransportSecurity).toEqual({
      NSAllowsLocalNetworking: true,
      NSExceptionDomains: {
        'bs-local.com': {
          NSIncludesSubdomains: true,
          NSExceptionAllowsInsecureHTTPLoads: true,
        },
      },
    });

    const productionConfig = await loadConfig({ EAS_BUILD_PROFILE: 'production' });
    expect(productionConfig.ios?.infoPlist?.NSAppTransportSecurity).toEqual({
      NSAllowsLocalNetworking: true,
    });
  });

  it('rejects a free-software flavor whose push provider is fcm', async () => {
    await expect(
      loadConfig({
        MOBILE_ANDROID_FLAVOR: 'foss',
        EXPO_PUBLIC_MOBILE_PUSH_PROVIDER: 'fcm',
      })
    ).rejects.toThrow(fossEnvMessage);
  });
});
