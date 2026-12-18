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

const EMPTY_PREFERENCES: BoostPaymentMethodPreferences = Object.freeze({});

type Listener = () => void;

const listeners = new Set<Listener>();

/**
 * The copy Boosts and the boost sheet read on their first frame. Empty until
 * `hydrateBoostPaymentMethodPreferences` finishes, and again after the wallet connection is cleared.
 */
let snapshot: BoostPaymentMethodPreferences = EMPTY_PREFERENCES;
let hydrated = false;
let generation = 0;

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
    try {
      listener();
    } catch (error: unknown) {
      console.warn('Boost payment method preference listener failed', error);
    }
  }
};

const publishBoostPaymentMethodPreferences = (
  prefs: BoostPaymentMethodPreferences
): BoostPaymentMethodPreferences => {
  snapshot = freezePreferences(prefs);
  hydrated = true;
  notifyBoostPaymentMethodPreferences();
  return snapshot;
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

/** The same object until the next hydrate, save, or clear. */
export const getBoostPaymentMethodPreferences = (): BoostPaymentMethodPreferences => snapshot;

export const isBoostPaymentMethodPreferencesHydrated = (): boolean => hydrated;

export const subscribeBoostPaymentMethodPreferences = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/**
 * Read the saved method into memory. A clear or a device save that lands while this read is in
 * flight wins: the read is dropped.
 */
export async function hydrateBoostPaymentMethodPreferences(
  store: BoostPaymentMethodPreferenceStore = devicePreferenceStore()
): Promise<void> {
  generation += 1;
  const generationAtStart = generation;
  let next: BoostPaymentMethodPreferences;
  try {
    next = boostPaymentMethodPreferencesFromRaw(await store.read());
  } catch {
    next = EMPTY_PREFERENCES;
  }
  if (generation !== generationAtStart) {
    return;
  }
  publishBoostPaymentMethodPreferences(next);
}

/** Drops the in-memory copy. An in-flight hydrate does not write it back. */
export const forgetBoostPaymentMethodPreferences = (): void => {
  generation += 1;
  if (hydrated && snapshot === EMPTY_PREFERENCES) {
    return;
  }
  snapshot = EMPTY_PREFERENCES;
  hydrated = true;
  notifyBoostPaymentMethodPreferences();
};

/** Clears the in-memory copy and marks it unread. */
export const resetBoostPaymentMethodPreferenceMemory = (): void => {
  generation += 1;
  snapshot = EMPTY_PREFERENCES;
  hydrated = false;
};

export async function readBoostPaymentMethodPreferences(
  store: BoostPaymentMethodPreferenceStore = devicePreferenceStore()
): Promise<BoostPaymentMethodPreferences> {
  try {
    return boostPaymentMethodPreferencesFromRaw(await store.read());
  } catch {
    return {};
  }
}

/**
 * Clears the remembered method in memory and on the device. When the device clear fails, memory
 * is read back from the device so the two stay the same.
 */
export const clearBoostPaymentMethodPreference = async (): Promise<void> => {
  forgetBoostPaymentMethodPreferences();
  try {
    const { clearPref } = await import('../prefs/prefsStore');
    await clearPref('boost.payment_method_by_rail');
  } catch (error) {
    await hydrateBoostPaymentMethodPreferences();
    throw error;
  }
};

export async function writePreferredBoostPaymentMethod(
  rail: string,
  methodKey: string,
  store?: BoostPaymentMethodPreferenceStore
): Promise<{ prefs: BoostPaymentMethodPreferences; saved: boolean }> {
  const publishToMemory = store === undefined;
  if (publishToMemory) {
    generation += 1;
  }
  const generationAtStart = generation;
  const target = store ?? devicePreferenceStore();
  let previous: BoostPaymentMethodPreferences;
  try {
    previous = boostPaymentMethodPreferencesFromRaw(await target.read());
  } catch {
    return { prefs: {}, saved: false };
  }
  const serialized = serializeBoostPaymentMethodPreferences(
    withPreferredBoostPaymentMethod(previous, rail, methodKey)
  );
  try {
    await target.write(serialized);
  } catch {
    return { prefs: previous, saved: false };
  }
  const saved = boostPaymentMethodPreferencesFromRaw(serialized);
  if (!publishToMemory || generation !== generationAtStart) {
    return { prefs: saved, saved: true };
  }
  return { prefs: publishBoostPaymentMethodPreferences(saved), saved: true };
}
