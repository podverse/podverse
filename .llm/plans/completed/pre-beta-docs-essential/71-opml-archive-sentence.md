**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/features/OPML.md`

## Tests

none. The page does not change behavior. Do not add or edit unit tests, API integration tests, Playwright specs, or Maestro flows.

## Release scratchpad

none

## Issue

none. This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none. The path stays `docs/features/OPML.md`. Do not rename the file. Do not edit any other file, including inbound links in `docs/architecture/ARCHITECTURE.md`, `apps/web/APPS-WEB.md`, `docs/testing/VERIFICATION-RUN-ISSUES.md`, or `docs/proposals/`. Those links keep working because the path does not change.

## Leave

The rest of the page is the short path for OPML export and import. Do not shorten the export, import, rate-limit, or surfaces sections. Do not change the route strings. `GET /api/v2/account/opml/export`, `POST /api/v2/account/opml/import`, and `GET /api/v2/account/opml/import/status/:request_id` are the HTTP paths. `reqAccountOpmlExport` in `@podverse/helpers-requests` uses `/account/opml/export` under an `/api/v2` base. Leave the page's full paths as they are.

Do not edit `docs/features/ADD-BY-RSS.md`, `docs/features/POPULARITY-AND-TASTE-PROFILE.md`, or `docs/features/EMBED-PLAYER.md`.

The only link in this file is `Related: [ADD-BY-RSS](/docs/features/ADD-BY-RSS.md).` It resolves. Keep it.

## Edits

Delete this sentence and nothing else:

`Implementation plan archive removed after the OPML work was completed.`

It sits between the surfaces table and the Related line. After it is gone, leave one blank line between the table and `Related: [ADD-BY-RSS](/docs/features/ADD-BY-RSS.md).` Do not reflow the table or any other paragraph.
