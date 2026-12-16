import {
  type BoostPaymentMethodPreferences,
  parseBoostPaymentMethodPreferences,
  serializeBoostPaymentMethodPreferences,
  withPreferredBoostPaymentMethod,
} from '@podverse/v4v-helpers';

export type BoostPaymentMethodPreferenceStore = {
  read: () => Promise<string | null>;
  write: (value: string) => Promise<void>;
};

/**
 * Loads device prefs on the first read or write. A caller that passes `store` never opens
 * device storage.
 */
const devicePreferenceStore = (): BoostPaymentMethodPreferenceStore => ({
  read: async () => {
    const { getPref } = await import('../prefs/prefsStore');
    return getPref('boost.payment_method_by_rail');
  },
  write: async (value) => {
    const { setPref } = await import('../prefs/prefsStore');
    await setPref('boost.payment_method_by_rail', value);
  },
});

export function boostPaymentMethodPreferencesFromRaw(
  raw: string | null
): BoostPaymentMethodPreferences {
  return parseBoostPaymentMethodPreferences(raw);
}

export async function readBoostPaymentMethodPreferences(
  store: BoostPaymentMethodPreferenceStore = devicePreferenceStore()
): Promise<BoostPaymentMethodPreferences> {
  try {
    return boostPaymentMethodPreferencesFromRaw(await store.read());
  } catch {
    return {};
  }
}

export async function writePreferredBoostPaymentMethod(
  rail: string,
  methodKey: string,
  store: BoostPaymentMethodPreferenceStore = devicePreferenceStore()
): Promise<{ prefs: BoostPaymentMethodPreferences; saved: boolean }> {
  let previous: BoostPaymentMethodPreferences;
  try {
    previous = boostPaymentMethodPreferencesFromRaw(await store.read());
  } catch {
    return { prefs: {}, saved: false };
  }
  const serialized = serializeBoostPaymentMethodPreferences(
    withPreferredBoostPaymentMethod(previous, rail, methodKey)
  );
  try {
    await store.write(serialized);
  } catch {
    return { prefs: previous, saved: false };
  }
  return { prefs: boostPaymentMethodPreferencesFromRaw(serialized), saved: true };
}
