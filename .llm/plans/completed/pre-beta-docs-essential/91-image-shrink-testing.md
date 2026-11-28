**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Issue

none

Docs only. Behavior stays the same. Do not open an issue.

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- docs/image-shrinking/TESTING.md

## Tests

none

No product, API, web, or mobile behavior change. Do not add tests.

## Release scratchpad

none

## Leave unchanged

Do not edit any other file. In particular leave:

- `docs/image-shrinking/SERVICE.md` and `docs/image-shrinking/BUCKET-PROVIDERS.md` (plan 90 owns the service page; the bucket page stays as the provider setup)
- `docs/image-shrinking/ARCHITECTURE/` (plan 90)
- `README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `docs/operations/DOCS-OPERATIONS.md`, `.cursor/`, `docs/proposals/`, and `apps/workers/ENV.md`

`TESTING.md` is the short path for a local or staging run: prerequisites, backfill, consumer, database and CDN checks, orphan dry run, source prune. Do not rewrite those steps. Do not replace the `cp apps/workers/.env.example apps/workers/.env` step with the local env pipeline. That pipeline page is area V.

There is no path move in this plan. The edits below are in-file only.

## Broken provider link

In `## 1. Environment and config`, step 3, the link `[Digital Ocean Spaces Setup](DIGITAL-OCEAN-SETUP.md)` points at a file that is not in the repo. Provider setup lives in `docs/image-shrinking/BUCKET-PROVIDERS.md` under the heading `## DigitalOcean Spaces`.

Replace that link with `[DigitalOcean Spaces](BUCKET-PROVIDERS.md#digitalocean-spaces)`. Keep the rest of the step, including the variable list under it.

The prerequisites bullet that already links to `BUCKET-PROVIDERS.md` stays as written.

## Extra command forms

`## 2. Build the workers app`, `## 3. Run the backfill (enqueue hints)`, and `## 4. Run the consumer (process hints and upload)` each give a monorepo-root command and then a second form that runs from `apps/workers` (`npm run build`, or `node ./dist/index.js ...`). Keep the root command and its fence. Delete the `Or from apps/workers` sentence and the fence that follows it in each of those three sections. Leave the prose after that fence (`Ensure the build...`, the result bullets, and `Leave it running.`).

## Disable row

In `## 9. Troubleshooting`, the row `"Image shrink is disabled"` says at least one image shrink env var must be set. That is not how the worker decides.

`isImageShrinkEnabled` in `apps/workers/src/config/index.ts` is true only when bucket storage is enabled and `IMAGE_SHRINK_BATCH_SIZE`, `IMAGE_SHRINK_CONCURRENCY`, and `IMAGE_SHRINK_RPS` are set. Bucket storage is enabled only when `BUCKET_PROVIDER` is a supported value and the required `BUCKET_*` variables are set (`packages/external-services-object-storage/src/env.ts`, `isBucketStorageEnabled`). A blank `BUCKET_PROVIDER` turns the feature off at startup (`apps/workers/src/lib/startup/validation.ts`, `validateImageShrink`). The backfill then logs that it is disabled and returns (`apps/workers/src/commands/imageShrink/backfill.ts`).

Replace only that row's "What to check" cell with:

```markdown
`BUCKET_PROVIDER` empty or unset turns image shrink off, and the backfill logs that it is disabled. When `BUCKET_PROVIDER` is set, the bucket variables plus `IMAGE_SHRINK_BATCH_SIZE`, `IMAGE_SHRINK_CONCURRENCY`, and `IMAGE_SHRINK_RPS` must be set. See `apps/workers/ENV.md`.
```

Do not edit the other rows. Do not edit `apps/workers/ENV.md`.

## Leave the rest of the page

Do not edit `## 5` through `## 8`, the references list, or the `SERVICE.md` links. `## 8` stays: it says a backfill still enqueues unresized rows when the parser is not run, and it does not need a parser runbook.
