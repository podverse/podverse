import { getBoostPaymentMethod } from './boostPaymentMethods.js';
import {
  isKnownBoostRailKey,
  KNOWN_BOOST_RAIL_KEYS,
  type KnownBoostRailKey,
} from './boostRails.js';

/**
 * Unset, empty, and every value other than `0` leave the rail on.
 * `0` turns that rail off for this app.
 */
export const isBoostSupportFlagOn = (flag: string | null | undefined): boolean =>
  flag?.trim() !== '0';

export type BoostRailSupport = Record<KnownBoostRailKey, boolean>;

export const boostRailSupportFromFlags = (flags: {
  lightning?: string | null;
  paypal_send?: string | null;
  patreon_send?: string | null;
  buymeacoffee_send?: string | null;
}): BoostRailSupport => ({
  lightning: isBoostSupportFlagOn(flags.lightning),
  paypal_send: isBoostSupportFlagOn(flags.paypal_send),
  patreon_send: isBoostSupportFlagOn(flags.patreon_send),
  buymeacoffee_send: isBoostSupportFlagOn(flags.buymeacoffee_send),
});

export const isBoostRailSupported = (rail: string, support: BoostRailSupport): boolean => {
  if (!isKnownBoostRailKey(rail)) {
    return false;
  }
  return support[rail];
};

/** Value for Value is on when at least one known Boost rail is on. */
export const anyBoostRailSupported = (support: BoostRailSupport): boolean =>
  KNOWN_BOOST_RAIL_KEYS.some((rail) => support[rail]);

/** A payment method is available when the rail it pays on is on. */
export const isBoostPaymentMethodRailSupported = (
  methodKey: string,
  support: BoostRailSupport
): boolean => {
  const method = getBoostPaymentMethod(methodKey);
  if (method === null) {
    return false;
  }
  return isBoostRailSupported(method.rail, support);
};

/**
 * Preview stays locked until the selected method can pay.
 * skip-wallet leaves the fields editable so a simulated boost can be tested without a wallet.
 * require-wallet keeps the same lock as a real payment.
 */
export const boostFormPreviewLocked = (input: {
  walletOptional: boolean;
  railSupported: boolean;
  canPay: boolean;
}): boolean => {
  if (input.walletOptional) {
    return false;
  }
  if (!input.railSupported) {
    return true;
  }
  return !input.canPay;
};
