import type { TasteProfileConsentDecision } from '@podverse/helpers';
import { isTasteProfileConsentPromptRequired } from '@podverse/helpers';
import type { ValueForValueAgreementDecision } from '@podverse/helpers/boostsAgreement';

export type AccountConsentPhase =
  | 'account-access'
  | 'none'
  | 'resolving'
  | 'taste-profile-consent'
  | 'terms'
  | 'value-for-value-agreement';

export type AccountConsentPhaseInput = {
  accountPresent: boolean;
  authenticated: boolean;
  decision: TasteProfileConsentDecision | null;
  /**
   * A consent screen was already on screen this session. A cold start must not hold a
   * spinner while an agreement loads.
   */
  presentedConsent: boolean;
  showAccountAccess: boolean;
  /** Agreement fetch failed while a prior Yes might be stale. */
  tasteProfileAgreementLoadFailed: boolean;
  tasteProfileAgreementVersion: string;
  termsOutstanding: boolean;
  /** Terms document loaded, or the load failed. Unknown status must not ask for consent. */
  termsStatusKnown: boolean;
  valueForValueDecision: ValueForValueAgreementDecision | null;
  valueForValueAgreementVersion: string;
  valueForValueAgreementLoadFailed: boolean;
  /** False skips the Value for Value restate for this build. */
  valueForValueEnabled: boolean;
};

/**
 * One full-screen consent surface. Terms, then Taste Profile. A Boosts agreement is a
 * screen the listener opens, so a stale Yes does not replace the app.
 */
export function resolveAccountConsentPhase(input: AccountConsentPhaseInput): AccountConsentPhase {
  if (!input.authenticated || !input.accountPresent || !input.termsStatusKnown) {
    return 'none';
  }
  if (input.termsOutstanding && input.showAccountAccess) {
    return 'account-access';
  }
  if (input.termsOutstanding) {
    return 'terms';
  }

  const accepted = input.decision?.listen_stats_accepted;
  // An empty version must not be treated as "already current": any stored version
  // differs from '', which would look like a fresh acceptance.
  if (input.tasteProfileAgreementVersion === '') {
    if (accepted === false) {
      return 'none';
    }
    if (accepted === true) {
      if (!input.presentedConsent) {
        return 'none';
      }
      if (input.tasteProfileAgreementLoadFailed) {
        return 'taste-profile-consent';
      }
      return 'resolving';
    }
    return 'taste-profile-consent';
  }

  if (isTasteProfileConsentPromptRequired(input.decision, input.tasteProfileAgreementVersion)) {
    return 'taste-profile-consent';
  }

  return 'none';
}
