**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R1, R2, R3, R78, R84

## Runs after

none

## Files

apps/api/src/test/clip.test.ts

## Tests

Update `apps/api/src/test/clip.test.ts`. No controller edits. No Playwright spec or Maestro flow.

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Flags that stay

Do not change `skipMembershipStatus` or `apiKeyAccess` in `apps/api/src/controllers/clip.ts`.

- `createClip` and `updateClip` stay `skipMembershipStatus: false`. That is clip authoring (R84).
- `deleteClip` stays `skipMembershipStatus: true`.
- Reads (`getClipByIdText`, `getClipsPrivate`, the public lists) stay `skipMembershipStatus: true`.

`clip.test.ts` already expects `403` `membership_expired` for create and update. Keep those cases.

## Tests

Add an expired-session delete: the status the member delete case already expects, and the delete service called. Do not add a membership check to delete.
