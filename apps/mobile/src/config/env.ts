import { Platform } from 'react-native';

import { parseNwcRelayOverride } from '@podverse/v4v-btc-ln';

import { parseMobileDeepLinkSchemes } from './deepLinkSchemes';

export { getMobileBillingModeFromEnv } from './billingEnv';
export type { MobileBillingMode } from './billingEnv';

export { isAddByRssInsecureCredentialsAllowedFromEnv, isMobileE2eFromEnv } from './e2eEnv';

/**
 * Literal `process.env.EXPO_PUBLIC_*` reads for mobile app settings live in this file,
 * `accountSignupModeEnv.ts`, `billingEnv.ts`, `e2eEnv.ts`, and `perfEnv.ts`. Expo only inlines
 * literal member access — never use dynamic `process.env[name]`.
 */

export type MobileApiEnvVarName =
  | 'EXPO_PUBLIC_MOBILE_API_BASE_URL'
  | 'EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID'
  | 'EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS';

export type MobilePushProvider = 'fcm' | 'none' | 'unifiedpush';

export type SelectedMobileApiBaseUrl = {
  sourceEnvVarName: MobileApiEnvVarName;
  value: string | null;
};

const trimToNull = (value: string | undefined): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

/**
 * Shared base URL wins; otherwise platform-specific iOS/Android env.
 */
export const selectMobileApiBaseUrl = (): SelectedMobileApiBaseUrl => {
  const shared = trimToNull(process.env.EXPO_PUBLIC_MOBILE_API_BASE_URL);
  if (shared !== null) {
    return {
      sourceEnvVarName: 'EXPO_PUBLIC_MOBILE_API_BASE_URL',
      value: shared,
    };
  }

  if (Platform.OS === 'ios') {
    return {
      sourceEnvVarName: 'EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS',
      value: trimToNull(process.env.EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS),
    };
  }

  return {
    sourceEnvVarName: 'EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID',
    value: trimToNull(process.env.EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID),
  };
};

/**
 * Unset leaves the rail on. `0` turns that rail off.
 */
export const isMobileBoostRailEnabledFromEnv = (flag: string | undefined): boolean =>
  flag?.trim() !== '0';

export const getMobileBoostRailFlagsFromEnv = () => ({
  lightning: process.env.EXPO_PUBLIC_BOOST_LIGHTNING_ENABLED,
  paypal_send: process.env.EXPO_PUBLIC_BOOST_PAYPAL_ENABLED,
  patreon_send: process.env.EXPO_PUBLIC_BOOST_PATREON_ENABLED,
  buymeacoffee_send: process.env.EXPO_PUBLIC_BOOST_BUYMEACOFFEE_ENABLED,
});

/** Raw local skip flag. `getMobileConfig` applies the production guard. */
export const getLocalBoostSkipPaymentFlagFromEnv = (): string | null =>
  trimToNull(process.env.EXPO_PUBLIC_LOCAL_BOOST_SKIP_PAYMENT);

export const getMobileNodeEnvFromEnv = (): string | undefined => process.env.NODE_ENV;

/**
 * Relay for the NWC wallet approval link and the Alby Hub link. Unset or invalid uses the default
 * relay. `ws://` works only outside production. A pasted connection string keeps its own relays.
 */
export const getNwcRelayUrlFromEnv = (): string =>
  parseNwcRelayOverride(process.env.EXPO_PUBLIC_NWC_RELAY_URL, {
    allowInsecureRelay: getMobileNodeEnvFromEnv() !== 'production',
  });

export const getMobilePushProviderFromEnv = (): MobilePushProvider => {
  const rawProvider = trimToNull(process.env.EXPO_PUBLIC_MOBILE_PUSH_PROVIDER);
  if (rawProvider === 'unifiedpush') {
    return 'unifiedpush';
  }
  if (rawProvider === 'none') {
    return 'none';
  }
  return 'fcm';
};

export const getMobileUnifiedPushEndpointFromEnv = (): string | null => {
  return trimToNull(process.env.EXPO_PUBLIC_MOBILE_UNIFIEDPUSH_ENDPOINT);
};

export const getMobileUnifiedPushAuthKeyFromEnv = (): string | null => {
  return trimToNull(process.env.EXPO_PUBLIC_MOBILE_UNIFIEDPUSH_AUTH_KEY);
};

/**
 * Custom URL schemes this build registers / accepts as deep-link prefixes. Defaults to the Podverse
 * beta + legacy pair; forks override via `EXPO_PUBLIC_MOBILE_DEEP_LINK_SCHEMES`. Keep in sync with
 * the native `scheme` array in `app.config.ts` (both parse the same env via `deepLinkSchemes.js`).
 */
export const getMobileDeepLinkSchemesFromEnv = (): string[] => {
  return parseMobileDeepLinkSchemes(process.env.EXPO_PUBLIC_MOBILE_DEEP_LINK_SCHEMES);
};

/** Same address the web contact page uses when a fork has not set its own. */
const FALLBACK_CONTACT_EMAIL = 'contact@podverse.fm';

/**
 * An address is one mailbox: no spaces, and no characters that would add query parameters
 * to the mailto URL.
 */
const CONTACT_EMAIL_PATTERN = /^[^\s@/?#&]+@[^\s@/?#&]+$/;

/** True when `value` trims to one mailbox, with no spaces or mailto query characters. */
export const isMobileContactMailbox = (value: string): boolean => {
  const trimmed = trimToNull(value);
  return trimmed !== null && CONTACT_EMAIL_PATTERN.test(trimmed);
};

/**
 * Contact address for in-app support (the error log and Trial limitations).
 * Forks set `EXPO_PUBLIC_CONTACT_EMAIL`.
 * Unset or invalid uses the Podverse contact address.
 */
export const getMobileContactEmailFromEnv = (): string => {
  const configured = trimToNull(process.env.EXPO_PUBLIC_CONTACT_EMAIL);
  if (configured !== null && isMobileContactMailbox(configured)) {
    return configured;
  }
  return FALLBACK_CONTACT_EMAIL;
};

const normalizeBaseUrl = (value: string): string => {
  return value.endsWith('/') ? value.slice(0, -1) : value;
};

/**
 * Public web origin for share links and https universal / app links.
 * Null when `EXPO_PUBLIC_MOBILE_WEB_BASE_URL` is unset.
 */
export const getMobilePublicWebBaseUrlFromEnv = (): string | null => {
  const value = trimToNull(process.env.EXPO_PUBLIC_MOBILE_WEB_BASE_URL);
  if (value === null) {
    return null;
  }
  return normalizeBaseUrl(value);
};

export type MobileListScreenEnv = {
  browseChip: string;
  browseSort: string;
  browseView: string;
  homeChip: string;
  homeSort: string;
  homeView: string;
};

const listScreenEnvValue = (value: string | undefined): string => value?.trim() ?? '';

/** Opening chip, sort, and view. Blank is unset. Read only from this module. */
export const getMobileListScreenEnv = (): MobileListScreenEnv => {
  return {
    browseChip: listScreenEnvValue(process.env.EXPO_PUBLIC_BROWSE_DEFAULT_CHIP),
    browseSort: listScreenEnvValue(process.env.EXPO_PUBLIC_BROWSE_DEFAULT_SORT),
    browseView: listScreenEnvValue(process.env.EXPO_PUBLIC_BROWSE_DEFAULT_VIEW),
    homeChip: listScreenEnvValue(process.env.EXPO_PUBLIC_HOME_DEFAULT_CHIP),
    homeSort: listScreenEnvValue(process.env.EXPO_PUBLIC_HOME_DEFAULT_SORT),
    homeView: listScreenEnvValue(process.env.EXPO_PUBLIC_HOME_DEFAULT_VIEW),
  };
};
