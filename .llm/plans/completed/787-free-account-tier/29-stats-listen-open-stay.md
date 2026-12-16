**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R1, R2, R3, R82

## Runs after

none

## Files

apps/api/src/test/stats.track.test.ts

## Tests

`apps/api/src/test/stats.track.test.ts` already locks listen and open. Keep those cases. No controller edits. No Playwright spec or Maestro flow.

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Flags that stay

Do not change `apps/api/src/controllers/stats/statsListen.ts` or `statsOpen.ts`.

Both stay `skipMembershipStatus: false` with `requiredCapability: ACCOUNT_ENTITLEMENT_CAPABILITY.trackStats`.

`statsListen` keeps `allowTrialWithoutCapability: true`. A Trial account can store a listen for its own profile and still fails `membershipCountsTowardPopularity` unless it is Premium with `trackStats`. Do not remove `allowTrialWithoutCapability`. Do not let an expired account reach `recordListen` or the open writer. `passesAccountGates` already returns `membership_expired` before the trial exception, because the exception runs only after `hasValidMembership`.

`accountTasteProfile.ts` stays `skipMembershipStatus: true` on both handlers. The taste profile stays readable. Do not require membership to read it.

## Tests

Keep these cases in `stats.track.test.ts`:

- Expired membership on listen and on open: `403` `membership_expired`, writer not called.
- Premium without `trackStats` on open: `403` `feature_not_available_for_account_type`.
- Trial open, even with `trackStats` on: `403` `feature_not_available_for_account_type`.

If the expired listen case is missing, add it next to the expired open case. Do not change the controller.
