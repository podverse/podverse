/**
 * Build env prefix strings for Podverse web E2E Playwright config.
 * API env: @podverse/helpers-config `buildPodverseApiTestEnv({ profile: 'apiWebE2e' })`.
 * Web E2E ports: API 4030, sidecar 4031, web 4032.
 */

import {
  buildPodverseApiTestEnv,
  PODVERSE_SKIP_DOTENV_ENV,
  PODVERSE_STARTUP_VALIDATION_SILENT_ENV,
  PODVERSE_WEB_E2E_OBSERVABILITY_ENV,
  toShellEnvPrefix,
} from '@podverse/helpers-config';

export type E2eCustomThemesProfile = 'native' | 'remote' | 'combo';

export const E2E_CUSTOM_THEMES_MINIMAL_URL =
  'http://localhost:2111/themes/custom-themes.minimal.json';
export const E2E_CUSTOM_THEMES_MULTI_URL = 'http://localhost:2111/themes/custom-themes.multi.json';

export type E2eCatalogEnvOptions = {
  musicDisabled?: boolean;
  addByRSSDisabled?: boolean;
  podcastIndexIdAllowlist?: readonly number[];
};

export type E2eWebSidecarEnvOptions = {
  cloudflareWebAnalyticsEnabled?: boolean;
  cookieConsentBannerEnabled?: boolean;
  userSignupEmail?: boolean;
  customThemesProfile?: E2eCustomThemesProfile;
  catalog?: E2eCatalogEnvOptions;
};

/** Matches `TERMS_OF_SERVICE_VERSION` / `NEXT_PUBLIC_TERMS_OF_SERVICE_VERSION` in E2E env. */
export const E2E_TERMS_OF_SERVICE_VERSION = '2026-10-15';

/**
 * Public key only. Push specs stub `Notification` and never create a subscription, so the
 * matching private key is not part of the E2E env.
 */
const E2E_WEBPUSH_VAPID_PUBLIC_KEY =
  'BER17z1zCUu6JYYReKCZzNn5TrdOo_FjuSvOphTq17gZoOwWWQL8_OvYWsSFQ8o8LbL0HL8IM2mWzYDN9QJxrJg';

const WEB_E2E_CONTACT_EMAIL = 'contact-e2e@example.com';

export function getE2eWebPorts() {
  const apiPort = process.env.E2E_WEB_API_PORT?.trim() || '4030';
  const sidecarPort = process.env.E2E_WEB_SIDECAR_PORT?.trim() || '4031';
  const webPort = process.env.E2E_WEB_PORT?.trim() || '4032';
  return { apiPort, sidecarPort, webPort };
}

const getWebE2eNextPublicEnvBase = (): Record<string, string> => {
  const { apiPort, webPort } = getE2eWebPorts();
  return {
    NEXT_PUBLIC_SSR_API_PROTOCOL: 'http',
    NEXT_PUBLIC_SSR_API_HOST: 'localhost',
    NEXT_PUBLIC_SSR_API_PORT: apiPort,
    NEXT_PUBLIC_API_PROTOCOL: 'http',
    NEXT_PUBLIC_API_HOST: 'localhost',
    NEXT_PUBLIC_API_PORT: apiPort,
    NEXT_PUBLIC_API_PREFIX: '/api',
    NEXT_PUBLIC_API_VERSION: '/v2',
    NEXT_PUBLIC_WEB_PROTOCOL: 'http',
    NEXT_PUBLIC_WEB_DOMAIN: `localhost:${webPort}`,
    NEXT_PUBLIC_BRAND_DOMAIN: 'main.example.test',
    NEXT_PUBLIC_BRAND_NAME: 'PodverseE2E',
    NEXT_PUBLIC_BRAND_LOGO_SQUARE_100X100: `http://localhost:${webPort}/images/placeholder-image.png`,
    NEXT_PUBLIC_CONTACT_EMAIL: WEB_E2E_CONTACT_EMAIL,
    NEXT_PUBLIC_SOCIAL_DISCORD: 'https://discord.example.test',
    NEXT_PUBLIC_SOCIAL_MATRIX: 'https://matrix.example.test',
    NEXT_PUBLIC_LEGAL_NAME: 'PodverseE2E Legal',
    NEXT_PUBLIC_TERMS_OF_SERVICE_VERSION: E2E_TERMS_OF_SERVICE_VERSION,
    NEXT_PUBLIC_TASTE_PROFILE_AGREEMENT_VERSION: '2026-10-21',
    NEXT_PUBLIC_VALUE_FOR_VALUE_AGREEMENT_VERSION: '2026-12-18',
    NEXT_PUBLIC_BOOST_LIGHTNING_ENABLED: '1',
    NEXT_PUBLIC_BOOST_PAYPAL_ENABLED: '1',
    NEXT_PUBLIC_BOOST_PATREON_ENABLED: '1',
    NEXT_PUBLIC_BOOST_BUYMEACOFFEE_ENABLED: '1',
    NEXT_PUBLIC_LOCAL_BOOST_SKIP_PAYMENT: '',
    NEXT_PUBLIC_STATS_TRACK_EVENT_RETENTION_DAYS: '90',
    NEXT_PUBLIC_FEATURES_SUPPORTED_LOCALES: 'all-available',
    NEXT_PUBLIC_FEATURES_DEFAULT_LOCALE: 'en-US',
    NEXT_PUBLIC_SUPPORTED_THEMES: 'all-available',
    NEXT_PUBLIC_DEFAULT_THEME: 'dark',
    NEXT_PUBLIC_SERVER_ENV: 'local',
    NEXT_PUBLIC_WEBPUSH_VAPID_PUBLIC_KEY: E2E_WEBPUSH_VAPID_PUBLIC_KEY,
    NEXT_PUBLIC_IMAGE_PROXY_ENABLED: 'false',
    NEXT_PUBLIC_NEXT_IMAGE_OPTIMIZATION_ENABLED: 'false',
    NEXT_PUBLIC_PROXY_RESPONSE_CACHE_MAX_AGE_SECONDS: '86400',
  };
};

function buildCustomThemesProfileEnv(
  profile: E2eCustomThemesProfile | undefined
): Record<string, string> {
  if (profile === undefined) {
    return {};
  }
  if (profile === 'native') {
    return {
      NEXT_PUBLIC_CUSTOM_THEMES_URL: '',
      NEXT_PUBLIC_SUPPORTED_THEMES: 'dark,light,dracula',
      NEXT_PUBLIC_DEFAULT_THEME: 'dark',
    };
  }
  if (profile === 'remote') {
    return {
      NEXT_PUBLIC_CUSTOM_THEMES_URL: E2E_CUSTOM_THEMES_MINIMAL_URL,
      NEXT_PUBLIC_SUPPORTED_THEMES: 'dark',
      NEXT_PUBLIC_DEFAULT_THEME: 'dark',
    };
  }
  return {
    NEXT_PUBLIC_CUSTOM_THEMES_URL: E2E_CUSTOM_THEMES_MULTI_URL,
    NEXT_PUBLIC_SUPPORTED_THEMES: 'all-available',
    NEXT_PUBLIC_DEFAULT_THEME: 'dark',
  };
}

/** Unprefixed catalog keys; blank unless the lane sets them. */
function buildE2eCatalogEnv(catalog: E2eCatalogEnvOptions | undefined): Record<string, string> {
  return {
    CATALOG_MUSIC_DISABLED: catalog?.musicDisabled === true ? 'true' : '',
    CATALOG_ADD_BY_RSS_DISABLED: catalog?.addByRSSDisabled === true ? 'true' : '',
    CATALOG_PODCAST_INDEX_ID_ALLOWLIST: catalog?.podcastIndexIdAllowlist?.join(',') ?? '',
  };
}

function buildE2eWebNextPublicEnv(options?: E2eWebSidecarEnvOptions): Record<string, string> {
  return {
    ...getWebE2eNextPublicEnvBase(),
    ...buildCustomThemesProfileEnv(options?.customThemesProfile),
    NEXT_PUBLIC_COOKIE_CONSENT_BANNER_ENABLED:
      options?.cookieConsentBannerEnabled === true ? 'true' : '',
    NEXT_PUBLIC_ACCOUNT_SIGNUP_MODE:
      options?.userSignupEmail === true ? 'user_signup_email' : 'admin_only_email',
    ...Object.fromEntries(
      Object.entries(buildE2eCatalogEnv(options?.catalog)).map(([key, value]) => [
        `NEXT_PUBLIC_${key}`,
        value,
      ])
    ),
  };
}

const WEB_E2E_INTEGRATIONS_ENV_DISABLED = [
  `CLOUDFLARE_WEB_ANALYTICS_ENABLED=false`,
  `CLOUDFLARE_WEB_ANALYTICS_TOKEN=`,
].join(' ');

const WEB_E2E_INTEGRATIONS_ENV_ENABLED = [
  `CLOUDFLARE_WEB_ANALYTICS_ENABLED=true`,
  `CLOUDFLARE_WEB_ANALYTICS_TOKEN=e2e-test-cloudflare-token`,
].join(' ');

export function buildE2eWebApiEnvPrefix(options?: E2eWebSidecarEnvOptions): string {
  const apiEnv = {
    ...buildPodverseApiTestEnv({ profile: 'apiWebE2e' }),
    // Public client config replaces the web contact address with the API value.
    CONTACT_EMAIL: WEB_E2E_CONTACT_EMAIL,
    ...(options?.userSignupEmail === true ? { ACCOUNT_SIGNUP_MODE: 'user_signup_email' } : {}),
    ...buildE2eCatalogEnv(options?.catalog),
    ...PODVERSE_SKIP_DOTENV_ENV,
  };
  return toShellEnvPrefix(apiEnv);
}

/**
 * Env prefix for the web sidecar in E2E mode.
 */
export function buildE2eWebSidecarEnvPrefix(options?: E2eWebSidecarEnvOptions): string {
  const { apiPort, sidecarPort } = getE2eWebPorts();
  const integrationsEnv =
    options?.cloudflareWebAnalyticsEnabled === true
      ? WEB_E2E_INTEGRATIONS_ENV_ENABLED
      : WEB_E2E_INTEGRATIONS_ENV_DISABLED;
  return [
    `PORT=${sidecarPort}`,
    `API_URL=http://localhost:${apiPort}`,
    integrationsEnv,
    toShellEnvPrefix(buildE2eWebNextPublicEnv(options)),
    toShellEnvPrefix(PODVERSE_STARTUP_VALIDATION_SILENT_ENV),
  ].join(' ');
}

/**
 * Env record for the web app build and start in E2E mode (production Next.js build).
 */
export function buildE2eWebAppEnv(options?: E2eWebSidecarEnvOptions): Record<string, string> {
  const { sidecarPort, webPort } = getE2eWebPorts();
  return {
    NODE_ENV: 'production',
    ALLOW_LOCALHOST_PROXY: 'true',
    PORT: webPort,
    RUNTIME_CONFIG_URL: `http://localhost:${sidecarPort}`,
    NODE_OPTIONS: '--disable-warning=DEP0060',
    ...PODVERSE_WEB_E2E_OBSERVABILITY_ENV,
    ...buildE2eWebNextPublicEnv(options),
  };
}

/**
 * Env for `next build` in E2E mode (used by build-and-start-next-standalone.sh).
 * Clears custom-themes URL and sidecar URL so static prerender does not no-store fetch.
 */
export function buildE2eWebAppBuildEnv(options?: E2eWebSidecarEnvOptions): Record<string, string> {
  return {
    ...buildE2eWebAppEnv(options),
    NEXT_PUBLIC_CUSTOM_THEMES_URL: '',
    RUNTIME_CONFIG_URL: '',
  };
}

/**
 * Env prefix for the web app `next build` in E2E mode (remote/combo custom-themes lanes).
 */
export function buildE2eWebAppBuildEnvPrefix(options?: E2eWebSidecarEnvOptions): string {
  return toShellEnvPrefix(buildE2eWebAppBuildEnv(options));
}

/**
 * Env prefix for the web app build and start in E2E mode.
 */
export function buildE2eWebAppEnvPrefix(options?: E2eWebSidecarEnvOptions): string {
  return toShellEnvPrefix(buildE2eWebAppEnv(options));
}
