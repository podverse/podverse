**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

## Rows

R1, R2, R3

## Runs after

10, 20, 61

## Files

.agents/skills/entitlement-gating-rollout/SKILL.md

## Tests

No unit test, API integration test, Playwright spec, or Maestro flow. This file is a skill. Do not add a test to prove the sentences.

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Why this skill changes

Step 4 says to enforce a membership-expired guard before capability checks. That order would refuse synced subscribe and the three follows for a lapsed account. The client resolver does not work that way, and the follow routes skip the membership gate on purpose. Fix the skill so the next gate follows that order. Leave the frontmatter, the blank line under it, steps 1–3 and 5, the denial-payload list, and the testing expectations.

## Step 4

Replace "Enforce membership-expired guard before capability checks." with:

Match the two checks that already exist. Do not put a membership-expired guard in front of an account-tier feature.

- Client: `evaluateFeatureAccess` allows the call when the account's tier meets the feature's tier, and it does that before it looks at expiry. An account-tier key (`subscribe_sync`, `follow_person`, `follow_playlist`, `follow_account`, `seen_state_sync`) is allowed for a signed-in account with or without a valid membership. A signed-out caller gets `needs_account`. A membership-tier key returns `membership_expired` when the membership is expired, and `needs_membership` when the signed-in account is not a member. `allowed: true` means the tier passed, not that the request will succeed. Trial still passes a membership-tier key. Directory Add by RSS stays Premium on the server (`allowDirectoryAddByRSS`). A Trial can pass the client check and still get a 403.
- API: `passesAccountGates` still checks membership unless the handler passes `skipMembershipStatus: true`. Follow channel, bulk follow, follow person, follow playlist, and follow account pass true for a session. Membership-tier handlers do not. An API key still enforces membership on every route, including follow.

## Coverage

Replace the Add-by-RSS coverage bullet with:

- Server Add by RSS add, refresh, and the server feed limit stay membership (`skipMembershipStatus: false` on those handlers). A phone parse for an account that cannot save Add by RSS on the server is not this gate. It does not call `add_by_rss_add`.

Leave stats tracking, notification eligibility, management override editing, and web blocked-action UX on the list.

## Out of this plan

Do not edit `accessTier.ts`, `apps/api/src/lib/auth/index.ts`, the feature rule, or the 700 doc. Do not add a fourth tier.
