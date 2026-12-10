/**
 * Local-only switch for recording a MetaBoost boost without a Lightning wallet.
 * A production build ignores the flag even when the value is `true`.
 */
export const isLocalBoostPaymentSkipped = (
  nodeEnv: string | undefined,
  flag: string | null | undefined
): boolean => nodeEnv !== 'production' && flag === 'true';

/**
 * True when this submit would have posted a MetaBoost message after the largest
 * split succeeded, and the local switch is already on.
 */
export const shouldSkipLightningForMetaboostPost = (input: {
  paymentSkipped: boolean;
  shouldPost: boolean;
  hasMetaBoostTarget: boolean;
  senderGuid: string | null;
}): boolean =>
  input.paymentSkipped &&
  input.shouldPost &&
  input.hasMetaBoostTarget &&
  input.senderGuid !== null &&
  input.senderGuid.trim() !== '';

/** Sats typed in the form, as millisatoshis for the MetaBoost message. */
export const localBoostSkipTotalMsat = (totalSats: number): number | null => {
  if (!Number.isFinite(totalSats) || totalSats <= 0) {
    return null;
  }
  const msat = Math.round(totalSats * 1000);
  return msat > 0 ? msat : null;
};
