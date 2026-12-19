export type BoostSetupDraft = {
  amount: string;
  channelId: string;
  itemId: string;
  message: string;
  senderName: string;
};

/**
 * What the channel effect does with a setup draft. A closed sheet keeps the draft.
 * A matching open target applies it. Any other target drops it.
 */
export function boostSheetDraftAction(
  draft: BoostSetupDraft | null,
  channelId: string,
  itemId: string
): 'apply' | 'hold' | 'reset' {
  if (
    draft !== null &&
    channelId !== '' &&
    draft.channelId === channelId &&
    draft.itemId === itemId
  ) {
    return 'apply';
  }
  if (draft !== null && channelId === '') {
    return 'hold';
  }
  return 'reset';
}

export type BoostSheetSubmitStop =
  | 'busy'
  | 'login'
  | 'agreement_wait'
  | 'agreement_required'
  | 'rail_unavailable'
  | 'offline'
  | 'wallet'
  | 'amount'
  | 'no_recipients';

/**
 * The first matching stop wins. Null means the sheet may pay.
 * A listener whose tier is still unknown is not treated as signed out.
 */
export function boostSheetSubmitStop(input: {
  accountReady: boolean;
  agreementAllowed: boolean;
  agreementLoad: 'idle' | 'loading' | 'ready' | 'error';
  agreementVersion: string;
  amountParsed: boolean;
  busy: boolean;
  hasRecipients: boolean;
  loginDenied: boolean;
  offline: boolean;
  railCanPay: boolean;
  /** True when skip-wallet lets Submit proceed without a connected wallet. */
  skipPayment: boolean;
  tierKnown: boolean;
  walletCanPay: boolean;
}): BoostSheetSubmitStop | null {
  if (input.busy) {
    return 'busy';
  }
  if (input.tierKnown && input.loginDenied) {
    return 'login';
  }
  if (
    input.accountReady &&
    (input.agreementLoad === 'idle' ||
      input.agreementLoad === 'loading' ||
      input.agreementVersion === '')
  ) {
    return 'agreement_wait';
  }
  if (
    input.accountReady &&
    input.agreementLoad === 'ready' &&
    input.agreementVersion !== '' &&
    !input.agreementAllowed
  ) {
    return 'agreement_required';
  }
  if (input.accountReady && input.agreementLoad === 'error') {
    return 'agreement_wait';
  }
  if (!input.railCanPay) {
    return 'rail_unavailable';
  }
  if (input.offline) {
    return 'offline';
  }
  if (!input.skipPayment && !input.walletCanPay) {
    return 'wallet';
  }
  if (!input.amountParsed) {
    return 'amount';
  }
  if (!input.hasRecipients) {
    return 'no_recipients';
  }
  return null;
}

export type BoostSheetAgreementPhase = 'hidden' | 'loading' | 'error' | 'prompt' | 'declined';

/** Which agreement surface the sheet shows. The body stays off the sheet until Submit asks for it. */
export function boostSheetAgreementPhase(input: {
  accountReady: boolean;
  awaiting: boolean;
  choice: 'allowed' | 'opted_out' | 'stale_acceptance' | 'undecided' | null;
  load: 'idle' | 'loading' | 'ready' | 'error';
  prompt: boolean;
  version: string;
}): BoostSheetAgreementPhase {
  if (!input.accountReady) {
    return 'hidden';
  }
  if (input.awaiting && (input.load === 'idle' || input.load === 'loading')) {
    return 'loading';
  }
  if (input.awaiting && input.load === 'error') {
    return 'error';
  }
  if (input.prompt && input.version !== '') {
    return 'prompt';
  }
  if (input.choice === 'opted_out' && input.version !== '') {
    return 'declined';
  }
  return 'hidden';
}
