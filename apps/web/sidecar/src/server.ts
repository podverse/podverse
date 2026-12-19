import http from 'node:http';

import {
  BROWSE_LIST_SCREEN_CHIPS,
  DEFAULT_STATS_TRACK_EVENT_RETENTION_DAYS,
  HOME_LIST_SCREEN_CHIPS,
  LIST_SCREEN_SORTS,
  LIST_SCREEN_VIEWS,
  parseListScreenDefaults,
  parsePlaylistsPageDefaults,
  PLAYLIST_TAG_NAME_MAX_LENGTH,
  PLAYLISTS_PAGE_PUBLIC_SORTS,
  PLAYLISTS_PAGE_RANGES,
  PLAYLISTS_PAGE_TYPES,
  QUERY_PARAMS_QUEUE_MEDIUMS,
} from '@podverse/helpers';
import type { ValidationResult } from '@podverse/helpers-config';
import {
  validateCatalogDisabledFlag,
  validateCatalogPodcastIndexIdAllowlist,
  validateDefaultTheme,
  validateLocale,
  validateOptional,
  validatePositiveNumber,
  validateProxyUserAgent,
  validateRequired,
  validateServerEnv,
  validateSignupMode,
  validateSupportedLocalesList,
  validateSupportedThemesList,
  validateWebProtocol,
} from '@podverse/helpers-config';
import type { SidecarRuntimeConfig } from '@podverse/runtime-config-sidecar';
import {
  buildSidecarRuntimeConfig,
  handleSidecarRequest,
  listenSidecar,
  runSidecarStartupValidation,
  validateCloudflareWebAnalyticsRow,
  validateOptionalCustomThemesUrl,
  validateSidecarListenPort,
} from '@podverse/runtime-config-sidecar';

/** Keep in sync with `DEFAULT_PROXY_RESPONSE_CACHE_MAX_AGE_SECONDS` in apps/web/src/config/runtime-config-store.ts */
const DEFAULT_PROXY_RESPONSE_CACHE_MAX_AGE_SECONDS = 86400;

// Keep key lists in sync with apps/web/src/config/runtime-config.ts.
const requiredKeys = [
  'NEXT_PUBLIC_ACCOUNT_SIGNUP_MODE',
  'NEXT_PUBLIC_API_HOST',
  'NEXT_PUBLIC_API_PREFIX',
  'NEXT_PUBLIC_API_PROTOCOL',
  'NEXT_PUBLIC_API_VERSION',
  'NEXT_PUBLIC_DEFAULT_THEME',
  'NEXT_PUBLIC_FEATURES_DEFAULT_LOCALE',
  'NEXT_PUBLIC_FEATURES_SUPPORTED_LOCALES',
  'NEXT_PUBLIC_LEGAL_NAME',
  'NEXT_PUBLIC_SSR_API_HOST',
  'NEXT_PUBLIC_SSR_API_PROTOCOL',
  'NEXT_PUBLIC_SUPPORTED_THEMES',
  'NEXT_PUBLIC_TASTE_PROFILE_AGREEMENT_VERSION',
  'NEXT_PUBLIC_VALUE_FOR_VALUE_AGREEMENT_VERSION',
  'NEXT_PUBLIC_TERMS_OF_SERVICE_VERSION',
  'NEXT_PUBLIC_WEB_DOMAIN',
  'NEXT_PUBLIC_WEB_PROTOCOL',
] as const;

const optionalKeys = [
  'NEXT_PUBLIC_API_PORT',
  'NEXT_PUBLIC_APP_VALUE_LIGHTNING_LNADDRESS_ADDRESS',
  'NEXT_PUBLIC_APP_VALUE_LIGHTNING_LNADDRESS_NAME',
  'NEXT_PUBLIC_APP_VALUE_LIGHTNING_NODE_ADDRESS',
  'NEXT_PUBLIC_APP_VALUE_LIGHTNING_NODE_CUSTOM_KEY',
  'NEXT_PUBLIC_APP_VALUE_LIGHTNING_NODE_CUSTOM_VALUE',
  'NEXT_PUBLIC_APP_VALUE_LIGHTNING_NODE_NAME',
  'NEXT_PUBLIC_APP_VALUE_METABOOST_NODE',
  'NEXT_PUBLIC_APP_VALUE_METABOOST_STANDARD',
  'NEXT_PUBLIC_BOOST_BUYMEACOFFEE_ENABLED',
  'NEXT_PUBLIC_BOOST_LIGHTNING_ENABLED',
  'NEXT_PUBLIC_BOOST_PATREON_ENABLED',
  'NEXT_PUBLIC_BOOST_PAYPAL_ENABLED',
  'NEXT_PUBLIC_LOCAL_BOOST_SKIP_PAYMENT',
  'NEXT_PUBLIC_BRAND_APPLE_TOUCH_ICON_URL',
  'NEXT_PUBLIC_BRAND_APP_ICON_192_URL',
  'NEXT_PUBLIC_BRAND_APP_ICON_512_URL',
  'NEXT_PUBLIC_BRAND_BACKGROUND_COLOR',
  'NEXT_PUBLIC_BRAND_DOMAIN',
  'NEXT_PUBLIC_BRAND_FAVICON_ICO_URL',
  'NEXT_PUBLIC_BRAND_FAVICON_PNG_96_URL',
  'NEXT_PUBLIC_BRAND_FAVICON_SVG_URL',
  'NEXT_PUBLIC_BRAND_LOGO_DARK',
  'NEXT_PUBLIC_BRAND_LOGO_LIGHT',
  'NEXT_PUBLIC_BRAND_LOGO_SQUARE',
  'NEXT_PUBLIC_BRAND_LOGO_SQUARE_100X100',
  'NEXT_PUBLIC_BRAND_NAME',
  'NEXT_PUBLIC_BRAND_RECTANGULAR_LOGO_DISABLE_HEIGHT_ENFORCEMENT',
  'NEXT_PUBLIC_BRAND_THEME_COLOR',
  'NEXT_PUBLIC_BROWSE_DEFAULT_CHIP',
  'NEXT_PUBLIC_BROWSE_DEFAULT_SORT',
  'NEXT_PUBLIC_BROWSE_DEFAULT_VIEW',
  'NEXT_PUBLIC_CATALOG_ADD_BY_RSS_DISABLED',
  'NEXT_PUBLIC_CATALOG_MUSIC_DISABLED',
  'NEXT_PUBLIC_CATALOG_PODCAST_INDEX_ID_ALLOWLIST',
  'NEXT_PUBLIC_HOME_DEFAULT_CHIP',
  'NEXT_PUBLIC_HOME_DEFAULT_SORT',
  'NEXT_PUBLIC_HOME_DEFAULT_VIEW',
  'NEXT_PUBLIC_PLAYLISTS_DEFAULT_RANGE',
  'NEXT_PUBLIC_PLAYLISTS_DEFAULT_SORT',
  'NEXT_PUBLIC_PLAYLISTS_DEFAULT_TYPE',
  'NEXT_PUBLIC_PLAYLISTS_DEFAULT_MEDIUM',
  'NEXT_PUBLIC_PLAYLISTS_DEFAULT_TAG',
  'NEXT_PUBLIC_CONTACT_EMAIL',
  'NEXT_PUBLIC_CUSTOM_THEMES_URL',
  'NEXT_PUBLIC_COOKIE_CONSENT_BANNER_ENABLED',
  'NEXT_PUBLIC_IMAGE_PROXY_ENABLED',
  'NEXT_PUBLIC_MOBILE_ANDROID_PACKAGE_NAME',
  'NEXT_PUBLIC_MOBILE_ANDROID_SHA256_CERT_FINGERPRINTS',
  'NEXT_PUBLIC_MOBILE_IOS_APP_IDS',
  'NEXT_PUBLIC_NEXT_IMAGE_OPTIMIZATION_ENABLED',
  'NEXT_PUBLIC_PAYPAL_CLIENT_ID',
  'NEXT_PUBLIC_POLLING_INTERVAL_MS',
  'NEXT_PUBLIC_PROXY_RESPONSE_CACHE_MAX_AGE_SECONDS',
  'NEXT_PUBLIC_PROXY_USER_AGENT',
  'NEXT_PUBLIC_SERVER_ENV',
  'NEXT_PUBLIC_SOCIAL_ACTIVITY_PUB',
  'NEXT_PUBLIC_SOCIAL_DISCORD',
  'NEXT_PUBLIC_SOCIAL_GITHUB',
  'NEXT_PUBLIC_SOCIAL_MATRIX',
  'NEXT_PUBLIC_SOCIAL_X',
  'NEXT_PUBLIC_STATS_TRACK_EVENT_RETENTION_DAYS',
  'NEXT_PUBLIC_SSR_API_PORT',
  'NEXT_PUBLIC_WEBPUSH_VAPID_PUBLIC_KEY',
] as const;

const allKeys = [...requiredKeys, ...optionalKeys];

const HEALTH_MESSAGE = 'Web runtime-config sidecar is online';

const LIST_SCREEN_ENV_FIELDS = {
  NEXT_PUBLIC_BROWSE_DEFAULT_CHIP: 'browseChip',
  NEXT_PUBLIC_BROWSE_DEFAULT_SORT: 'browseSort',
  NEXT_PUBLIC_BROWSE_DEFAULT_VIEW: 'browseView',
  NEXT_PUBLIC_HOME_DEFAULT_CHIP: 'homeChip',
  NEXT_PUBLIC_HOME_DEFAULT_SORT: 'homeSort',
  NEXT_PUBLIC_HOME_DEFAULT_VIEW: 'homeView',
} as const;

const PLAYLISTS_PAGE_ENV_FIELDS = {
  NEXT_PUBLIC_PLAYLISTS_DEFAULT_RANGE: 'range',
  NEXT_PUBLIC_PLAYLISTS_DEFAULT_SORT: 'sort',
  NEXT_PUBLIC_PLAYLISTS_DEFAULT_TYPE: 'type',
  NEXT_PUBLIC_PLAYLISTS_DEFAULT_MEDIUM: 'medium',
  NEXT_PUBLIC_PLAYLISTS_DEFAULT_TAG: 'tag',
} as const;

type PlaylistsPageEnvKey = keyof typeof PLAYLISTS_PAGE_ENV_FIELDS;

type ListScreenEnvKey = keyof typeof LIST_SCREEN_ENV_FIELDS;

function isListScreenEnvKey(key: string): key is ListScreenEnvKey {
  return Object.prototype.hasOwnProperty.call(LIST_SCREEN_ENV_FIELDS, key);
}

function isPlaylistsPageEnvKey(key: string): key is PlaylistsPageEnvKey {
  return Object.prototype.hasOwnProperty.call(PLAYLISTS_PAGE_ENV_FIELDS, key);
}

function allowedListScreenValues(key: ListScreenEnvKey): readonly string[] {
  if (key.endsWith('_SORT')) {
    return LIST_SCREEN_SORTS;
  }
  if (key.endsWith('_VIEW')) {
    return LIST_SCREEN_VIEWS;
  }
  return key.startsWith('NEXT_PUBLIC_HOME_') ? HOME_LIST_SCREEN_CHIPS : BROWSE_LIST_SCREEN_CHIPS;
}

function validateListScreenDefault(key: ListScreenEnvKey): ValidationResult {
  const value = process.env[key] ?? '';
  if (value.trim() === '') {
    return {
      name: key,
      isSet: false,
      isValid: true,
      isRequired: false,
      message: 'Skipped',
      category: 'Lists',
    };
  }
  const { issues } = parseListScreenDefaults({ [LIST_SCREEN_ENV_FIELDS[key]]: value });
  if (issues.length > 0) {
    return {
      name: key,
      isSet: true,
      isValid: false,
      isRequired: false,
      message: `Invalid value: "${value.trim()}" - must be ${allowedListScreenValues(key).join(', ')}`,
      category: 'Lists',
    };
  }
  return {
    name: key,
    isSet: true,
    isValid: true,
    isRequired: false,
    message: `Set to ${value.trim()}`,
    category: 'Lists',
  };
}

type PlaylistsPageEnvField = (typeof PLAYLISTS_PAGE_ENV_FIELDS)[PlaylistsPageEnvKey];

function playlistsPageAllowedTokens(
  field: Exclude<PlaylistsPageEnvField, 'tag'>
): readonly string[] {
  switch (field) {
    case 'sort':
      return PLAYLISTS_PAGE_PUBLIC_SORTS;
    case 'range':
      return PLAYLISTS_PAGE_RANGES;
    case 'type':
      return PLAYLISTS_PAGE_TYPES;
    case 'medium':
      return QUERY_PARAMS_QUEUE_MEDIUMS;
  }
}

function validatePlaylistsPageDefault(key: PlaylistsPageEnvKey): ValidationResult {
  const value = process.env[key] ?? '';
  if (value.trim() === '') {
    return {
      name: key,
      isSet: false,
      isValid: true,
      isRequired: false,
      message: 'Skipped',
      category: 'Lists',
    };
  }
  const field = PLAYLISTS_PAGE_ENV_FIELDS[key];
  const { issues } = parsePlaylistsPageDefaults({ [field]: value });
  if (issues.length > 0) {
    const requirement =
      field === 'tag'
        ? `must be at most ${PLAYLIST_TAG_NAME_MAX_LENGTH} characters`
        : `must be ${playlistsPageAllowedTokens(field).join(', ')}`;
    return {
      name: key,
      isSet: true,
      isValid: false,
      isRequired: false,
      message: `Invalid value: "${value.trim()}" - ${requirement}`,
      category: 'Lists',
    };
  }
  return {
    name: key,
    isSet: true,
    isValid: true,
    isRequired: false,
    message: `Set to ${value.trim()}`,
    category: 'Lists',
  };
}

function validateOne(key: string, isRequired: boolean): ValidationResult {
  const category = getCategory(key);
  if (
    key === 'NEXT_PUBLIC_SSR_API_PROTOCOL' ||
    key === 'NEXT_PUBLIC_API_PROTOCOL' ||
    key === 'NEXT_PUBLIC_WEB_PROTOCOL'
  ) {
    return validateWebProtocol(key, category, true);
  }
  if (key === 'NEXT_PUBLIC_ACCOUNT_SIGNUP_MODE') {
    return validateSignupMode(key, category);
  }
  if (key === 'NEXT_PUBLIC_SERVER_ENV') {
    return validateServerEnv(key, category);
  }
  if (key === 'NEXT_PUBLIC_PROXY_USER_AGENT') {
    const value = process.env[key] ?? '';
    if (value.trim() === '') {
      return {
        name: key,
        isSet: false,
        isValid: true,
        isRequired: false,
        message: 'Blank',
        category: 'Proxy',
      };
    }
    return validateProxyUserAgent(key, category);
  }
  if (
    key === 'NEXT_PUBLIC_IMAGE_PROXY_ENABLED' ||
    key === 'NEXT_PUBLIC_NEXT_IMAGE_OPTIMIZATION_ENABLED' ||
    key === 'NEXT_PUBLIC_BRAND_RECTANGULAR_LOGO_DISABLE_HEIGHT_ENFORCEMENT'
  ) {
    const value = process.env[key] ?? '';
    if (value.trim() === '') {
      return {
        name: key,
        isSet: false,
        isValid: true,
        isRequired: false,
        message: 'Use Default (disabled)',
        category: 'Proxy',
      };
    }
    if (value !== 'true' && value !== 'false') {
      return {
        name: key,
        isSet: true,
        isValid: false,
        isRequired: false,
        message: `Invalid value: "${value}" - must be "true" or "false"`,
        category: 'Proxy',
      };
    }
    return {
      name: key,
      isSet: true,
      isValid: true,
      isRequired: false,
      message: `Set to ${value}`,
      category: 'Proxy',
    };
  }
  if (key === 'NEXT_PUBLIC_PROXY_RESPONSE_CACHE_MAX_AGE_SECONDS') {
    const value = process.env[key] ?? '';
    if (value.trim() === '') {
      return {
        name: key,
        isSet: false,
        isValid: true,
        isRequired: false,
        message: `Use Default (${DEFAULT_PROXY_RESPONSE_CACHE_MAX_AGE_SECONDS} seconds)`,
        category: 'Proxy',
      };
    }
    return validatePositiveNumber(key, 'Proxy', false, 1);
  }
  if (key === 'NEXT_PUBLIC_FEATURES_SUPPORTED_LOCALES') {
    return validateSupportedLocalesList(key, category);
  }
  if (key === 'NEXT_PUBLIC_FEATURES_DEFAULT_LOCALE') {
    return validateLocale(key, category, true);
  }
  if (key === 'NEXT_PUBLIC_SUPPORTED_THEMES') {
    return validateSupportedThemesList(key, category);
  }
  if (key === 'NEXT_PUBLIC_CUSTOM_THEMES_URL') {
    return validateOptionalCustomThemesUrl(key, category);
  }
  if (key === 'NEXT_PUBLIC_DEFAULT_THEME') {
    return validateDefaultTheme(key, category);
  }
  if (key === 'NEXT_PUBLIC_SSR_API_PORT' || key === 'NEXT_PUBLIC_API_PORT') {
    return validatePositiveNumber(key, category, false);
  }
  if (key === 'NEXT_PUBLIC_POLLING_INTERVAL_MS') {
    return validatePositiveNumber(key, category, false);
  }
  if (key === 'NEXT_PUBLIC_COOKIE_CONSENT_BANNER_ENABLED') {
    const value = process.env[key] ?? '';
    if (value.trim() === '') {
      return {
        name: key,
        isSet: false,
        isValid: true,
        isRequired: false,
        message: 'Use Default (disabled)',
        category: 'Legal',
      };
    }
    if (value !== 'true' && value !== 'false') {
      return {
        name: key,
        isSet: true,
        isValid: false,
        isRequired: false,
        message: `Invalid value: "${value}" - must be "true" or "false"`,
        category: 'Legal',
      };
    }
    return {
      name: key,
      isSet: true,
      isValid: true,
      isRequired: false,
      message: `Set to ${value}`,
      category: 'Legal',
    };
  }
  if (key === 'NEXT_PUBLIC_STATS_TRACK_EVENT_RETENTION_DAYS') {
    const value = process.env[key] ?? '';
    if (value.trim() === '') {
      return {
        name: key,
        isSet: false,
        isValid: true,
        isRequired: false,
        message: `Use Default (${DEFAULT_STATS_TRACK_EVENT_RETENTION_DAYS} days)`,
        category: 'Stats',
      };
    }
    return validatePositiveNumber(key, 'Stats', false, 1);
  }
  if (isListScreenEnvKey(key)) {
    return validateListScreenDefault(key);
  }
  if (isPlaylistsPageEnvKey(key)) {
    return validatePlaylistsPageDefault(key);
  }
  if (
    key === 'NEXT_PUBLIC_CATALOG_MUSIC_DISABLED' ||
    key === 'NEXT_PUBLIC_CATALOG_ADD_BY_RSS_DISABLED'
  ) {
    return validateCatalogDisabledFlag(process.env, key);
  }
  if (key === 'NEXT_PUBLIC_CATALOG_PODCAST_INDEX_ID_ALLOWLIST') {
    return validateCatalogPodcastIndexIdAllowlist(process.env, key);
  }
  if (isRequired) {
    return validateRequired(key, category);
  }
  return validateOptional(key, category, 'Skipped');
}

function getCategory(key: string): string {
  const map: Record<string, string> = {
    PORT: 'Server',
    NEXT_PUBLIC_ACCOUNT_SIGNUP_MODE: 'Account',
    NEXT_PUBLIC_API_HOST: 'API',
    NEXT_PUBLIC_API_PREFIX: 'API',
    NEXT_PUBLIC_API_PROTOCOL: 'API',
    NEXT_PUBLIC_API_VERSION: 'API',
    NEXT_PUBLIC_API_PORT: 'API',
    NEXT_PUBLIC_DEFAULT_THEME: 'Themes',
    NEXT_PUBLIC_FEATURES_DEFAULT_LOCALE: 'Features',
    NEXT_PUBLIC_FEATURES_SUPPORTED_LOCALES: 'Features',
    NEXT_PUBLIC_BROWSE_DEFAULT_CHIP: 'Lists',
    NEXT_PUBLIC_BROWSE_DEFAULT_SORT: 'Lists',
    NEXT_PUBLIC_BROWSE_DEFAULT_VIEW: 'Lists',
    NEXT_PUBLIC_CATALOG_ADD_BY_RSS_DISABLED: 'Catalog',
    NEXT_PUBLIC_HOME_DEFAULT_CHIP: 'Lists',
    NEXT_PUBLIC_HOME_DEFAULT_SORT: 'Lists',
    NEXT_PUBLIC_HOME_DEFAULT_VIEW: 'Lists',
    NEXT_PUBLIC_PLAYLISTS_DEFAULT_RANGE: 'Lists',
    NEXT_PUBLIC_PLAYLISTS_DEFAULT_SORT: 'Lists',
    NEXT_PUBLIC_PLAYLISTS_DEFAULT_TYPE: 'Lists',
    NEXT_PUBLIC_PLAYLISTS_DEFAULT_MEDIUM: 'Lists',
    NEXT_PUBLIC_PLAYLISTS_DEFAULT_TAG: 'Lists',
    NEXT_PUBLIC_CATALOG_MUSIC_DISABLED: 'Catalog',
    NEXT_PUBLIC_CATALOG_PODCAST_INDEX_ID_ALLOWLIST: 'Catalog',
    NEXT_PUBLIC_COOKIE_CONSENT_BANNER_ENABLED: 'Legal',
    NEXT_PUBLIC_LEGAL_NAME: 'Legal',
    NEXT_PUBLIC_IMAGE_PROXY_ENABLED: 'Proxy',
    NEXT_PUBLIC_MOBILE_ANDROID_PACKAGE_NAME: 'Mobile',
    NEXT_PUBLIC_MOBILE_ANDROID_SHA256_CERT_FINGERPRINTS: 'Mobile',
    NEXT_PUBLIC_MOBILE_IOS_APP_IDS: 'Mobile',
    NEXT_PUBLIC_NEXT_IMAGE_OPTIMIZATION_ENABLED: 'Proxy',
    NEXT_PUBLIC_PROXY_RESPONSE_CACHE_MAX_AGE_SECONDS: 'Proxy',
    NEXT_PUBLIC_PROXY_USER_AGENT: 'Proxy',
    NEXT_PUBLIC_BRAND_APPLE_TOUCH_ICON_URL: 'Brand',
    NEXT_PUBLIC_BRAND_APP_ICON_192_URL: 'Brand',
    NEXT_PUBLIC_BRAND_APP_ICON_512_URL: 'Brand',
    NEXT_PUBLIC_BRAND_BACKGROUND_COLOR: 'Brand',
    NEXT_PUBLIC_BRAND_DOMAIN: 'Brand',
    NEXT_PUBLIC_BRAND_FAVICON_ICO_URL: 'Brand',
    NEXT_PUBLIC_BRAND_FAVICON_PNG_96_URL: 'Brand',
    NEXT_PUBLIC_BRAND_FAVICON_SVG_URL: 'Brand',
    NEXT_PUBLIC_BRAND_THEME_COLOR: 'Brand',
    NEXT_PUBLIC_SERVER_ENV: 'General',
    NEXT_PUBLIC_SSR_API_HOST: 'API (SSR)',
    NEXT_PUBLIC_SSR_API_PROTOCOL: 'API (SSR)',
    NEXT_PUBLIC_SSR_API_PORT: 'API (SSR)',
    NEXT_PUBLIC_SUPPORTED_THEMES: 'Themes',
    NEXT_PUBLIC_WEB_DOMAIN: 'Web',
    NEXT_PUBLIC_WEB_PROTOCOL: 'Web',
    NEXT_PUBLIC_APP_VALUE_LIGHTNING_LNADDRESS_ADDRESS: 'Lightning',
    NEXT_PUBLIC_APP_VALUE_LIGHTNING_LNADDRESS_NAME: 'Lightning',
    NEXT_PUBLIC_APP_VALUE_LIGHTNING_NODE_ADDRESS: 'Lightning',
    NEXT_PUBLIC_APP_VALUE_LIGHTNING_NODE_CUSTOM_KEY: 'Lightning',
    NEXT_PUBLIC_APP_VALUE_LIGHTNING_NODE_CUSTOM_VALUE: 'Lightning',
    NEXT_PUBLIC_APP_VALUE_LIGHTNING_NODE_NAME: 'Lightning',
    NEXT_PUBLIC_APP_VALUE_METABOOST_STANDARD: 'Lightning',
    NEXT_PUBLIC_APP_VALUE_METABOOST_NODE: 'Lightning',
    NEXT_PUBLIC_BOOST_BUYMEACOFFEE_ENABLED: 'Lightning',
    NEXT_PUBLIC_BOOST_LIGHTNING_ENABLED: 'Lightning',
    NEXT_PUBLIC_BOOST_PATREON_ENABLED: 'Lightning',
    NEXT_PUBLIC_BOOST_PAYPAL_ENABLED: 'Lightning',
    NEXT_PUBLIC_LOCAL_BOOST_SKIP_PAYMENT: 'Lightning',
    NEXT_PUBLIC_BRAND_NAME: 'Brand',
    NEXT_PUBLIC_BRAND_LOGO_DARK: 'Brand',
    NEXT_PUBLIC_BRAND_LOGO_LIGHT: 'Brand',
    NEXT_PUBLIC_BRAND_LOGO_SQUARE: 'Brand',
    NEXT_PUBLIC_BRAND_LOGO_SQUARE_100X100: 'Brand',
    NEXT_PUBLIC_CONTACT_EMAIL: 'Brand',
    NEXT_PUBLIC_CUSTOM_THEMES_URL: 'Themes',
    NEXT_PUBLIC_PAYPAL_CLIENT_ID: 'Billing',
    NEXT_PUBLIC_POLLING_INTERVAL_MS: 'API',
    NEXT_PUBLIC_SOCIAL_ACTIVITY_PUB: 'Social',
    NEXT_PUBLIC_SOCIAL_DISCORD: 'Social',
    NEXT_PUBLIC_SOCIAL_GITHUB: 'Social',
    NEXT_PUBLIC_SOCIAL_MATRIX: 'Social',
    NEXT_PUBLIC_SOCIAL_X: 'Social',
    NEXT_PUBLIC_STATS_TRACK_EVENT_RETENTION_DAYS: 'Stats',
    NEXT_PUBLIC_TASTE_PROFILE_AGREEMENT_VERSION: 'Legal',
    NEXT_PUBLIC_VALUE_FOR_VALUE_AGREEMENT_VERSION: 'Legal',
    NEXT_PUBLIC_TERMS_OF_SERVICE_VERSION: 'Legal',
    NEXT_PUBLIC_WEBPUSH_VAPID_PUBLIC_KEY: 'Notifications',
  };
  return map[key] ?? 'Config';
}

function buildValidationResults(): ValidationResult[] {
  const results: ValidationResult[] = [];
  results.push(validateSidecarListenPort());
  results.push(validateCloudflareWebAnalyticsRow());
  for (const key of requiredKeys) {
    results.push(validateOne(key, true));
  }
  for (const key of optionalKeys) {
    results.push(validateOne(key, false));
  }
  const lnaddressName = normalizeEnvValue(
    process.env.NEXT_PUBLIC_APP_VALUE_LIGHTNING_LNADDRESS_NAME
  );
  const lnaddressAddress = normalizeEnvValue(
    process.env.NEXT_PUBLIC_APP_VALUE_LIGHTNING_LNADDRESS_ADDRESS
  );
  const nodeName = normalizeEnvValue(process.env.NEXT_PUBLIC_APP_VALUE_LIGHTNING_NODE_NAME);
  const nodeAddress = normalizeEnvValue(process.env.NEXT_PUBLIC_APP_VALUE_LIGHTNING_NODE_ADDRESS);
  const hasLnaddress = Boolean(lnaddressName) || Boolean(lnaddressAddress);
  const hasNode = Boolean(nodeName) || Boolean(nodeAddress);
  if (hasLnaddress && hasNode) {
    results.push({
      name: 'NEXT_PUBLIC_APP_VALUE_LIGHTNING',
      isSet: true,
      isValid: false,
      isRequired: false,
      message: 'Set only one: LNAddress or Node app value vars (not both).',
      category: 'Lightning',
    });
  }
  const imageProxyRaw = process.env.NEXT_PUBLIC_IMAGE_PROXY_ENABLED ?? '';
  const imageProxyEnabled = imageProxyRaw.trim() === 'true';
  if (imageProxyEnabled) {
    const ua = process.env.NEXT_PUBLIC_PROXY_USER_AGENT ?? '';
    if (ua.trim() === '') {
      results.push({
        name: 'NEXT_PUBLIC_PROXY_USER_AGENT',
        isSet: false,
        isValid: false,
        isRequired: true,
        message: 'Required when NEXT_PUBLIC_IMAGE_PROXY_ENABLED is true',
        category: 'Proxy',
      });
    }
  }
  return results;
}

const normalizeEnvValue = (value: string | undefined): string | undefined =>
  value === '' ? undefined : value;

function findMissingRequiredKeys(runtimeConfig: SidecarRuntimeConfig): string[] {
  const missing: string[] = requiredKeys.filter((key) => runtimeConfig.env[key] === undefined);
  const imageProxyEnabled = runtimeConfig.env.NEXT_PUBLIC_IMAGE_PROXY_ENABLED === 'true';
  const ua = runtimeConfig.env.NEXT_PUBLIC_PROXY_USER_AGENT;
  if (imageProxyEnabled && (ua === undefined || ua.trim() === '')) {
    missing.push('NEXT_PUBLIC_PROXY_USER_AGENT');
  }
  return missing;
}

runSidecarStartupValidation(buildValidationResults());

const server = http.createServer((req, res) => {
  handleSidecarRequest(req, res, {
    healthMessage: HEALTH_MESSAGE,
    loadConfig: () => buildSidecarRuntimeConfig(allKeys),
    missingRequiredKeys: findMissingRequiredKeys,
  });
});

listenSidecar(server);
