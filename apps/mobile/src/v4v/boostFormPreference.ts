import {
  type BoostAmountByMethod,
  boostAmountForMethod,
  parseBoostAmountByMethod,
  parseRememberedBoostAmount,
  serializeBoostAmountByMethod,
  withBoostAmountForMethod,
} from '@podverse/v4v-helpers';

export type BoostFormPreferenceStore = {
  readAmountMap: () => Promise<string | null>;
  writeAmountMap: (value: string) => Promise<void>;
  readSenderName: () => Promise<string | null>;
  writeSenderName: (value: string) => Promise<void>;
};

const EMPTY_AMOUNTS: BoostAmountByMethod = Object.freeze({});

type Listener = () => void;

const listeners = new Set<Listener>();

let amounts: BoostAmountByMethod = EMPTY_AMOUNTS;
let senderName = '';
let hydrated = false;
let generation = 0;

const freezeAmounts = (next: BoostAmountByMethod): BoostAmountByMethod => {
  if (Object.keys(next).length === 0) {
    return EMPTY_AMOUNTS;
  }
  return Object.freeze({ ...next });
};

const notifyBoostFormPreferences = (): void => {
  for (const listener of listeners) {
    try {
      listener();
    } catch (error: unknown) {
      console.warn('Boost form preference listener failed', error);
    }
  }
};

const publishBoostFormPreferences = (
  nextAmounts: BoostAmountByMethod,
  nextSenderName: string
): void => {
  amounts = freezeAmounts(nextAmounts);
  senderName = nextSenderName;
  hydrated = true;
  notifyBoostFormPreferences();
};

const devicePreferenceStore = (): BoostFormPreferenceStore => ({
  readAmountMap: async () => {
    const { getPref } = await import('../prefs/prefsStore');
    return getPref('boost.amount_by_method');
  },
  writeAmountMap: async (value) => {
    const { setPref } = await import('../prefs/prefsStore');
    await setPref('boost.amount_by_method', value);
  },
  readSenderName: async () => {
    const { getPref } = await import('../prefs/prefsStore');
    return getPref('boost.sender_name');
  },
  writeSenderName: async (value) => {
    const { setPref } = await import('../prefs/prefsStore');
    await setPref('boost.sender_name', value);
  },
});

export const getBoostFormAmountMap = (): BoostAmountByMethod => amounts;

export const getRememberedBoostAmount = (rail: string, methodKey: string | null): string =>
  boostAmountForMethod(amounts, rail, methodKey);

export const getRememberedBoostSenderName = (): string => senderName;

export const isBoostFormPreferencesHydrated = (): boolean => hydrated;

export const subscribeBoostFormPreferences = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const resetBoostFormPreferenceMemory = (): void => {
  generation += 1;
  amounts = EMPTY_AMOUNTS;
  senderName = '';
  hydrated = false;
};

/**
 * Read the saved amounts and sender name into memory. A later write that lands while this read
 * is in flight wins: the read is dropped.
 */
export async function hydrateBoostFormPreferences(
  store: BoostFormPreferenceStore = devicePreferenceStore()
): Promise<void> {
  generation += 1;
  const generationAtStart = generation;
  let nextAmounts: BoostAmountByMethod;
  let nextSenderName: string;
  try {
    nextAmounts = parseBoostAmountByMethod(await store.readAmountMap());
    const storedName = await store.readSenderName();
    nextSenderName = storedName === null ? '' : storedName;
  } catch {
    nextAmounts = EMPTY_AMOUNTS;
    nextSenderName = '';
  }
  if (generation !== generationAtStart) {
    return;
  }
  publishBoostFormPreferences(nextAmounts, nextSenderName);
}

export async function writeRememberedBoostAmount(
  rail: string,
  methodKey: string | null,
  amount: string,
  store?: BoostFormPreferenceStore
): Promise<boolean> {
  if (methodKey === null || parseRememberedBoostAmount(amount) === null) {
    return false;
  }
  const publishToMemory = store === undefined;
  if (publishToMemory) {
    generation += 1;
  }
  const generationAtStart = generation;
  const target = store ?? devicePreferenceStore();
  let previous: BoostAmountByMethod;
  try {
    previous = parseBoostAmountByMethod(await target.readAmountMap());
  } catch {
    return false;
  }
  const next = withBoostAmountForMethod(previous, rail, methodKey, amount);
  if (next === previous) {
    return false;
  }
  try {
    await target.writeAmountMap(serializeBoostAmountByMethod(next));
  } catch {
    return false;
  }
  if (publishToMemory && generation === generationAtStart) {
    publishBoostFormPreferences(next, senderName);
  }
  return true;
}

export async function writeRememberedBoostSenderName(
  name: string,
  store?: BoostFormPreferenceStore
): Promise<boolean> {
  const publishToMemory = store === undefined;
  if (publishToMemory) {
    generation += 1;
    publishBoostFormPreferences(amounts, name);
  }
  const target = store ?? devicePreferenceStore();
  try {
    await target.writeSenderName(name);
    return true;
  } catch {
    return false;
  }
}
