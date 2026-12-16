**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# 30 — Sign-in gate for boost

## Issue

[#786](https://github.com/podverse/podverse/issues/786). The commit subject includes `#786`. This plan is not the NWC work, so it does not cite #770.

## Rows

R18, R22, R27, R28, R29, R30, R31, R32, R33, R51, R93

R18: this prompt stays Cursor Grok 4.7 · extra high. The request's model routing locks the sign-in gate there.

R22, R27, R30: boosting is account tier. Any signed-in account can boost, including a lapsed one. A signed-out Submit is refused.

R28: the refusal body is the existing catalog key `authentication.login_required` ("Log in to use this feature."). No membership wording.

R29: add `boost: 'account'` on `FEATURE_REQUIRED_TIER`. Web reads it through `useMembershipGate().evaluateFeature`. Mobile reads it through `useAccessTier().evaluateFeature`. Both call `evaluateFeatureAccess`. This change does not edit those hooks.

R31: leave `evaluateFeatureAccess`, subscribe, follows, queue, history, Add by RSS, playback position, renewal reminder timing, and membership-feature gate copy alone. Do not look for #787.

R32: do not paste the tier table into this plan or into a comment, and do not anchor the edit to line numbers. #787 edits `accessTier.ts` before this branch rebases.

R33: the payment-method model, adapters, NWC, the agreement, chips, and store notes stay as the other plans specify. This plan does not change when #787 lands.

R51: the login check is a client gate on both surfaces. This plan does not add an API route. The agreement half of R51 is area D.

R93: today a signed-out listener can pay. This gate replaces that payment. Name and message stay locked until sign-in, and a signed-in listener still edits them as today.

## Runs after

none

## Files

packages/helpers/src/lib/accessTier.ts
packages/helpers/src/lib/accessTier.test.ts

This change edits those two files only. `packages/helpers/src/index.ts` already exports `./lib/accessTier.js`. Leave the barrel alone.

Leave these alone: `evaluateFeatureAccess`, `accessTierFromMembership`, `accessTierSatisfies`, `AccessDenialReason`, `FeatureAccess`, `apps/web/src/hooks/useMembershipGate.ts`, `apps/mobile/src/membership/useAccessTier.ts`, boost form files, catalogs, `TermsAcceptanceProvider.tsx`, and `.cursor/rules/mobile-anonymous-vs-account-features.mdc`.

Areas J and K add the call sites named below. They do not edit `accessTier.ts`.

## Tests

Unit tests in `packages/helpers/src/lib/accessTier.test.ts` only. Vitest already loads that file.

One new case inside `describe('evaluateFeatureAccess')`, next to the `seen_state_sync` case:

- `evaluateFeatureAccess('boost', ANONYMOUS)` equals `{ allowed: false, reason: 'needs_account', requiredTier: 'account' }`.
- `evaluateFeatureAccess('boost', ACCOUNT).allowed` is true.
- `evaluateFeatureAccess('boost', LAPSED).allowed` is true.
- `evaluateFeatureAccess('boost', MEMBER).allowed` is true.
- `FEATURE_REQUIRED_TIER.boost` is `'account'`.

Add `'boost'` to the `covered` array in `classifies every declared feature`, beside `'seen_state_sync'`. Leave `ANONYMOUS_FEATURES` and `MEMBERSHIP_FEATURES` without `'boost'`.

No API integration test, Playwright spec, or Maestro flow. Nothing on screen changes until areas J and K call the feature. Those plans cover the form.

## Release scratchpad

Append this entry to `release-notes/scratchpad/feature-boost-payment-methods.md`. Create that file when it is not there. Leave `release-notes/scratchpad/README.md` alone. When the implementation prompt shares a phase with other prompts, put this entry in the final message instead of writing the file.

```markdown
## Boost requires a signed-in account

- Surfaces: web, mobile
- Change: A listener can boost with any signed-in account, including a lapsed one. Submit while signed out shows "Log in to use this feature." and does not pay. The website donate page stays payable without an account. The boost form still opens while signed out, and the name and message stay locked until sign-in.
- Who notices: a listener who tries to boost without an account
- Operator steps: none
```

Areas J and K do not write a second entry for this same login sentence.

## Tier key

`GatedFeature` gains the member `'boost'`. `FEATURE_REQUIRED_TIER` gains `boost: 'account'`.

Place the record entry immediately after the existing account-tier entry `seen_state_sync`, with this comment on the line above the key:

```ts
// Any signed-in account can boost, including a lapsed one.
boost: 'account',
```

After rebase, #787 may have moved other keys. Still add this one key beside whatever account-tier entries are present. If `seen_state_sync` is gone, place `boost` with the remaining `'account'` entries. If `boost` is already `'account'`, leave the value and add the test when it is missing. If `boost` is present at another tier, set it to `'account'`. Do not add a second `boost` key. Do not reorder or rewrite the other keys. Do not copy the rest of the table into the diff as a comment.

`evaluateFeatureAccess` already implements the four results. Do not edit that function.

- Signed out (`accessTierFromMembership` returns `'anonymous'`): `{ allowed: false, reason: 'needs_account', requiredTier: 'account' }`.
- Signed in, not a member, not expired: allowed.
- Signed in, lapsed (`isExpired` and not `isMember`): `accessTierFromMembership` returns `'account'`, which satisfies `'account'`, so allowed.
- Signed in with a valid membership, including Trial: allowed, because membership rank satisfies account.

That is the whole product rule. A free account and a lapsed account are the same tier here. Do not add a special case for how the account became free.

This assignment is an intentional divergence from the default test in `mobile-anonymous-vs-account-features` (a capability with no Podverse server write stays available while signed out). The operator set boost to account tier. Leave that rule file alone. Do not change `boost` back to `'anonymous'` or `'membership'` to match the rule.

## Call sites for areas J and K

This change does not edit these files. Areas J and K add the calls. The behavior below is fixed.

The gate stops creator-boost payment. It does not stop opening the form, connecting a wallet, or the website donate page.

Leave these openers alone. Do not call `evaluateFeature('boost')` in them:

- Web: `BoostButton`, `HeaderButtons` (`setModalBoost`), `AddByRSSPodcastHeader` `handleBoostClick`, `AddByRSSAlbumHeader`, `AddByRSSArtistHeader`.
- Mobile: `useBoostSheet` `openBoost`, and every screen that calls it. `BoostHeaderAction` stays a plain press wrapper.

Leave connect alone: mobile `send.connect` (`testID="boost-sheet-connect"`) and the website Set up / connect actions the other plans add.

Leave name and message editability alone.

- Web: `BoostFormFields` `nameMessageFieldsDisabled` still includes `!isLoggedIn`. `BoostFormBase` still passes `isLoggedIn={loggedInAccount !== null}`.
- Mobile: `messageEditable` in `useBoostSheetSend` still requires `account !== null`.

The sentence appears only when Submit is refused. Do not put it beside the name or message fields.

### Shared refusal

Both surfaces call `evaluateFeature('boost')` from the hook named below. Pass the literal `'boost'`. Read `.allowed`. Do not switch on `reason`. Do not call `tryHandleMembershipGateError`, `openGate`, `useFeatureGate`, `useAccountGate`, or `GatedFeatureNotice` for this feature. Those paths use `membership.gate.*` copy. `membership.gate.body_needs_account` is a different sentence ("Log in or sign up to use this feature.") and its title is "Account Required". R28 forbids that wording here.

When `.allowed` is false, the body is `authentication.login_required`. The title is the existing login-required title `instructions.login_required` ("Login Required"), which is a title, not the body. The confirm label is `authentication.login`. Confirm opens the existing login UI. There is no membership, Premium, Trial, renew, or buy label.

Keep the boost form mounted. Do not close the web boost modal and do not close the mobile sheet. After login, the same amount is still there, and the name and message unlock through the checks this plan leaves alone.

### Web (area J)

Hooks and components:

- `useMembershipGate` in `apps/web/src/hooks/useMembershipGate.ts` — `evaluateFeature`.
- `useBoostPayments` in `apps/web/src/components/Boost/hooks/useBoostPayments.ts` — `submitBoost` and `sendPayments`. The Submit button in `BoostFormBase` calls `handleSubmitBoost`, which calls `submitBoost`.
- `setModalLoginRequired` from `useModals`, already used by other gates. `ModalLoginRequired` is mounted after `ModalBoost` in `apps/web/src/components/Modals/Modals.tsx`, so the login modal stacks on top of the open boost modal the same way `ModalBoostMintRateLimit` does. Do not edit `Modals.tsx`.

Inside `useBoostPayments`, add:

```ts
const tAuthentication = useTranslations('authentication');
const { evaluateFeature } = useMembershipGate();

const showBoostLoginRequired = (): void => {
  setModalLoginRequired({
    title: null,
    message: tAuthentication('login_required'),
  });
};

const creatorBoostSendDenied = (): boolean => {
  if (boostPaymentScope === 'app_only') {
    return false;
  }
  return !evaluateFeature('boost').allowed;
};
```

`title: null` keeps the modal header on `instructions.login_required`. Omit `actionLabel`, `actionHref`, and `messageNode`, so the button stays `authentication.login` and opens the auth login modal.

Call `creatorBoostSendDenied` in two places:

1. The first lines of `submitBoost`, before `setIsSubmitting(true)`. When it returns true, call `showBoostLoginRequired` and return. Do not start the mint rate-limit request and do not call `sendPayments`.
2. The first statement inside the existing `try` of `sendPayments`, before `shouldSkipLightningForMetaboostPost` and before `ensureWeblnEnabled`. When it returns true, call `showBoostLoginRequired` and return. The existing `finally` still sets `isSubmitting` back to false. Do not mark recipients failed, do not post a MetaBoost message, and do not call the wallet. This includes the local skip path (`shouldSkipLightningForMetaboostPost`).

`boostPaymentScope === 'app_only'` is `BoostAppDonateForm` (`/donate`). That submit stays payable while signed out. Do not key the exception off a missing channel.

`BoostFormBase` Submit button (`onClick={handleSubmitBoost}`, label `misc.submit`): when `boostPaymentScope !== 'app_only'` and `evaluateFeature('boost').allowed` is false, `disabled` is only `isSubmitting`. Otherwise leave `disabled={isSubmitting || totalAmountZeroOrLess}`. A signed-out Submit stays pressable when the amount is zero, so the tap can show the login modal. Do not disable that button because the listener is signed out.

`handleSubmitBoost` stays `submitBoost(false)`. The button does not show the modal itself.

### Mobile (area K)

Hooks and components:

- `useAccessTier` in `apps/mobile/src/membership/useAccessTier.ts` — `evaluateFeature` and `isTierKnown`.
- `submit` in `apps/mobile/src/components/boost/useBoostSheetSend.ts`.
- The Submit action in `apps/mobile/src/components/boost/BoostSheet.tsx`, `testID="boost-sheet-submit"`, whose `onPress` calls `send.submit(activeKey)`.
- `useAuthPrompt` in `apps/mobile/src/auth/AuthPromptContext.tsx` — `onRequestLogin`.
- `ConfirmDialog` in `apps/mobile/src/components/feedback/ConfirmDialog.tsx`, the same component as `testID="boost-not-available"`.

`isTierKnown` is false only while `status === 'authenticated'` and the account snapshot is still null. That listener has tokens. `useAccessTier` documents that this window must not tell them to log in, and `deriveMembershipState(null)` would otherwise look signed out. When `isTierKnown` is false, `submit` continues into the existing payment checks. Do not show the login dialog.

When `isTierKnown` is true and `evaluateFeature('boost').allowed` is false, `submit` shows the dialog and returns.

Order inside `submit`:

1. Keep the `submitBusyRef.current` return first.
2. Then the gate above. On denial, set the dialog visible and return. Do not set `notAvailableVisible`. Do not read `albyPhase`. Do not parse the amount. Do not post.
3. Area D's agreement check runs only after this gate allows, and before the `valueKey !== 'lightning'` branch. This plan does not name that helper.
4. The rest of `submit` stays as it is, including offline, the disconnected-wallet return, the amount check, and the skip path.

Add `loginRequiredVisible` state and `dismissLoginRequired` on the object `useBoostSheetSend` already returns. In the effect that already calls `setNotAvailableVisible(false)` and `setNotice(null)` when the channel or item changes, also call `setLoginRequiredVisible(false)`.

`BoostSheet` renders a second `ConfirmDialog` beside the `boost-not-available` dialog, not inside the sheet scroll view:

- `visible={send.loginRequiredVisible}`
- `title={t('instructions.login_required')}`
- `body={t('authentication.login_required')}`
- `confirmLabel={t('authentication.login')}`
- `cancelLabel={t('misc.close')}`
- `testID="boost-login-required"`
- `confirmTestID="boost-login-required-login"`
- `cancelTestID="boost-login-required-close"`
- Omit `confirmVariant` so the confirm stays the default primary button. Do not pass `success`.
- `onCancel` calls `send.dismissLoginRequired`.
- `onConfirm` calls `send.dismissLoginRequired()` and then `onRequestLogin()` from `useAuthPrompt`. Leave the sheet open. The auth sheet is the root login modal and covers the sheet; dismissing login returns to the same sheet.

Submit stays pressable while the gate denies, including a non-numeric amount and a disconnected wallet. In `BoostSheet`, when `isTierKnown && !evaluateFeature('boost').allowed`, the Submit action's `disabled` is false. Otherwise keep today's expression (`lightningTab` and busy, unparsed amount, or wallet not connected unless `skipsLightningPayment`). The `onPress` still calls `send.submit(activeKey)`. The function is the refusal. The button does not show the dialog itself.

On `useBoostSheetSend`, replace the sentence "A signed-out listener can pay." The replacement states that a signed-out listener does not pay, and that the name and message stay locked until the account snapshot is loaded. Keep the sentence that a signed-in payment carries the field values, including blanks. Do not mention a plan, a step, or an issue number in that comment.

## Out of scope

- Agreement copy, the agreement helper, and any API refusal of MetaBoost. Area D owns those. J and K run that check after this gate allows.
- Chips, connection status, setup screens, and wallet storage.
- Catalog JSON. `authentication.login_required` and `instructions.login_required` already exist. Area L does not add a boost-specific login sentence.
- A server check on the Lightning payment. The wallet pay stays on the device.
- `mobile-anonymous-vs-account-features.mdc` and membership gate copy (`membershipGateCopy.ts`, `membership.gate.body_needs_account`).

## Decisions

- The boost sheet and modal still open while signed out. Submit and the send function stop payment. The alternative was to refuse to open the form from the header boost control. R93 replaces signed-out payment, the name and message stay locked on the open form, and the call sites for this gate are inside the form.
- The website donate form (`BoostAppDonateForm`, `boostPaymentScope === 'app_only'`) does not use this gate. The alternative was to require an account there too, because it shares `submitBoost`. The request and R93 name boosting, and R57 keeps `/donate` as its own website page.
