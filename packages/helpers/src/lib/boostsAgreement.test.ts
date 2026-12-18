import { describe, expect, it } from 'vitest';

import {
  getValueForValueAgreementChoice,
  isBoostsAgreementAcceptReady,
  isValueForValueAgreementAllowed,
  isValueForValueAgreementPromptRequired,
  isValueForValueAgreementRestateRequired,
  splitBoostsAgreementMarkdown,
  VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE,
  VALUE_FOR_VALUE_AGREEMENT_VERSION_MAX_LENGTH,
} from './boostsAgreement.js';

const current = '2026-12-14';

describe('isValueForValueAgreementAllowed', () => {
  it('is false when there is no decision', () => {
    expect(isValueForValueAgreementAllowed(null, current)).toBe(false);
    expect(isValueForValueAgreementAllowed(undefined, current)).toBe(false);
    expect(isValueForValueAgreementAllowed({}, current)).toBe(false);
    expect(
      isValueForValueAgreementAllowed(
        { value_for_value_accepted: null, value_for_value_agreement_version: null },
        current
      )
    ).toBe(false);
  });

  it('is false when the user declined', () => {
    expect(
      isValueForValueAgreementAllowed(
        { value_for_value_accepted: false, value_for_value_agreement_version: current },
        current
      )
    ).toBe(false);
  });

  it('is false when the accepted version is stale', () => {
    expect(
      isValueForValueAgreementAllowed(
        { value_for_value_accepted: true, value_for_value_agreement_version: '2026-01-01' },
        current
      )
    ).toBe(false);
    expect(
      isValueForValueAgreementAllowed(
        { value_for_value_accepted: true, value_for_value_agreement_version: '' },
        current
      )
    ).toBe(false);
  });

  it('is false when the agreement version has not loaded', () => {
    expect(
      isValueForValueAgreementAllowed(
        { value_for_value_accepted: true, value_for_value_agreement_version: current },
        ''
      )
    ).toBe(false);
    expect(
      isValueForValueAgreementAllowed(
        { value_for_value_accepted: true, value_for_value_agreement_version: '' },
        ''
      )
    ).toBe(false);
  });

  it('is true only for accept of the current version', () => {
    expect(
      isValueForValueAgreementAllowed(
        { value_for_value_accepted: true, value_for_value_agreement_version: current },
        current
      )
    ).toBe(true);
  });
});

describe('isValueForValueAgreementPromptRequired', () => {
  it('is required when never decided', () => {
    expect(isValueForValueAgreementPromptRequired(null, current)).toBe(true);
    expect(isValueForValueAgreementPromptRequired(undefined, current)).toBe(true);
    expect(isValueForValueAgreementPromptRequired({}, current)).toBe(true);
    expect(
      isValueForValueAgreementPromptRequired(
        { value_for_value_accepted: null, value_for_value_agreement_version: null },
        current
      )
    ).toBe(true);
  });

  it('is required when an accepted user is on a stale version', () => {
    expect(
      isValueForValueAgreementPromptRequired(
        { value_for_value_accepted: true, value_for_value_agreement_version: '2026-01-01' },
        current
      )
    ).toBe(true);
    expect(
      isValueForValueAgreementPromptRequired(
        { value_for_value_accepted: true, value_for_value_agreement_version: '' },
        current
      )
    ).toBe(true);
    expect(
      isValueForValueAgreementPromptRequired(
        { value_for_value_accepted: true, value_for_value_agreement_version: '2026-01-01' },
        ''
      )
    ).toBe(true);
  });

  it('is not required after a decline, even if the version changed', () => {
    expect(
      isValueForValueAgreementPromptRequired(
        { value_for_value_accepted: false, value_for_value_agreement_version: '2026-01-01' },
        current
      )
    ).toBe(false);
  });

  it('is not required after accept of the current version', () => {
    expect(
      isValueForValueAgreementPromptRequired(
        { value_for_value_accepted: true, value_for_value_agreement_version: current },
        current
      )
    ).toBe(false);
    expect(
      isValueForValueAgreementPromptRequired(
        { value_for_value_accepted: true, value_for_value_agreement_version: '' },
        ''
      )
    ).toBe(false);
  });
});

describe('getValueForValueAgreementChoice', () => {
  it('is undecided until the account records yes or no', () => {
    expect(getValueForValueAgreementChoice(null, current)).toBe('undecided');
    expect(getValueForValueAgreementChoice(undefined, current)).toBe('undecided');
    expect(getValueForValueAgreementChoice({}, current)).toBe('undecided');
    expect(
      getValueForValueAgreementChoice(
        { value_for_value_accepted: null, value_for_value_agreement_version: null },
        current
      )
    ).toBe('undecided');
  });

  it('is opted out after a decline', () => {
    expect(
      getValueForValueAgreementChoice(
        { value_for_value_accepted: false, value_for_value_agreement_version: '2026-01-01' },
        current
      )
    ).toBe('opted_out');
  });

  it('is a stale acceptance when yes is not the loaded version', () => {
    expect(
      getValueForValueAgreementChoice(
        { value_for_value_accepted: true, value_for_value_agreement_version: '2026-01-01' },
        current
      )
    ).toBe('stale_acceptance');
    expect(
      getValueForValueAgreementChoice(
        { value_for_value_accepted: true, value_for_value_agreement_version: current },
        ''
      )
    ).toBe('stale_acceptance');
    expect(
      getValueForValueAgreementChoice(
        { value_for_value_accepted: true, value_for_value_agreement_version: '' },
        ''
      )
    ).toBe('stale_acceptance');
  });

  it('is allowed only for yes on the current version', () => {
    expect(
      getValueForValueAgreementChoice(
        { value_for_value_accepted: true, value_for_value_agreement_version: current },
        current
      )
    ).toBe('allowed');
  });
});

describe('isValueForValueAgreementRestateRequired', () => {
  it('is true only for a stale yes after the version has loaded', () => {
    expect(
      isValueForValueAgreementRestateRequired(
        { value_for_value_accepted: true, value_for_value_agreement_version: '2026-01-01' },
        current
      )
    ).toBe(true);
  });

  it('is false for undecided, a no, and a current yes', () => {
    expect(isValueForValueAgreementRestateRequired(null, current)).toBe(false);
    expect(isValueForValueAgreementRestateRequired(undefined, current)).toBe(false);
    expect(isValueForValueAgreementRestateRequired({}, current)).toBe(false);
    expect(
      isValueForValueAgreementRestateRequired(
        { value_for_value_accepted: false, value_for_value_agreement_version: '2026-01-01' },
        current
      )
    ).toBe(false);
    expect(
      isValueForValueAgreementRestateRequired(
        { value_for_value_accepted: true, value_for_value_agreement_version: current },
        current
      )
    ).toBe(false);
  });

  it('is false while the agreement version has not loaded', () => {
    expect(
      isValueForValueAgreementRestateRequired(
        { value_for_value_accepted: true, value_for_value_agreement_version: '2026-01-01' },
        ''
      )
    ).toBe(false);
  });
});

describe('value for value agreement constants', () => {
  it('names the version length and the required code', () => {
    expect(VALUE_FOR_VALUE_AGREEMENT_VERSION_MAX_LENGTH).toBe(64);
    expect(VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE).toBe('boosts_agreement_required');
  });
});

describe('splitBoostsAgreementMarkdown', () => {
  it('splits the first heading as how it works and the second as terms', () => {
    expect(
      splitBoostsAgreementMarkdown(
        [
          '# How it works',
          '',
          'A short summary.',
          '',
          '# Terms and Conditions',
          '',
          'The terms.',
        ].join('\n')
      )
    ).toEqual({
      howItWorks: 'A short summary.',
      terms: 'The terms.',
    });
  });

  it('returns null when a section is missing', () => {
    expect(splitBoostsAgreementMarkdown('# How it works\n\nOnly this.')).toBeNull();
    expect(splitBoostsAgreementMarkdown('No headings.')).toBeNull();
  });
});

describe('isBoostsAgreementAcceptReady', () => {
  const sections = { howItWorks: 'Summary.', terms: 'Terms.' };

  it('stays off until the checkbox is checked', () => {
    expect(isBoostsAgreementAcceptReady({ checkboxChecked: false, sections })).toBe(false);
  });

  it('stays off when the agreement sections did not load', () => {
    expect(isBoostsAgreementAcceptReady({ checkboxChecked: true, sections: null })).toBe(false);
  });

  it('is ready when the checkbox is checked and both sections loaded', () => {
    expect(isBoostsAgreementAcceptReady({ checkboxChecked: true, sections })).toBe(true);
  });
});
