/**
 * Remembered boost send amounts, one per payment method. The feed picks the rail; the listener
 * picks the method. A later method adds another map entry and does not reuse another method's
 * amount.
 */

export const BOOST_AMOUNT_DEFAULT = '1';

/** Rail and method → last valid amount text for that pair. Device-local; never sent to the server. */
export type BoostAmountByMethod = Readonly<Record<string, string>>;

const TOKEN_PATTERN = /^[a-z][a-z0-9_-]{0,63}$/;
const AMOUNT_PATTERN = /^[0-9]+$/;

const isToken = (value: string): boolean => TOKEN_PATTERN.test(value);

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Storage key for one rail and one payment method, such as `lightning:nwc`. */
export const boostAmountStorageKey = (rail: string, methodKey: string): string | null => {
  if (!isToken(rail) || !isToken(methodKey)) {
    return null;
  }
  return `${rail}:${methodKey}`;
};

const isAmountStorageKey = (value: string): boolean => {
  const separator = value.indexOf(':');
  if (separator <= 0 || separator !== value.lastIndexOf(':')) {
    return false;
  }
  return isToken(value.slice(0, separator)) && isToken(value.slice(separator + 1));
};

/** Positive whole sats as digit text, or null when the text is not one. */
export const parseRememberedBoostAmount = (value: string): string | null => {
  const trimmed = value.trim();
  if (!AMOUNT_PATTERN.test(trimmed)) {
    return null;
  }
  const amount = Number(trimmed);
  if (!Number.isSafeInteger(amount) || amount < 1) {
    return null;
  }
  return trimmed;
};

const isAmountEntry = (entry: [string, unknown]): entry is [string, string] =>
  typeof entry[1] === 'string' &&
  isAmountStorageKey(entry[0]) &&
  parseRememberedBoostAmount(entry[1]) !== null;

/**
 * Tolerant: null, bad JSON, a non-object, or an array is `{}`. Keeps only `rail:method` keys
 * whose values are positive whole-sat digit strings.
 */
export const parseBoostAmountByMethod = (raw: string | null): BoostAmountByMethod => {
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
  return Object.fromEntries(
    Object.entries(parsed)
      .filter(isAmountEntry)
      .map(([key, value]) => [key, parseRememberedBoostAmount(value) ?? BOOST_AMOUNT_DEFAULT])
  );
};

export const serializeBoostAmountByMethod = (amounts: BoostAmountByMethod): string =>
  JSON.stringify(amounts);

/** The stored amount for this rail and method, or `1` when nothing valid is stored. */
export const boostAmountForMethod = (
  amounts: BoostAmountByMethod,
  rail: string,
  methodKey: string | null
): string => {
  if (methodKey === null) {
    return BOOST_AMOUNT_DEFAULT;
  }
  const key = boostAmountStorageKey(rail, methodKey);
  if (key === null || !Object.hasOwn(amounts, key)) {
    return BOOST_AMOUNT_DEFAULT;
  }
  return amounts[key] ?? BOOST_AMOUNT_DEFAULT;
};

/** Returns a new object; never mutates `amounts`. Invalid amounts leave the map unchanged. */
export const withBoostAmountForMethod = (
  amounts: BoostAmountByMethod,
  rail: string,
  methodKey: string,
  amount: string
): BoostAmountByMethod => {
  const key = boostAmountStorageKey(rail, methodKey);
  const parsed = parseRememberedBoostAmount(amount);
  if (key === null || parsed === null) {
    return amounts;
  }
  return { ...amounts, [key]: parsed };
};
