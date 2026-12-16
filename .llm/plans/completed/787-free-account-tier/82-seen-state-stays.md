**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

## Rows

R1, R2, R3, R18

## Runs after

10, 61

## Files

apps/mobile/src/sync/syncJobs.ts

## Tests

No new test. No API integration test, Playwright spec, or Maestro flow. Seen sync is already account tier, and the seen routes already skip the membership check. This plan does not change a branch.

## Release scratchpad

none

Behavior is unchanged. Seen state already syncs for any signed-in account. This plan states that in a comment. If the scratchpad check refuses the commit because `syncJobs.ts` changed, append only the fenced entry:

```markdown
## Seen state still syncs for a free account

- Surfaces: mobile
- Change: No shipped change. A signed-in account still reconciles seen state with or without a valid membership. Signed out, seen state stays on the phone.
- Who notices: no one
- Operator steps: none
```

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Seen state already syncs for a free account

`seen_state_sync` is already `account` in plan 10. Leave that key. Do not call it from a screen to block `markSeen`.

`channelSeenRepository.markSeen` and `markAllSeen` write on the phone first and do not read membership. Leave them.

`channelSeenRepository.syncWithAccount` pulls and pushes the later timestamp per channel and per Add by RSS feed. Leave that merge. It is how seen state reaches every device.

`createChannelSeenJob` in `apps/mobile/src/sync/syncJobs.ts` runs from `createSubscriptionsCommitJob` and from the empty-account branch of `createAccountRefreshJob`. Neither branch checks `queue_history_sync` or a valid membership. Do not add that check. A signed-in account whose membership has ended still reconciles seen state.

The seen routes in `apps/api/src/controllers/account/accountChannelSeen.ts` already pass `skipMembershipStatus: true`. Do not edit that file.

Replace the comment on `createChannelSeenJob` so a later edit does not treat seen state as membership. State that any signed-in account reconciles seen state, with or without a valid membership, and that a signed-out phone keeps its local timestamps and has no account to reconcile with. Do not mention a plan or a row.

## Out of this plan

Do not edit `channelSeenRepository.ts`, `accessTier.ts`, string catalogs, or the subscribe screens. Do not change when the job is enqueued.
