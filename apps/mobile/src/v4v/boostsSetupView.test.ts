import { describe, expect, it } from 'vitest';

import { boostsSetupView } from './boostsSetupView';

const signedInReady = {
  v4vEnabled: true,
  signedIn: true,
  accountReady: true,
  agreementLoad: 'ready' as const,
  version: '1',
  choice: 'allowed' as const,
  reviewing: false,
};

describe('boostsSetupView', () => {
  it('hides the list when the build leaves Value for Value unset', () => {
    expect(
      boostsSetupView({
        ...signedInReady,
        v4vEnabled: false,
        signedIn: false,
      })
    ).toBe('build_unavailable');
  });

  it('shows sign-in to a signed-out listener', () => {
    expect(
      boostsSetupView({
        ...signedInReady,
        signedIn: false,
        accountReady: false,
        choice: 'undecided',
      })
    ).toBe('sign_in');
  });

  it('waits while the account snapshot is still loading', () => {
    expect(
      boostsSetupView({
        ...signedInReady,
        accountReady: false,
      })
    ).toBe('loading');
  });

  it('shows wallets while the agreement request has not started', () => {
    expect(
      boostsSetupView({
        ...signedInReady,
        agreementLoad: 'idle',
      })
    ).toBe('wallets');
  });

  it('shows wallets while the agreement request is in flight', () => {
    expect(
      boostsSetupView({
        ...signedInReady,
        agreementLoad: 'loading',
      })
    ).toBe('wallets');
  });

  it('shows wallets when the agreement request fails', () => {
    expect(
      boostsSetupView({
        ...signedInReady,
        agreementLoad: 'error',
      })
    ).toBe('wallets');
  });

  it('shows wallets when the agreement version is empty', () => {
    expect(
      boostsSetupView({
        ...signedInReady,
        version: '',
      })
    ).toBe('wallets');
  });

  it('shows wallets while the listener is reviewing', () => {
    expect(
      boostsSetupView({
        ...signedInReady,
        reviewing: true,
        choice: 'undecided',
      })
    ).toBe('wallets');
  });

  it('shows wallets when the listener has not answered', () => {
    expect(
      boostsSetupView({
        ...signedInReady,
        choice: 'undecided',
      })
    ).toBe('wallets');
  });

  it('shows wallets when an earlier Yes is stale', () => {
    expect(
      boostsSetupView({
        ...signedInReady,
        choice: 'stale_acceptance',
      })
    ).toBe('wallets');
  });

  it('shows wallets when no choice has been read', () => {
    expect(
      boostsSetupView({
        ...signedInReady,
        choice: null,
      })
    ).toBe('wallets');
  });

  it('shows wallets after a current Yes', () => {
    expect(boostsSetupView(signedInReady)).toBe('wallets');
  });

  it('shows wallets after a No', () => {
    expect(
      boostsSetupView({
        ...signedInReady,
        choice: 'opted_out',
      })
    ).toBe('wallets');
  });

  it('shows sign-in to a signed-out listener even when review and the load failed', () => {
    expect(
      boostsSetupView({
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
      boostsSetupView({
        ...signedInReady,
        version: '',
        choice: 'stale_acceptance',
        reviewing: true,
      })
    ).toBe('wallets');
  });

  it('hides the list for a signed-in listener when the build leaves Value for Value unset', () => {
    expect(
      boostsSetupView({
        ...signedInReady,
        v4vEnabled: false,
      })
    ).toBe('build_unavailable');
  });

  it('shows wallets when a current Yes is opened for review', () => {
    expect(
      boostsSetupView({
        ...signedInReady,
        reviewing: true,
      })
    ).toBe('wallets');
  });

  it('shows wallets when a No is not being reviewed', () => {
    expect(
      boostsSetupView({
        ...signedInReady,
        choice: 'opted_out',
        reviewing: false,
      })
    ).toBe('wallets');
  });
});
