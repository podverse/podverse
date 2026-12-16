**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 44 — Value for Value agreement on mobile

## Issue

[#786](https://github.com/podverse/podverse/issues/786). The commit subject includes `#786`. This plan is not the NWC work, so it does not cite #770.

## Rows

R18: this prompt stays Cursor Grok 4.7 · high. It extends the existing consent phase. It does not add a table.

R23, R51: after site terms and Taste Profile, a stale Yes shows this agreement inside the same root modal. Undecided and No do not take over the app. They accept when they enable the feature or submit a boost. Those form gates are areas J and K.

R25: the phase follows `accountConsentPhase.ts`. The body follows `TasteProfileAgreementBody` without the opt-out confirm. `dateLabel` is null, so the version id is not shown.

R31: leave the #787 surface alone. Do not look for #787. Do not edit `accessTier.ts`.

R33: this plan does not change when #787 lands.

R39: pass the settings object through. A missing `value_for_value_accepted` is undecided. Do not add a SQLite migration.

R40: the GET and PATCH use the session helpers from plan 42. They do not send an API key.

## Runs after

42

Plan 42 adds the request methods, the DTO, and the version on the agreement payload. Plan 41 is already before plan 42, so the helper is on the branch.

## Files

- `apps/mobile/src/terms/accountConsentPhase.ts`
- `apps/mobile/src/terms/accountConsentPhase.test.ts`
- `apps/mobile/src/terms/TermsAcceptanceProvider.tsx`
- `apps/mobile/src/terms/ValueForValueAgreementBody.tsx`
- `apps/mobile/src/auth/syncAccountPrefs.ts`

`TermsAcceptanceProvider.tsx` is large. Grep `taste-profile-consent`, `setPresentedConsent`, and `reqLegalTasteProfileAgreement`, then read those windows. Do not rewrite the terms or Taste Profile branches.

Leave `BoostSheet.tsx`, `useBoostSheet.tsx`, catalogs, `navigation/index.tsx`, and the Maestro yaml files unchanged. Do not present this modal from the boost sheet. That sheet can sit over the full player, and a root modal over that card wedges Android. Areas J and K render the agreement on the form.

Import `isValueForValueAgreementRestateRequired` from `@podverse/helpers/valueForValueAgreement`. Keep the existing Taste Profile import from `@podverse/helpers`. Do not add a value import of this module from the helpers barrel. `import type` of `DTOValueForValueAgreement` from `@podverse/helpers` is fine.

## Tests

Unit tests in `accountConsentPhase.test.ts` only. No Maestro flow. The existing terms and Taste Profile flows stay as they are: an undecided Value for Value row does not take the modal.

Extend `ready` with:

```ts
valueForValueDecision: {
  value_for_value_accepted: null,
  value_for_value_agreement_version: null,
},
valueForValueAgreementVersion: '',
valueForValueAgreementLoadFailed: false,
```

Existing expects stay. Taste Profile still returns before this block. Add:

- Taste Profile undecided, and a stale Value for Value Yes, still returns `taste-profile-consent`.
- Terms outstanding, and a stale Value for Value Yes, still returns `terms`.
- Taste Profile already current, Value for Value undecided, version `2026-12-14`: `none`.
- Taste Profile already a No, Value for Value a No on an older version, version `2026-12-14`: `none`.
- Taste Profile already current, Value for Value Yes on `2026-12-14`: `none`.
- Taste Profile already current, Value for Value Yes on `2026-01-01`, version `2026-12-14`: `value-for-value-agreement`.
- That stale Yes with version `''` and `presentedConsent: false`: `none`.
- That stale Yes with version `''`, `presentedConsent: true`, load not failed: `resolving`.
- That stale Yes with version `''`, `presentedConsent: true`, load failed: `value-for-value-agreement`.
- `valueForValueDecision: null` and Taste Profile already current: `none`.

## Release scratchpad

Append this entry to `release-notes/scratchpad/feature-boost-payment-methods.md`. Create that file when it is not there. Leave `release-notes/scratchpad/README.md` alone. When the implementation prompt shares a phase with other prompts, put this entry in the final message instead of writing the file.

```markdown
## Value for Value agreement after sign-in on mobile

- Surfaces: mobile
- Change: After site terms and Taste Profile, a listener who already accepted an older Value for Value agreement sees the current one and answers Yes or No before the app continues. A listener who has never answered, or who answered No, continues into the app and accepts when they enable the feature or submit a boost.
- Who notices: a listener on mobile whose earlier Yes is out of date
- Operator steps: none
```

Area C already has the login sentence. Do not write a second entry for it.

## Phase

Add `'value-for-value-agreement'` to `AccountConsentPhase`. Add to the input:

```ts
valueForValueDecision: ValueForValueAgreementDecision | null;
valueForValueAgreementVersion: string;
valueForValueAgreementLoadFailed: boolean;
```

After the Taste Profile block returns, run this block. If Taste Profile returns a phase, return it and do not look at Value for Value.

```ts
const accepted = input.valueForValueDecision?.value_for_value_accepted;
if (input.valueForValueAgreementVersion === '') {
  if (accepted === true && input.presentedConsent && input.valueForValueAgreementLoadFailed) {
    return 'value-for-value-agreement';
  }
  if (accepted === true && input.presentedConsent) {
    return 'resolving';
  }
  return 'none';
}
if (
  isValueForValueAgreementRestateRequired(
    input.valueForValueDecision,
    input.valueForValueAgreementVersion
  )
) {
  return 'value-for-value-agreement';
}
return 'none';
```

An empty version on a cold start (`presentedConsent` false) returns `none`, including a prior Yes. The modal appears after the GET returns a version and the Yes is stale. That avoids a spinner over the whole app while the file loads. When a consent screen is already up, a prior Yes stays on `resolving` until the version arrives, so the modal does not dismiss and present again.

`shouldBlockAccountSync` stays the site-terms check. This phase does not park account sync. `consentSettled` stays `phase === 'none'`, so the sign-in push prompt waits while this phase is up.

## Provider

Set `presentedConsent` when the phase is `terms`, `account-access`, `taste-profile-consent`, or `value-for-value-agreement`.

Load the agreement in parallel with the Taste Profile load, under the same auth and `blockSync` guards. Store the payload and `data.version`. On failure, set `valueForValueAgreementLoadFailed` and `errors.generic`. On success, clear both. On sign-out, clear this state in the same place Taste Profile state is cleared.

`recordValueForValueAgreementChoice` in `syncAccountPrefs.ts` calls `reqAccountSettingsValueForValueAgreementUpdate` and then `updateAccountWithServerResponse`. It does not catch. The listen-stats sync swallows errors. This function does not.

The decision handler reuses `decidingRef`. A second tap does nothing while a request is in flight. Yes returns without sending when the agreement payload is null. No sends. A thrown error sets `errors.generic` and leaves the phase up.

`consentTestId` returns `value-for-value-agreement-prompt` for the new phase. The switch is exhaustive, so this case is required.

Render `ValueForValueAgreementBody` when `contentPhase === 'value-for-value-agreement'`, before the resolving branch. Title `value_for_value_agreement.title` with `accessibilityRole="header"`. Announce that title in the existing phase-change effect, beside the Taste Profile title.

The body copies `TasteProfileAgreementBody` with `dateLabel={null}` and these keys and test IDs:

- yes: `value_for_value_agreement.yes`, test ID `value-for-value-agreement-yes`
- no: `value_for_value_agreement.no`, test ID `value-for-value-agreement-no`
- accordion: `value_for_value_agreement.how_it_works`, test ID `value-for-value-agreement-full-agreement`

Pass `version={agreement?.version ?? null}` so the accordion can open, and keep `dateLabel` null so the id is not shown. There is no opt-out confirm and no call to `isTasteProfileConsentOptOutDestructive`.

Catalog keys for area L, English:

- `value_for_value_agreement.title` = `Value for Value`
- `value_for_value_agreement.yes` = `Yes`
- `value_for_value_agreement.no` = `No`
- `value_for_value_agreement.how_it_works` = `How It Works`

Load and save failures reuse `errors.generic`. The resolving announce reuses `misc.loading`. This plan does not edit catalog JSON.

`app_only` is the website donate page. This phase does not read `boostPaymentScope`. Areas J and K skip the agreement when the scope is `app_only`.
