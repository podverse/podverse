export type ValueForValueAgreementDecision = {
  value_for_value_accepted?: boolean | null;
  value_for_value_agreement_version?: string | null;
};

export const VALUE_FOR_VALUE_AGREEMENT_VERSION_MAX_LENGTH = 64;

export const VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE = 'boosts_agreement_required';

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

export type BoostsAgreementSections = {
  howItWorks: string;
  terms: string;
};

/**
 * The Boosts agreement is two `#` sections, in order: How it works, then Terms and Conditions.
 * Heading text is localized, so the split uses order. Accordion titles come from the catalog.
 */
export function splitBoostsAgreementMarkdown(markdown: string): BoostsAgreementSections | null {
  const normalized = markdown.replace(/\r\n/g, '\n').trim();
  const matches = [...normalized.matchAll(/^# .+$/gm)];
  if (matches.length < 2) {
    return null;
  }
  const first = matches[0];
  const second = matches[1];
  if (first === undefined || second === undefined) {
    return null;
  }
  if (first.index === undefined || second.index === undefined) {
    return null;
  }
  const howItWorks = normalized.slice(first.index + first[0].length, second.index).trim();
  const terms = normalized.slice(second.index + second[0].length).trim();
  if (howItWorks === '' || terms === '') {
    return null;
  }
  return { howItWorks, terms };
}

/**
 * I Agree stays off until the listener checks the terms box and both agreement sections loaded.
 */
export function isBoostsAgreementAcceptReady(input: {
  checkboxChecked: boolean;
  sections: BoostsAgreementSections | null;
}): boolean {
  return input.checkboxChecked && input.sections !== null;
}
