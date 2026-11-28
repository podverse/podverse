# Bundle analyzer

Builds `apps/web` in production with `@next/bundle-analyzer` and saves the HTML treemaps.
`apps/web/next.config.mjs` turns the analyzer on when `ANALYZE` is `true`. The tool sets that
variable. It copies the HTML from `apps/web/.next/analyze/` to
`tools/web-perf/bundle-analyzer/reports/web/`.

## Prerequisites

- Node.js 24 (repo `.nvmrc`; the Nix flake provides it)
- From the repo root: `npm install` and `npm run build:packages`
- `@next/bundle-analyzer` is already a dependency of `apps/web`. Do not add a second Next config
  for it.

The tool injects the web env in `tools/web-perf/bundle-analyzer/src/env-config.ts`. It does not
read `apps/web/env/local.env`.

## Run

From the repo root:

```bash
npm run analyze:web -w podverse-bundle-analyzer
```

The CLI asks which earlier report to compare (or skip), then a description of at most 50
characters. The saved name is `{number}-{description}` (`001`, `002`, …).

A production build can take several minutes. The tool does not start the web server.

## Reports

Under `tools/web-perf/bundle-analyzer/reports/web/`:

- `bundle-report-{name}-{timestamp}.html` (one file for the server treemap and one for the client
  treemap)
- `bundle-report-{name}-{timestamp}-server-stats.json`
- `bundle-report-{name}-{timestamp}-client-stats.json`
- `bundle-report-{name}-{timestamp}.json` (sizes and chunk summary)

Open the HTML files in a browser. To compare two builds, run the tool again and select the earlier
report.

## Troubleshooting

**Build fails:** `npm install` at the repo root, then `npm run build:packages`. Confirm
`@next/bundle-analyzer` is installed in `apps/web`.

**No HTML:** The build has to finish. Look in `apps/web/.next/analyze/`.

The tool creates `tools/web-perf/bundle-analyzer/reports/web/` when it is missing.
