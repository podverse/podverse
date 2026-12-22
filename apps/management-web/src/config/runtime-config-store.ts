import { buildIntegrationsWebConfigFromEnv } from '@podverse/integrations-web/config';

import {
  type ManagementWebRuntimeConfig,
  type ManagementWebRuntimeConfigEnvKey,
  managementWebRuntimeConfigEnvKeys,
} from './runtime-config';

declare global {
  var __PODVERSE_MANAGEMENT_RUNTIME_CONFIG__: ManagementWebRuntimeConfig | undefined;
}

export const setRuntimeConfig = (runtimeConfig: ManagementWebRuntimeConfig): void => {
  globalThis.__PODVERSE_MANAGEMENT_RUNTIME_CONFIG__ = runtimeConfig;
};

export const hasRuntimeConfig = (): boolean =>
  globalThis.__PODVERSE_MANAGEMENT_RUNTIME_CONFIG__ !== undefined;

/**
 * Build runtime config from process.env (e.g. build / prerender when
 * instrumentation and root layout have not set the store yet, or
 * E2E with full NEXT_PUBLIC_* in env).
 */
function buildRuntimeConfigFromProcessEnv(): ManagementWebRuntimeConfig {
  const allKeys: ManagementWebRuntimeConfigEnvKey[] = [
    ...managementWebRuntimeConfigEnvKeys.required,
    ...managementWebRuntimeConfigEnvKeys.optional,
  ];

  const env: ManagementWebRuntimeConfig['env'] = {
    NEXT_PUBLIC_API_HOST: undefined,
    NEXT_PUBLIC_API_PORT: undefined,
    NEXT_PUBLIC_API_PREFIX: undefined,
    NEXT_PUBLIC_API_PROTOCOL: undefined,
    NEXT_PUBLIC_API_VERSION: undefined,
    NEXT_PUBLIC_CUSTOM_THEMES_URL: undefined,
    NEXT_PUBLIC_DEFAULT_THEME: undefined,
    NEXT_PUBLIC_SUPPORTED_THEMES: undefined,
    NEXT_PUBLIC_BRAND_APPLE_TOUCH_ICON_URL: undefined,
    NEXT_PUBLIC_BRAND_APP_ICON_192_URL: undefined,
    NEXT_PUBLIC_BRAND_APP_ICON_512_URL: undefined,
    NEXT_PUBLIC_BRAND_BACKGROUND_COLOR: undefined,
    NEXT_PUBLIC_BRAND_DOMAIN: undefined,
    NEXT_PUBLIC_BRAND_FAVICON_ICO_URL: undefined,
    NEXT_PUBLIC_BRAND_FAVICON_PNG_96_URL: undefined,
    NEXT_PUBLIC_BRAND_FAVICON_SVG_URL: undefined,
    NEXT_PUBLIC_BRAND_NAME: undefined,
    NEXT_PUBLIC_BRAND_THEME_COLOR: undefined,
    NEXT_PUBLIC_FEATURES_DEFAULT_LOCALE: undefined,
    NEXT_PUBLIC_FEATURES_SUPPORTED_LOCALES: undefined,
    NEXT_PUBLIC_SSR_API_HOST: undefined,
    NEXT_PUBLIC_SSR_API_PORT: undefined,
    NEXT_PUBLIC_SSR_API_PROTOCOL: undefined,
  };
  for (const key of allKeys) {
    env[key] = process.env[key];
  }

  return {
    env,
    integrations: buildIntegrationsWebConfigFromEnv(process.env),
  };
}

function resolveIntegrations(
  runtimeConfig: ManagementWebRuntimeConfig | undefined
): ManagementWebRuntimeConfig['integrations'] {
  if (runtimeConfig?.integrations !== undefined) {
    return runtimeConfig.integrations;
  }
  return buildIntegrationsWebConfigFromEnv(process.env);
}

let hasLoggedFallback = false;

export const getRuntimeConfig = (): ManagementWebRuntimeConfig => {
  const runtimeConfig = globalThis.__PODVERSE_MANAGEMENT_RUNTIME_CONFIG__;
  if (!runtimeConfig) {
    // Build/prerender or worker without instrumentation: fall back to process.env.
    // In dev, request handlers may run in a different process than instrumentation.
    if (process.env.NODE_ENV !== 'production' && !hasLoggedFallback) {
      hasLoggedFallback = true;
      console.warn(
        '[runtime-config] Using process.env (sidecar config not set in this process; normal in dev if handlers run in a separate worker).'
      );
    }
    return buildRuntimeConfigFromProcessEnv();
  }
  return {
    env: runtimeConfig.env,
    integrations: resolveIntegrations(runtimeConfig),
    customThemes: runtimeConfig.customThemes,
  };
};

export {};
