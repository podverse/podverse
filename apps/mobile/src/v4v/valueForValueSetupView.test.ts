import { describe, expect, it } from 'vitest';

import { valueForValueSetupView } from './valueForValueSetupView';

const signedInReady = {
  v4vEnabled: true,
  signedIn: true,
  accountReady: true,
  agreementLoad: 'ready' as const,
  version: '1',
  choice: 'allowed' as const,
  reviewing: false,
};

describe('valueForValueSetupView', () => {
  it('hides the list when the build leaves Value for Value unset', () => {
    expect(
      valueForValueSetupView({
        ...signedInReady,
        v4vEnabled: false,
        signedIn: false,
      })
    ).toBe('build_unavailable');
  });

  it('shows sign-in to a signed-out listener', () => {
    expect(
      valueForValueSetupView({
        ...signedInReady,
        signedIn: false,
        accountReady: false,
        choice: 'undecided',
      })
    ).toBe('sign_in');
  });

  it('waits while the account snapshot is still loading', () => {
    expect(
      valueForValueSetupView({
        ...signedInReady,
        accountReady: false,
      })
    ).toBe('loading');
  });

  it('waits while the agreement request has not started', () => {
    expect(
      valueForValueSetupView({
        ...signedInReady,
        agreementLoad: 'idle',
      })
    ).toBe('loading');
  });

  it('waits while the agreement request is in flight', () => {
    expect(
      valueForValueSetupView({
        ...signedInReady,
        agreementLoad: 'loading',
      })
    ).toBe('loading');
  });

  it('shows a retry when the agreement request fails', () => {
    expect(
      valueForValueSetupView({
        ...signedInReady,
        agreementLoad: 'error',
      })
    ).toBe('load_error');
  });

  it('shows wallets when the agreement version is empty', () => {
    expect(
      valueForValueSetupView({
        ...signedInReady,
        version: '',
      })
    ).toBe('wallets');
  });

  it('shows the agreement while the listener is reviewing', () => {
    expect(
      valueForValueSetupView({
        ...signedInReady,
        reviewing: true,
        choice: 'undecided',
      })
    ).toBe('agreement');
  });

  it('shows the agreement when the listener has not answered', () => {
    expect(
      valueForValueSetupView({
        ...signedInReady,
        choice: 'undecided',
      })
    ).toBe('agreement');
  });

  it('shows the agreement when an earlier Yes is stale', () => {
    expect(
      valueForValueSetupView({
        ...signedInReady,
        choice: 'stale_acceptance',
      })
    ).toBe('agreement');
  });

  it('shows the agreement when no choice has been read', () => {
    expect(
      valueForValueSetupView({
        ...signedInReady,
        choice: null,
      })
    ).toBe('agreement');
  });

  it('shows wallets after a current Yes', () => {
    expect(valueForValueSetupView(signedInReady)).toBe('wallets');
  });

  it('shows wallets after a No', () => {
    expect(
      valueForValueSetupView({
        ...signedInReady,
        choice: 'opted_out',
      })
    ).toBe('wallets');
  });

  it('shows sign-in to a signed-out listener even when review and the load failed', () => {
    expect(
      valueForValueSetupView({
        ...signedInReady,
        signedIn: false,
        accountReady: false,
        agreementLoad: 'error',
        reviewing: true,
      })
    ).toBe('sign_in');
  });

  it('shows wallets for an empty version even when review and a stale Yes are set', () => {
    expect(
      valueForValueSetupView({
        ...signedInReady,
        version: '',
        choice: 'stale_acceptance',
        reviewing: true,
      })
    ).toBe('wallets');
  });

  it('hides the list for a signed-in listener when the build leaves Value for Value unset', () => {
    expect(
      valueForValueSetupView({
        ...signedInReady,
        v4vEnabled: false,
      })
    ).toBe('build_unavailable');
  });

  it('shows the agreement when a current Yes is opened for review', () => {
    expect(
      valueForValueSetupView({
        ...signedInReady,
        reviewing: true,
      })
    ).toBe('agreement');
  });

  it('shows wallets when a No is not being reviewed', () => {
    expect(
      valueForValueSetupView({
        ...signedInReady,
        choice: 'opted_out',
        reviewing: false,
      })
    ).toBe('wallets');
  });
});
