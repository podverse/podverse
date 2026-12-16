---
name: entitlement-gating-rollout
description: Roll out trust/entitlement gating from schema to runtime safely. Use when replacing coarse membership checks with capability-based gates.
---

# Entitlement Gating Rollout

Use this skill when moving from schema foundations to real feature gating.

## Rollout order

1. Create a centralized entitlement resolver.
2. Define env-configurable trust-tier defaults.
3. Apply per-account override precedence on top of tier defaults.
4. Match the two checks that already exist. Do not put a membership-expired guard in front of an account-tier feature.

   - Client: `evaluateFeatureAccess` allows the call when the account's tier meets the feature's tier, and it does that before it looks at expiry. An account-tier key (`subscribe_sync`, `follow_person`, `follow_playlist`, `follow_account`, `seen_state_sync`) is allowed for a signed-in account with or without a valid membership. A signed-out caller gets `needs_account`. A membership-tier key returns `membership_expired` when the membership is expired, and `needs_membership` when the signed-in account is not a member. `allowed: true` means the tier passed, not that the request will succeed. Trial still passes a membership-tier key. Directory Add by RSS stays Premium on the server (`allowDirectoryAddByRSS`). A Trial can pass the client check and still get a 403.
   - API: `passesAccountGates` still checks membership unless the handler passes `skipMembershipStatus: true`. Follow channel, bulk follow, follow person, follow playlist, and follow account pass true for a session. Membership-tier handlers do not. An API key still enforces membership on every route, including follow.

5. Replace coarse flags (for example free-trial checks) with capability checks.

## Contract requirements

- Return stable denial payloads from API:
  - `code`
  - `i18nKey`
  - optional `renewPath`
- Keep denial semantics non-alarming for expired memberships.
- Use one shared mapping from entitlement outcomes to API error contracts.

## Coverage areas

- Server Add by RSS add, refresh, and the server feed limit stay membership (`skipMembershipStatus: false` on those handlers). A phone parse for an account that cannot save Add by RSS on the server is not this gate. It does not call `add_by_rss_add`.
- Stats tracking eligibility
- Notification eligibility
- Management override editing paths
- Web blocked-action UX

## Testing expectations

- Integration tests for capability allow/deny paths.
- Integration tests for per-user override precedence.
- E2E for blocked action messages, renew navigation, and admin overrides.
