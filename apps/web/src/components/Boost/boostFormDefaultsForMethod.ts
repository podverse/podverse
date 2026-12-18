import type {
  BoostFormDefaultsByValueKey,
  BoostFormDefaultsForValueKey,
  BoostFormMethodAmounts,
} from '../../utils/localSettings/localSettings';

export const DEFAULT_BOOST_CREATOR_AMOUNT = 1;
export const DEFAULT_BOOST_APP_AMOUNT = 0;

export type BoostFormDefaultsView = {
  totalAmountToCreator: number;
  totalAmountToApp: number;
  yourName: string;
};

const isFiniteAmount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const methodAmounts = (
  entry: BoostFormDefaultsForValueKey,
  methodKey: string
): BoostFormMethodAmounts | null => {
  const stored = entry.amountsByMethod?.[methodKey];
  if (stored === undefined) {
    return null;
  }
  if (!isFiniteAmount(stored.totalAmountToCreator) || !isFiniteAmount(stored.totalAmountToApp)) {
    return null;
  }
  return stored;
};

const hasAnyMethodAmounts = (entry: BoostFormDefaultsForValueKey): boolean => {
  const stored = entry.amountsByMethod;
  return stored !== undefined && Object.keys(stored).length > 0;
};

/**
 * Amounts for the selected payment method. A cookie that still has only the rail amounts is read
 * until that method writes its own. After any method has its own amounts, a method with nothing
 * stored starts at the form defaults.
 */
export const readBoostFormDefaultsForMethod = (
  defaults: BoostFormDefaultsByValueKey,
  formKey: string | null,
  methodKey: string | null,
  fallbackCreator: number = DEFAULT_BOOST_CREATOR_AMOUNT,
  fallbackApp: number = DEFAULT_BOOST_APP_AMOUNT
): BoostFormDefaultsView => {
  if (formKey === null || formKey === '') {
    return {
      totalAmountToCreator: fallbackCreator,
      totalAmountToApp: fallbackApp,
      yourName: '',
    };
  }
  const entry = defaults[formKey];
  if (entry === undefined) {
    return {
      totalAmountToCreator: fallbackCreator,
      totalAmountToApp: fallbackApp,
      yourName: '',
    };
  }
  const yourName = typeof entry.yourName === 'string' ? entry.yourName : '';
  if (methodKey !== null && methodKey !== '') {
    const stored = methodAmounts(entry, methodKey);
    if (stored !== null) {
      return {
        totalAmountToCreator: stored.totalAmountToCreator,
        totalAmountToApp: stored.totalAmountToApp,
        yourName,
      };
    }
    if (hasAnyMethodAmounts(entry)) {
      return {
        totalAmountToCreator: fallbackCreator,
        totalAmountToApp: fallbackApp,
        yourName,
      };
    }
  }
  return {
    totalAmountToCreator: isFiniteAmount(entry.totalAmountToCreator)
      ? entry.totalAmountToCreator
      : fallbackCreator,
    totalAmountToApp: isFiniteAmount(entry.totalAmountToApp) ? entry.totalAmountToApp : fallbackApp,
    yourName,
  };
};

/** Writes the name on the rail entry and the amounts on that payment method. */
export const withBoostFormDefaultsForMethod = (
  previous: BoostFormDefaultsByValueKey,
  formKey: string,
  methodKey: string | null,
  next: BoostFormDefaultsView
): BoostFormDefaultsByValueKey => {
  const current = previous[formKey];
  const amountsByMethod = { ...(current?.amountsByMethod ?? {}) };
  if (methodKey !== null && methodKey !== '') {
    amountsByMethod[methodKey] = {
      totalAmountToCreator: next.totalAmountToCreator,
      totalAmountToApp: next.totalAmountToApp,
    };
  }
  return {
    ...previous,
    [formKey]: {
      totalAmountToCreator: next.totalAmountToCreator,
      totalAmountToApp: next.totalAmountToApp,
      yourName: next.yourName,
      ...(Object.keys(amountsByMethod).length > 0 ? { amountsByMethod } : {}),
    },
  };
};

export const boostFormDefaultsLoadKey = (
  formKey: string | null,
  methodKey: string | null
): string => `${formKey ?? ''}:${methodKey ?? ''}`;
