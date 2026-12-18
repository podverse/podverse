import type { ValueForValueAgreementChoice } from '@podverse/helpers/boostsAgreement';

export type NwcConnectGateView = 'loading' | 'agreement' | 'setup' | 'disconnect';

/**
 * A deep link to the Lightning Wallet screen may disconnect a saved wallet.
 * A new connect waits for a current Boosts agreement Yes.
 */
export function nwcConnectGateView(input: {
  agreementReady: boolean;
  choice: ValueForValueAgreementChoice | null;
  connected: boolean;
}): NwcConnectGateView {
  if (input.connected) {
    return 'disconnect';
  }
  if (!input.agreementReady || input.choice === null) {
    return 'loading';
  }
  if (input.choice === 'allowed') {
    return 'setup';
  }
  return 'agreement';
}
