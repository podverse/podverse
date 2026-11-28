**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Delete the closed verification incident log

`docs/testing/VERIFICATION-RUN-ISSUES.md` is a log of one verification pass. Every item is marked fixed or resolved. Nothing in the repo links to the file. The fixes it describes are already in the tree, including `npm run mobile:reset` before the mobile E2E installs in `docs/testing/FULL-REPO-VERIFICATION-COMMANDS.md`. The page has no remaining reader.

Delete it. Do not replace it, and do not paste the closed items into another doc.

## Rows

R6, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- docs/testing/VERIFICATION-RUN-ISSUES.md

## Tests

none

## Release scratchpad

none

## Issue

none

## Delete

Remove `docs/testing/VERIFICATION-RUN-ISSUES.md`.

Do not edit the other files in `docs/testing/`. Do not edit HOW-TO-RUN, README, AGENTS, QUICKSTART, `.cursor/`, or `docs/proposals/`. No inbound link needs a new target. Confirmed by search for `VERIFICATION-RUN-ISSUES`: no matches outside this plan set.

Do not copy the log's open follow-up into `docs/features/OPML.md`. Area G owns that file. The follow-up was an unimplemented fetch-time preference for https, with silent fallback to http. The parser still preserves scheme: `canonicalHttpOrHttpsUrl` in `packages/helpers-validation/src/url.test.ts` expects `http://example.com/feed.rss` to stay `http`. That behavior is the code, not this log. This plan does not change it and does not file an issue.

## Moves

- `docs/testing/VERIFICATION-RUN-ISSUES.md` → deleted, no replacement
