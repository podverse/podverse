**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 41 — Value for Value agreement helper

## Issue

[#786](https://github.com/podverse/podverse/issues/786). The commit subject includes `#786`. This plan is not the NWC work, so it does not cite #770.

## Rows

R18: this prompt stays Cursor Grok 4.7 · high. The helper follows `tasteProfileConsent.ts`. It does not add a table or a migration.

R25: the decision functions follow `packages/helpers/src/lib/tasteProfileConsent.ts`. Launch screens do not call the Taste Profile prompt predicate. They call the restate predicate below.

R31: leave `evaluateFeatureAccess`, subscribe, follows, queue, history, Add by RSS, playback position, renewal reminder timing, and membership-feature gate copy alone. Do not look for #787.

R33: the payment-method model, the sign-in gate, NWC, chips, and store notes stay as the other plans specify. This plan does not change when #787 lands.

R37: `isValueForValueAgreementPromptRequired` keeps the Taste Profile table, including a No that stays quiet when the version changes. Screens in this area do not call it. Launch calls `isValueForValueAgreementRestateRequired`. A form that is about to pay calls `isValueForValueAgreementAllowed`.

R39: a missing `value_for_value_accepted` is the same as null. An old phone snapshot that lacks the keys is undecided. There is no SQLite migration.

## Runs after

none

## Files

- `packages/helpers/src/lib/valueForValueAgreement.ts`
- `packages/helpers/src/lib/valueForValueAgreement.test.ts`
- `packages/helpers/src/index.ts`
- `packages/helpers/package.json`

This change adds one export line in `packages/helpers/src/index.ts`, directly after `export * from './lib/tasteProfileConsent.js';`:

```ts
export * from './lib/valueForValueAgreement.js';
```

Leave every other line in that barrel. No later area adds a helpers export.

In `packages/helpers/package.json`, add a subpath beside `./popularityListen`:

```json
"./valueForValueAgreement": {
  "types": "./dist/lib/valueForValueAgreement.d.ts",
  "default": "./dist/lib/valueForValueAgreement.js"
}
```

Mobile imports the functions from `@podverse/helpers/valueForValueAgreement`. A value import of this module from `@podverse/helpers` in mobile is out of scope. Web may import from `@podverse/helpers`.

Leave `accessTier.ts`, catalogs, boost forms, wallet storage, and `TermsAcceptanceProvider.tsx` alone.

## Tests

Unit tests in `packages/helpers/src/lib/valueForValueAgreement.test.ts`. Vitest already loads that package. Copy the case shape from `tasteProfileConsent.test.ts` and add the restate cases. No API integration test, Playwright spec, or Maestro flow.

Use version `2026-12-14` as the current version in the tests, and `2026-01-01` as an older stored version.

`isValueForValueAgreementAllowed` is true only when `currentVersion !== ''`, `value_for_value_accepted === true`, and `value_for_value_agreement_version === currentVersion`. It is false for null, undefined, a missing `value_for_value_accepted`, a No, a stale Yes, and `currentVersion === ''`.

`isValueForValueAgreementPromptRequired` matches the Taste Profile table:

- null, undefined, or `value_for_value_accepted` null or undefined: true
- `value_for_value_accepted === false`: false, including when the stored version differs from the current version
- `value_for_value_accepted === true` and the stored version differs from the current version: true
- `value_for_value_accepted === true` and the stored version equals the current version: false

`getValueForValueAgreementChoice` returns `allowed`, `opted_out`, `stale_acceptance`, or `undecided`, in that order: allowed first, then a No, then a Yes that is not allowed, otherwise undecided.

`isValueForValueAgreementRestateRequired` is true only when `currentVersion !== ''` and the choice is `stale_acceptance`. It is false for undecided, a No, a current Yes, and `currentVersion === ''` (including a prior Yes whose stored version is `2026-01-01` while the current version is still `''`).

`VALUE_FOR_VALUE_AGREEMENT_VERSION_MAX_LENGTH` is `64`. `VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE` is `value_for_value_agreement_required`.

## Release scratchpad

none

## Decision functions

```ts
export type ValueForValueAgreementDecision = {
  value_for_value_accepted?: boolean | null;
  value_for_value_agreement_version?: string | null;
};

export const VALUE_FOR_VALUE_AGREEMENT_VERSION_MAX_LENGTH = 64;

export const VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE = 'value_for_value_agreement_required';

export type ValueForValueAgreementChoice =
  | 'allowed'
  | 'opted_out'
  | 'stale_acceptance'
  | 'undecided';
```

`isValueForValueAgreementAllowed` returns false when `currentVersion === ''`. An empty version means the agreement id has not loaded. A payment must not proceed on it, and a stored Yes of `''` must not count as current.

`getValueForValueAgreementChoice` calls `isValueForValueAgreementAllowed` first. A Yes that is not allowed is `stale_acceptance`, including while `currentVersion` is still `''`. Callers that paint a launch screen use `isValueForValueAgreementRestateRequired`, which stays false until `currentVersion` is non-empty. Callers that are about to pay use `isValueForValueAgreementAllowed`.

`isValueForValueAgreementPromptRequired` is the R37 table. Tests call it. `accountConsentPhase.ts`, `AppChrome.tsx`, and the boost forms do not.

There is no opt-out helper. A No does not delete rows and does not need a confirm.

## Who calls which function

| Caller | Function | Result |
| --- | --- | --- |
| Mobile phase and website `AppChrome` | `isValueForValueAgreementRestateRequired` | The launch screen shows only a stale Yes, and only after the version has loaded. |
| Boost form, before payment | `isValueForValueAgreementAllowed` | Undecided, No, and stale Yes do not pay. |
| Tests | `isValueForValueAgreementPromptRequired` | Locks the Taste Profile table. |

Areas J and K import `isValueForValueAgreementAllowed` and `VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE`. They do not edit this file. When their version string is still `''`, they wait. They do not treat that moment as a No, and they do not open the agreement UI until the version is non-empty and `isValueForValueAgreementAllowed` is false.
