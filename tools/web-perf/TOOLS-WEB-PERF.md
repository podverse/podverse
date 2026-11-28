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

Logged-out page audits. Docker and the test-assets server have to be up.
The Lighthouse page has that setup.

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
