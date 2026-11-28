**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Web performance index: the two working commands

`tools/web-perf/TOOLS-WEB-PERF.md` is the required directory page. It is the chooser between the bundle analyzer and Lighthouse. The commands on it do not exist (`npm run analyze`, `npm test`), the tree shows a top-level `reports/` directory that is not there, and it says reports are gitignored and points at a tool README. Replace it with the short chooser below. Keep the file.

## Rows

R7, R18, R19, R20, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- tools/web-perf/TOOLS-WEB-PERF.md

## Tests

none

## Release scratchpad

none

## Issue

none

Do not open a GitHub issue. This set does not get an issue.

## Moves

none. The page stays at `tools/web-perf/TOOLS-WEB-PERF.md`.

The two tool pages stay where this index links them:

- `tools/web-perf/bundle-analyzer/TOOLS-WEB-PERF-BUNDLE-ANALYZER.md`
- `tools/web-perf/lighthouse/TOOLS-WEB-PERF-LIGHTHOUSE.md`

## Edit

Replace the whole file with:

````markdown
# Web performance tools

Two tools for `apps/web`. Each one has its own page.

## Bundle analyzer

Production bundle treemaps.

From the repo root:

```bash
npm run analyze:web -w podverse-bundle-analyzer
```

Page: [bundle-analyzer/TOOLS-WEB-PERF-BUNDLE-ANALYZER.md](bundle-analyzer/TOOLS-WEB-PERF-BUNDLE-ANALYZER.md)

HTML and JSON land in `bundle-analyzer/reports/web/`.

## Lighthouse

Logged-out page audits. Docker and the test-assets server have to be up. The Lighthouse page has that setup.

From the repo root:

```bash
npm run lighthouse -w podverse-lighthouse
```

Page: [lighthouse/TOOLS-WEB-PERF-LIGHTHOUSE.md](lighthouse/TOOLS-WEB-PERF-LIGHTHOUSE.md)

JSON reports land in `lighthouse/reports/web/`.

## Layout

```
tools/web-perf/
  bundle-analyzer/
  lighthouse/
```

Reports are written under each tool's `reports/` directory. They are not gitignored.
````

`package.json` in `tools/web-perf/bundle-analyzer` names the package `podverse-bundle-analyzer` and the script `analyze:web`. `tools/web-perf/lighthouse/package.json` names the package `podverse-lighthouse` and the script `lighthouse`. Both directories match the root workspace glob `tools/*/*`.

Do not mention `apps/management-web`. The bundle analyzer CLI accepts that target, and `apps/management-web/next.config.mjs` does not load `@next/bundle-analyzer`. The working run is `apps/web`. Do not document `analyze:management-web` or call management web a future app.

## Leave unchanged

Do not edit the two tool pages (plans 212 and 213). Do not edit `tools/web-perf/lighthouse/docker/env/ENV.md`. Do not edit report JSON or HTML. Do not edit `.cursor/` or `docs/proposals/`.
