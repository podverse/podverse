**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Bundle analyzer page: the web command

`tools/web-perf/bundle-analyzer/TOOLS-WEB-PERF-BUNDLE-ANALYZER.md` tells the operator to run `npm run analyze`, which is not a script, and to configure `next.config.ts`, which is already done in `apps/web/next.config.mjs`. It also says the tool reads `apps/web/env/local.env`. It does not. The tool sets `ANALYZE=true` and injects `WEB_APP_ENV` from `tools/web-perf/bundle-analyzer/src/env-config.ts`. Replace the page with the short runbook below. Keep the file.

## Rows

R7, R18, R19, R20, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- tools/web-perf/bundle-analyzer/TOOLS-WEB-PERF-BUNDLE-ANALYZER.md

## Tests

none

## Release scratchpad

none

## Issue

none

Do not open a GitHub issue. This set does not get an issue.

## Moves

none. The page stays at `tools/web-perf/bundle-analyzer/TOOLS-WEB-PERF-BUNDLE-ANALYZER.md`.

## Edit

Replace the whole file with:

````markdown
# Bundle analyzer

Builds `apps/web` in production with `@next/bundle-analyzer` and saves the HTML treemaps. `apps/web/next.config.mjs` turns the analyzer on when `ANALYZE` is `true`. The tool sets that variable. It copies the HTML from `apps/web/.next/analyze/` to `tools/web-perf/bundle-analyzer/reports/web/`.

## Prerequisites

- Node.js 24 (repo `.nvmrc`; the Nix flake provides it)
- From the repo root: `npm install` and `npm run build:packages`
- `@next/bundle-analyzer` is already a dependency of `apps/web`. Do not add a second Next config for it.

The tool injects the web env in `tools/web-perf/bundle-analyzer/src/env-config.ts`. It does not read `apps/web/env/local.env`.

## Run

From the repo root:

```bash
npm run analyze:web -w podverse-bundle-analyzer
```

The CLI asks which earlier report to compare (or skip), then a description of at most 50 characters. The saved name is `{number}-{description}` (`001`, `002`, …).

A production build can take several minutes. The tool does not start the web server.

## Reports

Under `tools/web-perf/bundle-analyzer/reports/web/`:

- `bundle-report-{name}-{timestamp}-server.html`
- `bundle-report-{name}-{timestamp}-client.html`
- `bundle-report-{name}-{timestamp}-server-stats.json`
- `bundle-report-{name}-{timestamp}-client-stats.json`
- `bundle-report-{name}-{timestamp}.json` (sizes and chunk summary)

Open the HTML files in a browser. To compare two builds, run the tool again and select the earlier report.

## Troubleshooting

**Build fails:** `npm install` at the repo root, then `npm run build:packages`. Confirm `@next/bundle-analyzer` is installed in `apps/web`.

**No HTML:** The build has to finish. Look in `apps/web/.next/analyze/`.

The tool creates `tools/web-perf/bundle-analyzer/reports/web/` when it is missing.
````

Do not document `npm run analyze`. Do not document `analyze:management-web`. Do not add a `.env` step. Do not list source files. Do not paste a sample metadata JSON object. The file names above are the operator list.

## Leave unchanged

Do not edit `apps/web/next.config.mjs`, `tools/web-perf/bundle-analyzer/src/`, report JSON, or report HTML. Do not edit `tools/web-perf/TOOLS-WEB-PERF.md` (plan 211). Do not delete the comparison notes (plan 214).
