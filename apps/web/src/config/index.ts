/* eslint-disable @typescript-eslint/no-non-null-assertion -- env vars validated by the runtime-config sidecar (sidecar/src/server.ts) */

import type { AccountSignupMode } from '@podverse/helpers';
import {
  ACCOUNT_SIGNUP_MODE_VALUES,
  DEFAULT_STATS_TRACK_EVENT_RETENTION_DAYS,
  parseListScreenDefaults,
  parsePlaylistsPageDefaults,
  playlistsPublicOpening,
} from '@podverse/helpers';
import { buildCatalogConfigFromEnv, optionalEnvString } from '@podverse/helpers-config';
import { buildObservabilityConfigFromEnv } from '@podverse/observability/config';
import { anyBoostRailSupported, boostRailSupportFromFlags } from '@podverse/v4v-helpers';
import { parseLocalBoostDeveloperMode } from '@podverse/v4v-metaboost';

import { ASSETS } from '../constants/assets';
import { parseDelimitedList } from '../lib/mobileAppLinks';
import { getRuntimeConfig } from './runtime-config-store';

const isAccountSignupMode = (value: unknown): value is AccountSignupMode =>
  ACCOUNT_SIGNUP_MODE_VALUES.some((mode) => mode === value);

const parseAccountSignupMode = (raw: string | undefined): AccountSignupMode | undefined => {
  if (raw === undefined || raw.trim() === '') {
    // Prerender can read config before sidecar env is loaded.
    return undefined;
  }
  if (isAccountSignupMode(raw)) {
    return raw;
  }
  throw new Error('NEXT_PUBLIC_ACCOUNT_SIGNUP_MODE is invalid');
};

const parsePositiveIntWithDefault = (raw: string | undefined, defaultValue: number): number => {
  if (raw === undefined || raw.trim() === '') {
    return defaultValue;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : defaultValue;
};

const buildConfig = () => {
  const runtimeConfig = getRuntimeConfig();
  const { env } = runtimeConfig;
  const boostRails = boostRailSupportFromFlags({
    lightning: env.NEXT_PUBLIC_BOOST_LIGHTNING_ENABLED,
    paypal_send: env.NEXT_PUBLIC_BOOST_PAYPAL_ENABLED,
    patreon_send: env.NEXT_PUBLIC_BOOST_PATREON_ENABLED,
    buymeacoffee_send: env.NEXT_PUBLIC_BOOST_BUYMEACOFFEE_ENABLED,
  });

  return {
    observability: buildObservabilityConfigFromEnv(process.env),
    integrations: {
      cloudflare: {
        webAnalytics: runtimeConfig.integrations.cloudflare.webAnalytics,
      },
    },
    public: {
      brand: {
        name: env.NEXT_PUBLIC_BRAND_NAME!,
        domain: env.NEXT_PUBLIC_BRAND_DOMAIN!,
        logoDark:
          optionalEnvString(env.NEXT_PUBLIC_BRAND_LOGO_DARK) ??
          ASSETS.IMAGES.BRANDING.BRAND.LOGO_DARK,
        logoLight:
          optionalEnvString(env.NEXT_PUBLIC_BRAND_LOGO_LIGHT) ?? ASSETS.IMAGES.BRANDING.BRAND.LOGO,
        logoSquare: optionalEnvString(env.NEXT_PUBLIC_BRAND_LOGO_SQUARE),
        logoSquare100x100: optionalEnvString(env.NEXT_PUBLIC_BRAND_LOGO_SQUARE_100X100),
        rectangularLogoDisableHeightEnforcement:
          env.NEXT_PUBLIC_BRAND_RECTANGULAR_LOGO_DISABLE_HEIGHT_ENFORCEMENT === 'true',
      },
      api: {
        ssr: {
          protocol: env.NEXT_PUBLIC_SSR_API_PROTOCOL!,
          host: env.NEXT_PUBLIC_SSR_API_HOST!,
          port: env.NEXT_PUBLIC_SSR_API_PORT!,
        },
        client: {
          protocol: env.NEXT_PUBLIC_API_PROTOCOL!,
          host: env.NEXT_PUBLIC_API_HOST!,
          port: env.NEXT_PUBLIC_API_PORT!,
        },
        prefix: env.NEXT_PUBLIC_API_PREFIX!,
        version: env.NEXT_PUBLIC_API_VERSION!,
      },
      web: {
        protocol: env.NEXT_PUBLIC_WEB_PROTOCOL!,
        host: env.NEXT_PUBLIC_WEB_DOMAIN!,
      },
      app_value: {
        lightning_lnaddress: {
          name: optionalEnvString(env.NEXT_PUBLIC_APP_VALUE_LIGHTNING_LNADDRESS_NAME),
          address: optionalEnvString(env.NEXT_PUBLIC_APP_VALUE_LIGHTNING_LNADDRESS_ADDRESS),
        },
        lightning_node: {
          name: optionalEnvString(env.NEXT_PUBLIC_APP_VALUE_LIGHTNING_NODE_NAME),
          address: optionalEnvString(env.NEXT_PUBLIC_APP_VALUE_LIGHTNING_NODE_ADDRESS),
          custom_key: optionalEnvString(env.NEXT_PUBLIC_APP_VALUE_LIGHTNING_NODE_CUSTOM_KEY),
          custom_value: optionalEnvString(env.NEXT_PUBLIC_APP_VALUE_LIGHTNING_NODE_CUSTOM_VALUE),
        },
        metaboost: {
          standard: optionalEnvString(env.NEXT_PUBLIC_APP_VALUE_METABOOST_STANDARD),
          node: optionalEnvString(env.NEXT_PUBLIC_APP_VALUE_METABOOST_NODE),
        },
      },
      valueForValue: {
        enabled: anyBoostRailSupported(boostRails),
        rails: boostRails,
      },
      localBoostDeveloperMode: parseLocalBoostDeveloperMode(
        process.env.NODE_ENV,
        optionalEnvString(env.NEXT_PUBLIC_LOCAL_BOOST_SKIP_PAYMENT)
      ),
      polling: {
        interval_ms: Number(env.NEXT_PUBLIC_POLLING_INTERVAL_MS!),
      },
      features: {
        locales: {
          supported: env.NEXT_PUBLIC_FEATURES_SUPPORTED_LOCALES!,
          default: env.NEXT_PUBLIC_FEATURES_DEFAULT_LOCALE!,
        },
      },
      catalog: buildCatalogConfigFromEnv(env, 'NEXT_PUBLIC_'),
      listScreens: parseListScreenDefaults({
        browseChip: env.NEXT_PUBLIC_BROWSE_DEFAULT_CHIP,
        browseSort: env.NEXT_PUBLIC_BROWSE_DEFAULT_SORT,
        browseView: env.NEXT_PUBLIC_BROWSE_DEFAULT_VIEW,
        homeChip: env.NEXT_PUBLIC_HOME_DEFAULT_CHIP,
        homeSort: env.NEXT_PUBLIC_HOME_DEFAULT_SORT,
        homeView: env.NEXT_PUBLIC_HOME_DEFAULT_VIEW,
      }).defaults,
      playlistsPage: playlistsPublicOpening(
        parsePlaylistsPageDefaults({
          sort: env.NEXT_PUBLIC_PLAYLISTS_DEFAULT_SORT,
          range: env.NEXT_PUBLIC_PLAYLISTS_DEFAULT_RANGE,
          type: env.NEXT_PUBLIC_PLAYLISTS_DEFAULT_TYPE,
          medium: env.NEXT_PUBLIC_PLAYLISTS_DEFAULT_MEDIUM,
          tag: env.NEXT_PUBLIC_PLAYLISTS_DEFAULT_TAG,
        }).defaults
      ),
      theme: {
        customThemes: runtimeConfig.customThemes,
        customThemesUrl: optionalEnvString(env.NEXT_PUBLIC_CUSTOM_THEMES_URL),
        default: env.NEXT_PUBLIC_DEFAULT_THEME!,
        valid: env.NEXT_PUBLIC_SUPPORTED_THEMES!,
      },
      notifications: {
        webpush: {
          vapidPublicKey: env.NEXT_PUBLIC_WEBPUSH_VAPID_PUBLIC_KEY!,
        },
      },
      socials: {
        activityPub: env.NEXT_PUBLIC_SOCIAL_ACTIVITY_PUB!,
        discord: env.NEXT_PUBLIC_SOCIAL_DISCORD!,
        github: env.NEXT_PUBLIC_SOCIAL_GITHUB!,
        matrix: env.NEXT_PUBLIC_SOCIAL_MATRIX!,
        x: env.NEXT_PUBLIC_SOCIAL_X!,
      },
      contact: {
        email: env.NEXT_PUBLIC_CONTACT_EMAIL!,
      },
      legal: {
        name: env.NEXT_PUBLIC_LEGAL_NAME!,
        terms: {
          version: env.NEXT_PUBLIC_TERMS_OF_SERVICE_VERSION!,
        },
        tasteProfileAgreement: {
          version: env.NEXT_PUBLIC_TASTE_PROFILE_AGREEMENT_VERSION!,
        },
        valueForValueAgreement: {
          version: env.NEXT_PUBLIC_VALUE_FOR_VALUE_AGREEMENT_VERSION!,
        },
      },
      stats: {
        trackEventRetentionDays: parsePositiveIntWithDefault(
          env.NEXT_PUBLIC_STATS_TRACK_EVENT_RETENTION_DAYS,
          DEFAULT_STATS_TRACK_EVENT_RETENTION_DAYS
        ),
      },
      cookieConsent: {
        bannerEnabled: env.NEXT_PUBLIC_COOKIE_CONSENT_BANNER_ENABLED === 'true',
      },
      account: {
        signupMode: parseAccountSignupMode(env.NEXT_PUBLIC_ACCOUNT_SIGNUP_MODE),
        contactEmail: env.NEXT_PUBLIC_CONTACT_EMAIL!,
      },
      paypal: {
        clientId: optionalEnvString(env.NEXT_PUBLIC_PAYPAL_CLIENT_ID) ?? '',
      },
      server_env: env.NEXT_PUBLIC_SERVER_ENV!,
      imageProxy: {
        enabled: env.NEXT_PUBLIC_IMAGE_PROXY_ENABLED === 'true',
      },
      mobileAppLinks: {
        iosAppIds: parseDelimitedList(optionalEnvString(env.NEXT_PUBLIC_MOBILE_IOS_APP_IDS)),
        androidPackageName: optionalEnvString(env.NEXT_PUBLIC_MOBILE_ANDROID_PACKAGE_NAME),
        androidSha256CertFingerprints: parseDelimitedList(
          optionalEnvString(env.NEXT_PUBLIC_MOBILE_ANDROID_SHA256_CERT_FINGERPRINTS)
        ),
      },
      nextImageOptimization: {
        enabled: env.NEXT_PUBLIC_NEXT_IMAGE_OPTIMIZATION_ENABLED === 'true',
      },
    },
    proxy: {
      responseCacheMaxAgeSeconds: Number(env.NEXT_PUBLIC_PROXY_RESPONSE_CACHE_MAX_AGE_SECONDS!),
      userAgent: env.NEXT_PUBLIC_PROXY_USER_AGENT ?? '',
    },
  };
};

export type WebConfig = ReturnType<typeof buildConfig>;

export const getConfig = (): WebConfig => buildConfig();

export const getWebOrigin = (): string => {
  const c = getConfig();
  return `${c.public.web.protocol}://${c.public.web.host}`;
};

/** Main website origin from `NEXT_PUBLIC_BRAND_DOMAIN` (embed brand-logo outbound links). */
export const getBrandSiteOrigin = (): string | null => {
  const c = getConfig();
  const domain = c.public.brand.domain;
  if (domain === null || domain === undefined || domain === '') {
    return null;
  }

  return `${c.public.web.protocol}://${domain}`;
};
