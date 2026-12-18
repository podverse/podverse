import {
  type BoostPaymentMethodPreferences,
  parseBoostPaymentMethodPreferences,
  serializeBoostPaymentMethodPreferences,
  withPreferredBoostPaymentMethod,
} from '@podverse/v4v-helpers';

import { LOCAL_STORAGE } from '../../constants/localStorage';

/** Browser key for the remembered method on each rail. */
const BOOST_PAYMENT_METHOD_PREFERENCE_KEY = 'podverse.boost.payment_method_by_rail';

const EMPTY_PREFERENCES: BoostPaymentMethodPreferences = Object.freeze({});

type Listener = () => void;

const listeners = new Set<Listener>();

const UNLISTED = Symbol('unlisted');
const UNREADABLE = Symbol('unreadable');

let cachedToken: string | null | symbol = null;
let cachedPrefs: BoostPaymentMethodPreferences = EMPTY_PREFERENCES;

const freezePreferences = (
  prefs: BoostPaymentMethodPreferences
): BoostPaymentMethodPreferences => {
  if (Object.keys(prefs).length === 0) {
    return EMPTY_PREFERENCES;
  }
  return Object.freeze({ ...prefs });
};

const notifyBoostPaymentMethodPreferences = (): void => {
  for (const listener of listeners) {
    listener();
  }
};

const rememberPreferences = (
  token: string | null | symbol,
  prefs: BoostPaymentMethodPreferences
): BoostPaymentMethodPreferences => {
  if (token === cachedToken) {
    return cachedPrefs;
  }
  cachedToken = token;
  cachedPrefs = freezePreferences(prefs);
  return cachedPrefs;
};

export type BoostPaymentMethodPreferenceWrite = {
  prefs: BoostPaymentMethodPreferences;
  saved: boolean;
};

/** Reads and writes run only while `LOCAL_STORAGE` still lists this string. */
const preferenceKeyIsListed = (): boolean => {
  const listed: readonly string[] = Object.values(LOCAL_STORAGE);
  return listed.includes(BOOST_PAYMENT_METHOD_PREFERENCE_KEY);
};

/** The same object until the stored string changes. The server render uses the empty map. */
export const getServerBoostPaymentMethodPreferences = (): BoostPaymentMethodPreferences =>
  EMPTY_PREFERENCES;

export const subscribeBoostPaymentMethodPreferences = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const readBoostPaymentMethodPreferences = (): BoostPaymentMethodPreferences => {
  if (!preferenceKeyIsListed()) {
    return rememberPreferences(UNLISTED, EMPTY_PREFERENCES);
  }
  let raw: string | null;
  try {
    raw = localStorage.getItem(BOOST_PAYMENT_METHOD_PREFERENCE_KEY);
  } catch {
    return rememberPreferences(UNREADABLE, EMPTY_PREFERENCES);
  }
  return rememberPreferences(raw, parseBoostPaymentMethodPreferences(raw));
};

export const writePreferredBoostPaymentMethod = (
  rail: string,
  methodKey: string
): BoostPaymentMethodPreferenceWrite => {
  if (!preferenceKeyIsListed()) {
    return { prefs: EMPTY_PREFERENCES, saved: false };
  }
  const previous = readBoostPaymentMethodPreferences();
  const next = withPreferredBoostPaymentMethod(previous, rail, methodKey);
  const serialized = serializeBoostPaymentMethodPreferences(next);
  try {
    localStorage.setItem(BOOST_PAYMENT_METHOD_PREFERENCE_KEY, serialized);
  } catch {
    return { prefs: previous, saved: false };
  }
  const prefs = rememberPreferences(serialized, parseBoostPaymentMethodPreferences(serialized));
  notifyBoostPaymentMethodPreferences();
  return { prefs, saved: true };
};
