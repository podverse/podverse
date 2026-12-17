import { describe, expect, it } from 'vitest';

import type { AccountConsentPhaseInput } from './accountConsentPhase';
import { resolveAccountConsentPhase } from './accountConsentPhase';

const ready: AccountConsentPhaseInput = {
  accountPresent: true,
  authenticated: true,
  decision: {
    listen_stats_accepted: null,
    listen_stats_agreement_version: null,
  },
  presentedConsent: false,
  showAccountAccess: false,
  tasteProfileAgreementLoadFailed: false,
  tasteProfileAgreementVersion: '',
  termsOutstanding: false,
  termsStatusKnown: true,
  valueForValueDecision: {
    value_for_value_accepted: null,
    value_for_value_agreement_version: null,
  },
  valueForValueAgreementVersion: '',
  valueForValueAgreementLoadFailed: false,
  valueForValueEnabled: true,
};

describe('resolveAccountConsentPhase', () => {
  it('stays hidden until the account and terms status are known', () => {
    expect(resolveAccountConsentPhase({ ...ready, authenticated: false })).toBe('none');
    expect(resolveAccountConsentPhase({ ...ready, accountPresent: false })).toBe('none');
    expect(resolveAccountConsentPhase({ ...ready, termsStatusKnown: false })).toBe('none');
  });

  it('shows terms before Taste Profile consent, and account access only from that gate', () => {
    expect(resolveAccountConsentPhase({ ...ready, termsOutstanding: true })).toBe('terms');
    expect(
      resolveAccountConsentPhase({
        ...ready,
        showAccountAccess: true,
        termsOutstanding: true,
      })
    ).toBe('account-access');
    expect(resolveAccountConsentPhase({ ...ready, showAccountAccess: true })).toBe(
      'taste-profile-consent'
    );
  });

  it('asks for Taste Profile consent as soon as terms are clear and the listener has not decided', () => {
    expect(resolveAccountConsentPhase(ready)).toBe('taste-profile-consent');
    expect(resolveAccountConsentPhase({ ...ready, decision: null })).toBe('taste-profile-consent');
    expect(
      resolveAccountConsentPhase({
        ...ready,
        decision: {
          listen_stats_accepted: null,
          listen_stats_agreement_version: null,
        },
        tasteProfileAgreementVersion: '2026-10-15',
      })
    ).toBe('taste-profile-consent');
  });

  it('does not ask again after a No, even before the agreement version loads', () => {
    expect(
      resolveAccountConsentPhase({
        ...ready,
        decision: {
          listen_stats_accepted: false,
          listen_stats_agreement_version: null,
        },
      })
    ).toBe('none');
    expect(
      resolveAccountConsentPhase({
        ...ready,
        decision: {
          listen_stats_accepted: false,
          listen_stats_agreement_version: '2025-01-01',
        },
        tasteProfileAgreementVersion: '2026-10-15',
      })
    ).toBe('none');
  });

  it('holds the modal after terms when a prior Yes might be stale', () => {
    const priorYes: AccountConsentPhaseInput = {
      ...ready,
      decision: {
        listen_stats_accepted: true,
        listen_stats_agreement_version: '2025-01-01',
      },
      presentedConsent: true,
    };
    expect(resolveAccountConsentPhase(priorYes)).toBe('resolving');
    expect(resolveAccountConsentPhase({ ...priorYes, tasteProfileAgreementLoadFailed: true })).toBe(
      'taste-profile-consent'
    );
    expect(
      resolveAccountConsentPhase({
        ...priorYes,
        tasteProfileAgreementVersion: '2026-10-15',
      })
    ).toBe('taste-profile-consent');
    expect(
      resolveAccountConsentPhase({
        ...priorYes,
        decision: {
          listen_stats_accepted: true,
          listen_stats_agreement_version: '2026-10-15',
        },
        tasteProfileAgreementVersion: '2026-10-15',
      })
    ).toBe('none');
  });

  it('does not flash a spinner on a cold start that already accepted the current version', () => {
    expect(
      resolveAccountConsentPhase({
        ...ready,
        decision: {
          listen_stats_accepted: true,
          listen_stats_agreement_version: '2026-10-15',
        },
        presentedConsent: false,
      })
    ).toBe('none');
    expect(
      resolveAccountConsentPhase({
        ...ready,
        decision: {
          listen_stats_accepted: true,
          listen_stats_agreement_version: '2025-01-01',
        },
        tasteProfileAgreementVersion: '2026-10-15',
        presentedConsent: false,
      })
    ).toBe('taste-profile-consent');
  });

  it('still asks for Taste Profile when Value for Value Yes is stale', () => {
    expect(
      resolveAccountConsentPhase({
        ...ready,
        valueForValueAgreementVersion: '2026-12-14',
        valueForValueDecision: {
          value_for_value_accepted: true,
          value_for_value_agreement_version: '2026-01-01',
        },
      })
    ).toBe('taste-profile-consent');
  });

  it('still shows terms when Value for Value Yes is stale', () => {
    expect(
      resolveAccountConsentPhase({
        ...ready,
        termsOutstanding: true,
        valueForValueAgreementVersion: '2026-12-14',
        valueForValueDecision: {
          value_for_value_accepted: true,
          value_for_value_agreement_version: '2026-01-01',
        },
      })
    ).toBe('terms');
  });

  it('does not ask for Value for Value when Taste Profile is current and the choice is undecided or No', () => {
    const tasteProfileCurrent = {
      decision: {
        listen_stats_accepted: true,
        listen_stats_agreement_version: '2026-10-15',
      },
      tasteProfileAgreementVersion: '2026-10-15',
    };
    expect(
      resolveAccountConsentPhase({
        ...ready,
        ...tasteProfileCurrent,
        valueForValueAgreementVersion: '2026-12-14',
      })
    ).toBe('none');
    expect(
      resolveAccountConsentPhase({
        ...ready,
        decision: {
          listen_stats_accepted: false,
          listen_stats_agreement_version: '2025-01-01',
        },
        tasteProfileAgreementVersion: '2026-10-15',
        valueForValueAgreementVersion: '2026-12-14',
        valueForValueDecision: {
          value_for_value_accepted: false,
          value_for_value_agreement_version: '2026-01-01',
        },
      })
    ).toBe('none');
    expect(
      resolveAccountConsentPhase({
        ...ready,
        ...tasteProfileCurrent,
        valueForValueAgreementVersion: '2026-12-14',
        valueForValueDecision: {
          value_for_value_accepted: true,
          value_for_value_agreement_version: '2026-12-14',
        },
      })
    ).toBe('none');
    expect(
      resolveAccountConsentPhase({
        ...ready,
        ...tasteProfileCurrent,
        valueForValueDecision: null,
        valueForValueAgreementVersion: '2026-12-14',
      })
    ).toBe('none');
  });

  it('restates a stale Value for Value Yes after Taste Profile is current', () => {
    const tasteProfileCurrent = {
      decision: {
        listen_stats_accepted: true,
        listen_stats_agreement_version: '2026-10-15',
      },
      tasteProfileAgreementVersion: '2026-10-15',
    };
    const staleYes = {
      ...ready,
      ...tasteProfileCurrent,
      valueForValueDecision: {
        value_for_value_accepted: true,
        value_for_value_agreement_version: '2026-01-01',
      },
    };
    expect(
      resolveAccountConsentPhase({
        ...staleYes,
        valueForValueAgreementVersion: '2026-12-14',
      })
    ).toBe('value-for-value-agreement');
    expect(
      resolveAccountConsentPhase({
        ...staleYes,
        presentedConsent: false,
        valueForValueAgreementVersion: '',
      })
    ).toBe('none');
    expect(
      resolveAccountConsentPhase({
        ...staleYes,
        presentedConsent: true,
        valueForValueAgreementLoadFailed: false,
        valueForValueAgreementVersion: '',
      })
    ).toBe('resolving');
    expect(
      resolveAccountConsentPhase({
        ...staleYes,
        presentedConsent: true,
        valueForValueAgreementLoadFailed: true,
        valueForValueAgreementVersion: '',
      })
    ).toBe('value-for-value-agreement');
  });

  it('skips a stale Value for Value Yes when the build leaves Value for Value off', () => {
    expect(
      resolveAccountConsentPhase({
        ...ready,
        decision: {
          listen_stats_accepted: true,
          listen_stats_agreement_version: '2026-10-15',
        },
        tasteProfileAgreementVersion: '2026-10-15',
        valueForValueAgreementVersion: '2026-12-14',
        valueForValueDecision: {
          value_for_value_accepted: true,
          value_for_value_agreement_version: '2026-01-01',
        },
        valueForValueEnabled: false,
      })
    ).toBe('none');
  });
});
