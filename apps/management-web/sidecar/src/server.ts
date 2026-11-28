import http from 'node:http';

import type { ValidationResult } from '@podverse/helpers-config';
import {
  validateDefaultTheme,
  validateLocale,
  validateOptional,
  validatePositiveNumber,
  validateRequired,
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

// Keep key lists in sync with apps/management-web/src/config/runtime-config.ts.
const requiredKeys = [
  'NEXT_PUBLIC_API_HOST',
  'NEXT_PUBLIC_API_PREFIX',
  'NEXT_PUBLIC_API_PROTOCOL',
  'NEXT_PUBLIC_API_VERSION',
  'NEXT_PUBLIC_DEFAULT_THEME',
  'NEXT_PUBLIC_SUPPORTED_THEMES',
  'NEXT_PUBLIC_FEATURES_DEFAULT_LOCALE',
  'NEXT_PUBLIC_FEATURES_SUPPORTED_LOCALES',
  'NEXT_PUBLIC_SSR_API_HOST',
  'NEXT_PUBLIC_SSR_API_PORT',
  'NEXT_PUBLIC_SSR_API_PROTOCOL',
] as const;

const optionalKeys = [
  'NEXT_PUBLIC_API_PORT',
  'NEXT_PUBLIC_CUSTOM_THEMES_URL',
  'NEXT_PUBLIC_BRAND_APPLE_TOUCH_ICON_URL',
  'NEXT_PUBLIC_BRAND_APP_ICON_192_URL',
  'NEXT_PUBLIC_BRAND_APP_ICON_512_URL',
  'NEXT_PUBLIC_BRAND_BACKGROUND_COLOR',
  'NEXT_PUBLIC_BRAND_FAVICON_ICO_URL',
  'NEXT_PUBLIC_BRAND_FAVICON_PNG_96_URL',
  'NEXT_PUBLIC_BRAND_FAVICON_SVG_URL',
  'NEXT_PUBLIC_BRAND_NAME',
  'NEXT_PUBLIC_BRAND_THEME_COLOR',
] as const;

const allKeys = [...requiredKeys, ...optionalKeys];

const HEALTH_MESSAGE = 'Management-web runtime-config sidecar is online';

function validateOne(key: string, isRequired: boolean): ValidationResult {
  const category = getCategory(key);
  if (key === 'NEXT_PUBLIC_API_PROTOCOL' || key === 'NEXT_PUBLIC_SSR_API_PROTOCOL') {
    return validateWebProtocol(key, category, true);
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
  if (key === 'NEXT_PUBLIC_API_PORT') {
    return validatePositiveNumber(key, category, false);
  }
  if (key === 'NEXT_PUBLIC_SSR_API_PORT') {
    return validatePositiveNumber(key, category, isRequired);
  }
  if (key === 'NEXT_PUBLIC_SSR_API_HOST') {
    return validateRequired(key, category);
  }
  if (isRequired) {
    return validateRequired(key, category);
  }
  return validateOptional(key, category, 'Skipped');
}

function getCategory(key: string): string {
  const map: Record<string, string> = {
    PORT: 'Server',
    NEXT_PUBLIC_API_HOST: 'API',
    NEXT_PUBLIC_API_PREFIX: 'API',
    NEXT_PUBLIC_API_PROTOCOL: 'API',
    NEXT_PUBLIC_API_VERSION: 'API',
    NEXT_PUBLIC_API_PORT: 'API',
    NEXT_PUBLIC_BRAND_APPLE_TOUCH_ICON_URL: 'Brand',
    NEXT_PUBLIC_BRAND_APP_ICON_192_URL: 'Brand',
    NEXT_PUBLIC_BRAND_APP_ICON_512_URL: 'Brand',
    NEXT_PUBLIC_BRAND_BACKGROUND_COLOR: 'Brand',
    NEXT_PUBLIC_BRAND_FAVICON_ICO_URL: 'Brand',
    NEXT_PUBLIC_BRAND_FAVICON_PNG_96_URL: 'Brand',
    NEXT_PUBLIC_BRAND_FAVICON_SVG_URL: 'Brand',
    NEXT_PUBLIC_BRAND_NAME: 'Brand',
    NEXT_PUBLIC_BRAND_THEME_COLOR: 'Brand',
    NEXT_PUBLIC_CUSTOM_THEMES_URL: 'Themes',
    NEXT_PUBLIC_SSR_API_HOST: 'API',
    NEXT_PUBLIC_SSR_API_PORT: 'API',
    NEXT_PUBLIC_SSR_API_PROTOCOL: 'API',
    NEXT_PUBLIC_FEATURES_DEFAULT_LOCALE: 'Features',
    NEXT_PUBLIC_FEATURES_SUPPORTED_LOCALES: 'Features',
    NEXT_PUBLIC_DEFAULT_THEME: 'Themes',
    NEXT_PUBLIC_SUPPORTED_THEMES: 'Themes',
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
  return results;
}

function findMissingRequiredKeys(runtimeConfig: SidecarRuntimeConfig): string[] {
  return requiredKeys.filter((key) => runtimeConfig.env[key] === undefined);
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
