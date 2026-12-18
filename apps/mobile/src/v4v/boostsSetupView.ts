export type ValueForValueSetupView =
  'build_unavailable' | 'loading' | 'load_error' | 'agreement' | 'sign_in' | 'wallets';

export function boostsSetupView(input: {
  v4vEnabled: boolean;
  signedIn: boolean;
  accountReady: boolean;
  agreementLoad: 'idle' | 'loading' | 'ready' | 'error';
  version: string;
  choice: 'allowed' | 'opted_out' | 'stale_acceptance' | 'undecided' | null;
  reviewing: boolean;
}): ValueForValueSetupView {
  if (!input.v4vEnabled) {
    return 'build_unavailable';
  }
  if (!input.signedIn) {
    return 'sign_in';
  }
  if (!input.accountReady) {
    return 'loading';
  }
  if (input.agreementLoad === 'idle' || input.agreementLoad === 'loading') {
    return 'loading';
  }
  if (input.agreementLoad === 'error' || input.version === '') {
    return 'load_error';
  }
  if (input.choice === 'allowed' && !input.reviewing) {
    return 'wallets';
  }
  return 'agreement';
}
