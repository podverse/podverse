import {
  type BoostPaymentMethodPreferences,
  parseBoostPaymentMethodPreferences,
  serializeBoostPaymentMethodPreferences,
  withPreferredBoostPaymentMethod,
} from '@podverse/v4v-helpers';

import { LOCAL_STORAGE } from '../../constants/localStorage';

/** Browser key for the remembered method on each rail. */
const BOOST_PAYMENT_METHOD_PREFERENCE_KEY = 'podverse.boost.payment_method_by_rail';

export type BoostPaymentMethodPreferenceWrite = {
  prefs: BoostPaymentMethodPreferences;
  saved: boolean;
};

/** Reads and writes run only while `LOCAL_STORAGE` still lists this string. */
const preferenceKeyIsListed = (): boolean => {
  const listed: readonly string[] = Object.values(LOCAL_STORAGE);
  return listed.includes(BOOST_PAYMENT_METHOD_PREFERENCE_KEY);
};

export const readBoostPaymentMethodPreferences = (): BoostPaymentMethodPreferences => {
  if (!preferenceKeyIsListed()) {
    return {};
  }
  try {
    return parseBoostPaymentMethodPreferences(
      localStorage.getItem(BOOST_PAYMENT_METHOD_PREFERENCE_KEY)
    );
  } catch {
    return {};
  }
};

export const writePreferredBoostPaymentMethod = (
  rail: string,
  methodKey: string
): BoostPaymentMethodPreferenceWrite => {
  if (!preferenceKeyIsListed()) {
    return { prefs: {}, saved: false };
  }
  const previous = readBoostPaymentMethodPreferences();
  const next = withPreferredBoostPaymentMethod(previous, rail, methodKey);
  const serialized = serializeBoostPaymentMethodPreferences(next);
  try {
    localStorage.setItem(BOOST_PAYMENT_METHOD_PREFERENCE_KEY, serialized);
  } catch {
    return { prefs: previous, saved: false };
  }
  return {
    prefs: parseBoostPaymentMethodPreferences(serialized),
    saved: true,
  };
};
