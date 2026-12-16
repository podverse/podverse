**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 45 — Value for Value agreement on the website

## Issue

[#786](https://github.com/podverse/podverse/issues/786). The commit subject includes `#786`. This plan is not the NWC work, so it does not cite #770.

## Rows

R18: this prompt stays Cursor Grok 4.7 · high. It follows `TasteProfileAgreementGate` and does not add a table.

R23, R25, R51: after the disclaimer, site terms, and Taste Profile, a signed-in listener whose earlier Yes is stale sees this agreement instead of the site. Undecided and No are not stopped here. They accept on the boost form, which is area J. The summary file list names the mobile phase. This plan is the website counterpart of that phase.

R31: leave the #787 surface alone. Do not look for #787. Do not edit `accessTier.ts`.

R33: this plan does not change when #787 lands.

## Runs after

42, 43

Plan 42 adds the requests, the public version, and `config.public.legal.valueForValueAgreement.version`. Plan 43 adds the Markdown the gate loads. Plan 41 is already before plan 42.

## Files

- `apps/web/src/lib/valueForValueAgreementRequired.ts`
- `apps/web/src/components/Legal/ValueForValueAgreementGate.tsx`
- `apps/web/src/components/App/AppChrome.tsx`
- `tools/web/seed-e2e.mjs`
- `apps/web/e2e/helpers/legalConsent.ts`
- `apps/web/e2e/value-for-value-agreement.spec.ts`
- `makefiles/local/e2e-spec-order-web.txt`

`tools/web/seed-e2e.mjs` is large. Grep `E2E_TASTE_PROFILE_CONSENT_STALE_EMAIL` and read that account block. Copy that block for the two new accounts. Do not read the whole file. Do not add the new columns to the existing `account_settings` inserts. Those inserts omit the columns, and the columns are nullable, so those accounts stay undecided.

Leave boost form files, catalogs, and `apps/web/src/app/taste-profile/page.tsx` alone. Do not add a `/value-for-value` route.

Import `isValueForValueAgreementRestateRequired` from `@podverse/helpers`.

## Tests

One Playwright spec, `apps/web/e2e/value-for-value-agreement.spec.ts`. The implementer runs it with the repo's web e2e make target. This plan does not run it.

The agreement is account-tier. `skipMembershipStatus` is already on the PATCH. One signed-in stale account is enough. Do not add a trial-versus-premium matrix.

Put the spec in `makefiles/local/e2e-spec-order-web.txt` immediately after `apps/web/e2e/settings-account-change-password.spec.ts`.

Use `capturePageLoad` and `actionAndCapture` from `apps/web/e2e/helpers/stepScreenshots.ts`. Use `expectCenteredOrScrollsFromTop` from `apps/web/e2e/helpers/centeredScrollFrame.ts`. Login through `POST http://localhost:4030/api/v2/auth/login` the way `taste-profile-consent.spec.ts` does, with `withCookieWriteIntent`. Read the decision from `GET http://localhost:4030/api/v2/auth/me`.

Password for the new accounts is `Test!1Aa`.

Tests, one outcome each:

- Signed out, `goto('/')`: the main named `Value for Value` is not visible.
- Signed in as `e2e-taste-profile@example.com`: that main is not visible. That account's Taste Profile Yes is current, and its Value for Value columns stay null.
- Signed in as `e2e-v4v-agree-stale-yes@example.com`: the main is visible, `expectCenteredOrScrollsFromTop` passes, the screen does not show `2026-12-14`, and `capturePageLoad` records it. This test does not click.
- The same Yes account, in the same serial describe, after the layout test: click the button named `Yes`, the main is gone, `actionAndCapture` records the site, and `/auth/me` has `value_for_value_accepted === true` and `value_for_value_agreement_version === '2026-12-14'`.
- Signed in as `e2e-v4v-agree-stale-no@example.com`: the main is visible, no dialog is visible, click the button named `No`, the main is gone, `actionAndCapture` records the site, and `/auth/me` has `value_for_value_accepted === false`.

The Yes tests share one account, so that describe is `mode: 'serial'` and the layout test is first.

## Release scratchpad

Append this entry to `release-notes/scratchpad/feature-boost-payment-methods.md`. Create that file when it is not there. Leave `release-notes/scratchpad/README.md` alone. When the implementation prompt shares a phase with other prompts, put this entry in the final message instead of writing the file.

```markdown
## Value for Value agreement after sign-in on the website

- Surfaces: web
- Change: After the disclaimer, site terms, and Taste Profile, a signed-in listener whose earlier Yes is out of date sees the current Value for Value agreement and answers before the site continues. A listener who has never answered, or who answered No, is not stopped on this screen.
- Who notices: a signed-in listener on the website whose earlier Yes is out of date
- Operator steps: none
```

Area C already has the login sentence. Do not write a second entry for it.

## Gate

`isValueForValueAgreementRestateRequiredForAccount` matches `tasteProfileConsentRequired.ts`: a null account returns false. Otherwise call `isValueForValueAgreementRestateRequired` with `account.account_settings` and the version.

In `AppChrome`, leave the embed return first so embeds stay chromeless. After `showTasteProfileConsent`, add `showValueForValueAgreement` when the disclaimer is hidden, terms are hidden, Taste Profile is hidden, and `isValueForValueAgreementRestateRequiredForAccount(loggedInAccount, config.public.legal.valueForValueAgreement.version)` is true. Return `<ValueForValueAgreementGate />` before the normal chrome.

`ValueForValueAgreementGate` copies `TasteProfileAgreementGate` with these differences:

- `useTranslations('value_for_value_agreement')` for `title`, `yes`, `no`, `how_it_works`, `load_error`, `error`, and `retry`
- `reqLegalValueForValueAgreement` and `reqAccountSettingsValueForValueAgreementUpdate`
- `dateLabel={null}`
- `testId="value-for-value-agreement"`
- Yes stays disabled until the Markdown has loaded
- No calls the update immediately
- no import of `ModalTasteProfileConsentOptOut` and no `isTasteProfileConsentOptOutDestructive`
- a failed save calls `showToast(t('error'), 'error')` and leaves the screen up
- optional `onDecided`, called after a successful update, so area G can mount this gate

`AgreementScreen` already exposes the title as the main label and as the `h1`. This plan does not change that component.

Catalog keys for area L, English, beside the mobile keys from plan 44:

- `value_for_value_agreement.load_error` = `Could not load the agreement. Try again.`
- `value_for_value_agreement.error` = `Could not save your choice. Try again.`
- `value_for_value_agreement.retry` = `Try Again`

This plan does not edit catalog JSON. Buttons and the title are title case. The two error strings are sentences.

The website donate page (`boostPaymentScope === 'app_only'`) does not mount this gate. Area J skips the agreement for that scope. This gate does not read the scope.

## Seed

Add the emails to `tools/web/seed-e2e.mjs` and to `apps/web/e2e/helpers/legalConsent.ts`:

- `e2e-v4v-agree-stale-yes@example.com`
- `e2e-v4v-agree-stale-no@example.com`

Password `Test!1Aa`, the same hash the Taste Profile stale account uses. `id_text` is `crypto.randomBytes(8).toString('hex').slice(0, 15)` for each account. Copy the sibling's `account`, `account_credentials`, `account_membership_status`, `billing_membership_grant` (`trial`), and `account_terms_acceptance` with `E2E_CONFIGURED_TERMS_VERSION`.

`account_settings` for both:

- `allow_listen_stats` true
- `listen_stats_accepted` true
- `listen_stats_agreement_version` = `E2E_TASTE_PROFILE_AGREEMENT_VERSION` (current, so the Taste Profile gate stays down)
- `listen_stats_decided_at` = `NOW()`
- `value_for_value_accepted` true
- `value_for_value_agreement_version` = `2026-01-01`
- `value_for_value_decided_at` = `NOW()`

`2026-01-01` is older than `2026-12-14`, which plan 42 sets on the API and on `NEXT_PUBLIC_VALUE_FOR_VALUE_AGREEMENT_VERSION`. Log both emails next to the Taste Profile seed logs.
