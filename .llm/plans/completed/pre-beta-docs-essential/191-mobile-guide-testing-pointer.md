**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Point the mobile guide's testing section at the E2E how-to

`## Testing` in `apps/mobile/APPS-MOBILE.md` repeats the terminal matrix that `apps/mobile/e2e/HOW-TO-RUN.md` owns. Keep the tier table. Drop the command blocks. Do not edit HOW-TO-RUN, TEST-ENV, or `apps/mobile/e2e/README.md` (plans 50–52). Do not edit any other section of `APPS-MOBILE.md` (plan 190).

## Rows

R7, R18, R19, R20, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

190

## Files

- `apps/mobile/APPS-MOBILE.md`

## Tests

none

## Release scratchpad

none

## Issue

none

This set does not change behavior. Do not open a GitHub issue.

## What stays

Keep the `## Testing` heading and the tier table (shared policy in `packages/playback-core`, mobile Vitest via `npm --prefix apps/mobile run test`, Maestro under `apps/mobile/e2e/`).

Keep the lint paragraph that starts `Root `npm run lint` / `npm run lint:fix` include `apps/mobile``. Do not rewrap it.

HOW-TO-RUN already says UI-only flows may use `npm run mobile:dev` and that API-backed flows use `npm run mobile:dev:e2e`. The blocks in this section are a second copy of that page. The API-backed block also says "no auth login/logout yet." That clause is false: `apps/mobile/e2e/auth-login.yaml` and `apps/mobile/e2e/auth-logout.yaml` exist, and `## Auth storage (Track 6)` already names the `auth-login` flow. Delete the blocks. Do not add a sentence about those flows.

## Replace

Delete from the line `Track 5 locks mobile E2E on Maestro` through the line that cites `` `apps/mobile/e2e/TEST-ENV.md` ``, including both fenced command blocks and the "Do **not** paste `mobile:dev:e2e`" paragraph. Leave the lint paragraph that follows.

Put this between the tier table and that lint paragraph:

```markdown
Mobile E2E uses Maestro (`apps/mobile/e2e/<area>.yaml`). How to run it:
[e2e/HOW-TO-RUN.md](./e2e/HOW-TO-RUN.md). Full-repo ladder:
[FULL-REPO-VERIFICATION-COMMANDS.md](/docs/testing/FULL-REPO-VERIFICATION-COMMANDS.md).
API base URL and seed expectations:
[e2e/TEST-ENV.md](./e2e/TEST-ENV.md).
```

Those three paths do not move. Plan 51 keeps `apps/mobile/e2e/TEST-ENV.md`. Area E keeps the HOW-TO-RUN anchors this guide uses elsewhere (`#cold-start-nothing-running`, `#pause-local-for-maestro`). Do not retarget them.

Do not edit the project-layout fence that mentions Maestro/Detox. Do not edit `e2e/HOW-TO-RUN.md` links under `## Player UI` or `## Dev client workflow`.

## Moves

none
