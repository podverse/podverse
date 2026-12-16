import {
  type BoostPaymentMethodDescriptor,
  type BoostPaymentMethodDisplay,
  boostPaymentMethodDisplay,
  type BoostPaymentMethodKey,
  type BoostPaymentMethodState,
} from './boostPaymentMethods.js';

/**
 * Which method pays when a boost form opens. Options the runtime cannot set up are dropped. The
 * listener's remembered method wins whatever its state, so the form shows its Set up or Reconnect
 * button. Otherwise the first connected option, otherwise the first option. Null means the rail
 * has no method here.
 */
export const pickBoostPaymentMethod = <K extends string>(input: {
  /** Methods for one rail on this surface, in list order. */
  options: readonly K[];
  stateOf: (key: K) => BoostPaymentMethodState;
  /** The listener's remembered choice for this rail, from the preference store. */
  preferredKey: string | null;
}): K | null => {
  const usable = input.options.filter((key) => input.stateOf(key).status !== 'unavailable_here');
  if (input.preferredKey !== null) {
    const preferred = usable.find((key) => key === input.preferredKey);
    if (preferred !== undefined) {
      return preferred;
    }
  }
  const connected = usable.find((key) => input.stateOf(key).status === 'connected');
  if (connected !== undefined) {
    return connected;
  }
  return usable[0] ?? null;
};

export type BoostPaymentMethodChip<K extends string = BoostPaymentMethodKey> = {
  key: K;
  labelKey: string;
  state: BoostPaymentMethodState;
  display: BoostPaymentMethodDisplay;
};

/**
 * The chip row both boost forms render. `methods` is already filtered for the rail and surface.
 * Chips keep list order and leave out methods this runtime cannot set up.
 */
export const buildBoostPaymentMethodRow = <K extends string>(input: {
  methods: readonly BoostPaymentMethodDescriptor<K>[];
  stateOf: (key: K) => BoostPaymentMethodState;
  preferredKey: string | null;
}): {
  chips: BoostPaymentMethodChip<K>[];
  selectedKey: K | null;
  selected: BoostPaymentMethodChip<K> | null;
} => {
  const chips = input.methods
    .map((method): BoostPaymentMethodChip<K> => {
      const state = input.stateOf(method.key);
      return {
        key: method.key,
        labelKey: method.labelKey,
        state,
        display: boostPaymentMethodDisplay(state),
      };
    })
    .filter((chip) => chip.state.status !== 'unavailable_here');
  const selectedKey = pickBoostPaymentMethod({
    options: chips.map((chip) => chip.key),
    stateOf: input.stateOf,
    preferredKey: input.preferredKey,
  });
  const selected = chips.find((chip) => chip.key === selectedKey) ?? null;
  return { chips, selectedKey, selected };
};

/** Rail key → method key. Device-local; never sent to the server. */
export type BoostPaymentMethodPreferences = Readonly<Record<string, string>>;

/**
 * A preference key or value: lowercase letters, digits, and underscores, 1 to 64 characters,
 * starting with a letter. The leading letter keeps `__proto__` and similar keys out.
 */
const PREFERENCE_TOKEN_PATTERN = /^[a-z][a-z0-9_]{0,63}$/;

const isPreferenceToken = (value: string): boolean => PREFERENCE_TOKEN_PATTERN.test(value);

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isPreferenceEntry = (entry: [string, unknown]): entry is [string, string] =>
  typeof entry[1] === 'string' && isPreferenceToken(entry[0]) && isPreferenceToken(entry[1]);

/**
 * Tolerant: null, bad JSON, a non-object, or an array is `{}`. Keeps only string entries whose key
 * and value are lowercase tokens (see `PREFERENCE_TOKEN_PATTERN`). An unknown method key survives;
 * the pick rule ignores a key that is not an option.
 */
export const parseBoostPaymentMethodPreferences = (
  raw: string | null
): BoostPaymentMethodPreferences => {
  if (raw === null) {
    return {};
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!isPlainObject(parsed)) {
    return {};
  }
  return Object.fromEntries(Object.entries(parsed).filter(isPreferenceEntry));
};

export const serializeBoostPaymentMethodPreferences = (
  prefs: BoostPaymentMethodPreferences
): string => JSON.stringify(prefs);

export const preferredBoostPaymentMethodKey = (
  prefs: BoostPaymentMethodPreferences,
  rail: string
): string | null => {
  if (!Object.hasOwn(prefs, rail)) {
    return null;
  }
  return prefs[rail] ?? null;
};

/** Returns a new object; never mutates `prefs`. */
export const withPreferredBoostPaymentMethod = (
  prefs: BoostPaymentMethodPreferences,
  rail: string,
  methodKey: string
): BoostPaymentMethodPreferences => ({ ...prefs, [rail]: methodKey });
