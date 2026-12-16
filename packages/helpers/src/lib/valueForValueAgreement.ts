export type ValueForValueAgreementDecision = {
  value_for_value_accepted?: boolean | null;
  value_for_value_agreement_version?: string | null;
};

export const VALUE_FOR_VALUE_AGREEMENT_VERSION_MAX_LENGTH = 64;

export const VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE = 'value_for_value_agreement_required';

export type ValueForValueAgreementChoice =
  'allowed' | 'opted_out' | 'stale_acceptance' | 'undecided';

/**
 * A payment may proceed only when the listener accepted the loaded agreement version.
 * An empty current version means the agreement id has not loaded.
 */
export function isValueForValueAgreementAllowed(
  decision: ValueForValueAgreementDecision | null | undefined,
  currentVersion: string
): boolean {
  if (currentVersion === '') {
    return false;
  }
  if (decision === null || decision === undefined) {
    return false;
  }
  if (decision.value_for_value_accepted !== true) {
    return false;
  }
  return decision.value_for_value_agreement_version === currentVersion;
}

export function isValueForValueAgreementPromptRequired(
  decision: ValueForValueAgreementDecision | null | undefined,
  currentVersion: string
): boolean {
  if (decision === null || decision === undefined) {
    return true;
  }
  if (
    decision.value_for_value_accepted === null ||
    decision.value_for_value_accepted === undefined
  ) {
    return true;
  }
  if (decision.value_for_value_accepted === false) {
    return false;
  }
  return decision.value_for_value_agreement_version !== currentVersion;
}

export function getValueForValueAgreementChoice(
  decision: ValueForValueAgreementDecision | null | undefined,
  currentVersion: string
): ValueForValueAgreementChoice {
  if (isValueForValueAgreementAllowed(decision, currentVersion)) {
    return 'allowed';
  }
  if (decision !== null && decision !== undefined && decision.value_for_value_accepted === false) {
    return 'opted_out';
  }
  if (decision !== null && decision !== undefined && decision.value_for_value_accepted === true) {
    return 'stale_acceptance';
  }
  return 'undecided';
}

/**
 * Launch asks again only when the choice is a stale Yes and the agreement version has loaded.
 */
export function isValueForValueAgreementRestateRequired(
  decision: ValueForValueAgreementDecision | null | undefined,
  currentVersion: string
): boolean {
  if (currentVersion === '') {
    return false;
  }
  return getValueForValueAgreementChoice(decision, currentVersion) === 'stale_acceptance';
}
