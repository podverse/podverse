**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Delete the web performance comparison notes

Five markdown files under `tools/web-perf/` are one-run comparison notes from 2026-01-29. They restate sizes and scores and list generic follow-ups. Nothing in the repo links to them. The tools write JSON and HTML, and they print the comparison in the terminal. They do not write these markdown files. Delete the notes. Leave the JSON and HTML reports.

## Rows

R7, R18, R19, R20, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- tools/web-perf/lighthouse/reports/web/report-002-monorepo-tools-rework-summary.md
- tools/web-perf/bundle-analyzer/reports/web/bundle-report-001-monorepo-migration-and-helpers-rewrite-summary.md
- tools/web-perf/bundle-analyzer/reports/web/bundle-report-003-i18n-locale-optimization-summary.md
- tools/web-perf/bundle-analyzer/reports/web/bundle-report-004-post-joi-client-removal-summary.md
- tools/web-perf/bundle-analyzer/reports/web/bundle-report-005-lazy-loading-continued-summary.md

## Tests

none

## Release scratchpad

none

## Issue

none

Do not open a GitHub issue. This set does not get an issue.

## Moves

Each path is deleted. There is no replacement page.

- `tools/web-perf/lighthouse/reports/web/report-002-monorepo-tools-rework-summary.md` → deleted
- `tools/web-perf/bundle-analyzer/reports/web/bundle-report-001-monorepo-migration-and-helpers-rewrite-summary.md` → deleted
- `tools/web-perf/bundle-analyzer/reports/web/bundle-report-003-i18n-locale-optimization-summary.md` → deleted
- `tools/web-perf/bundle-analyzer/reports/web/bundle-report-004-post-joi-client-removal-summary.md` → deleted
- `tools/web-perf/bundle-analyzer/reports/web/bundle-report-005-lazy-loading-continued-summary.md` → deleted

No inbound link in product docs, comments, or `.cursor/` points at these files. Area V has no URL to swap.

## Edit

Delete those five files.

Do not delete any `.json` or `.html` report, including:

- `tools/web-perf/lighthouse/reports/web/report-002-monorepo-tools-rework.json`
- `tools/web-perf/lighthouse/reports/web/report-001-monorepo-initial-test.json`
- `tools/web-perf/bundle-analyzer/reports/web/bundle-report-000-pre-monorepo-migration-and-helpers-rewrite-2026-01-29T18-57-35-385Z.json` and its `.html`
- `tools/web-perf/bundle-analyzer/reports/web/bundle-report-001-monorepo-migration-and-helpers-rewrite-2026-01-29T19-00-34-476Z.json` and its `.html`
- `tools/web-perf/bundle-analyzer/reports/web/bundle-report-002-bundle-analyzer-updates-2026-01-29T19-39-01-473Z.json` and its `.html`
- the `003`, `004`, and `005` `.json` and `.html` files beside the notes this plan deletes

There is no `bundle-report-002-*-summary.md`. Do not add one, and do not add a note in its place.

## Leave unchanged

Do not edit `TOOLS-WEB-PERF.md`, `TOOLS-WEB-PERF-BUNDLE-ANALYZER.md`, or `TOOLS-WEB-PERF-LIGHTHOUSE.md`. Do not edit `tools/web-perf/.gitignore` or `tools/web-perf/lighthouse/.gitignore`.
