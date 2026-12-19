/**
 * Local-only developer modes for recording a boost without sending Lightning.
 * A production build ignores the flag.
 *
 * Empty, unset, and unknown values keep real wallet payments.
 * `require-wallet` still needs a connected wallet, then simulates the payment.
 * `skip-wallet` lets a simulated boost go through without a wallet.
 * `true` is an alias of `skip-wallet`.
 */
export type LocalBoostDeveloperMode = 'off' | 'require-wallet' | 'skip-wallet';

export const parseLocalBoostDeveloperMode = (
  nodeEnv: string | undefined,
  flag: string | null | undefined
): LocalBoostDeveloperMode => {
  if (nodeEnv === 'production') {
    return 'off';
  }
  const value = flag?.trim() ?? '';
  if (value === 'require-wallet') {
    return 'require-wallet';
  }
  if (value === 'skip-wallet' || value === 'true') {
    return 'skip-wallet';
  }
  return 'off';
};

/** True when a local developer mode is on, so Submit must not send sats. */
export const isLocalBoostPaymentSkipped = (
  nodeEnv: string | undefined,
  flag: string | null | undefined
): boolean => parseLocalBoostDeveloperMode(nodeEnv, flag) !== 'off';

/** True when Submit may proceed without a connected wallet. */
export const localBoostWalletOptional = (mode: LocalBoostDeveloperMode): boolean =>
  mode === 'skip-wallet';

/** Catalog key suffix under `value.payment_methods` for the yellow developer notice. */
export const localBoostDeveloperNoticeKey = (
  mode: LocalBoostDeveloperMode
): 'developer_skip_require_wallet' | 'developer_skip_skip_wallet' | null => {
  switch (mode) {
    case 'require-wallet':
      return 'developer_skip_require_wallet';
    case 'skip-wallet':
      return 'developer_skip_skip_wallet';
    case 'off':
      return null;
  }
};

/**
 * True when this submit must not open a wallet.
 * Either developer mode skips Lightning, including a show with no MetaBoost URL.
 */
export const shouldSkipLightningPayment = (paymentSkipped: boolean): boolean => paymentSkipped;

/** Sats typed in the form, as millisatoshis for the MetaBoost message. */
export const localBoostSkipTotalMsat = (totalSats: number): number | null => {
  if (!Number.isFinite(totalSats) || totalSats <= 0) {
    return null;
  }
  const msat = Math.round(totalSats * 1000);
  return msat > 0 ? msat : null;
};
