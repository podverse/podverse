import { getErrorCode, getErrorResponseBodyCode } from '@podverse/helpers/error';

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export const billingErrorCode = (error: unknown): string | null =>
  getErrorResponseBodyCode(error) ?? getErrorCode(error) ?? null;

/**
 * StoreKit Ask to Buy and Play pending leave the transaction unfinished. A second
 * request while one is already running is `purchase-in-progress`: the first purchase
 * continues, and this request is not a failure of it.
 */
export const isWaitingStoreError = (error: unknown): boolean => {
  const code = billingErrorCode(error);
  return (
    code === 'pending' ||
    code === 'deferred-payment' ||
    code === 'purchase-in-progress' ||
    code === 'E_PENDING' ||
    code === 'E_DEFERRED_PAYMENT'
  );
};

export const isCancelledStoreError = (error: unknown): boolean => {
  const code = billingErrorCode(error);
  return code === 'user-cancelled' || code === 'E_USER_CANCELLED' || code === 'E_USER_CANCELED';
};

/**
 * Play returns one of these when the same prepaid product is still owned. A top-up is a new
 * purchase token; this error means the store did not start one, so the caller restores once.
 */
const ALREADY_OWNED_STORE_CODES = new Set([
  '7',
  'already-owned',
  'E_ALREADY_OWNED',
  'E_ITEM_ALREADY_OWNED',
  'ITEM_ALREADY_OWNED',
]);

export const isAlreadyOwnedStoreError = (error: unknown): boolean => {
  const code = billingErrorCode(error);
  return code !== null && ALREADY_OWNED_STORE_CODES.has(code);
};
