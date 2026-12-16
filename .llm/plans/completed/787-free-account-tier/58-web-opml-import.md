**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

## Rows

R1, R2, R3, R63

## Runs after

22

## Files

apps/web/e2e/settings-opml-lapsed.spec.ts

## Tests

Add `apps/web/e2e/settings-opml-lapsed.spec.ts`. No API integration test. No Maestro flow. Plan 22 locks the worker. Do not edit `processOpmlImport.ts` or `SettingsOpml.tsx` unless you find a membership pre-check. Today `handleImportFileSelected` posts `reqAccountOpmlImport` for any signed-in session and renders each feed's existing outcome key.

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## The page does not pre-gate

A lapsed account can start an import. Plan 22 follows a directory channel for any signed-in account and records an Add by RSS feed as `failed` when membership is missing. The page already maps `failed` to `opml.outcome_failed` and a directory follow to `opml.outcome_subscribed`. Do not add an outcome, a catalog key, or a membership dialog before the upload.

Do not call `blockUnlessMember` or `blockUnlessFeature` in `SettingsOpml.tsx`. Export stays as it is.

## Playwright

Copy the mock shape from `settings-opml-export.spec.ts` (`mockOpmlImportApis` and `SAMPLE_OPML_PATH`). Log in as `e2e-api-keys-expired@example.com` the way `settings-developer.spec.ts` does. Do not paste a password. Do not call the real import worker.

Open `/settings?tab=opml`. Upload the sample file. The membership dialog is not visible (no `Membership Expired`, no `Premium Required`). The results region `settings-opml-import-results` is visible. Assert the mocked report's subscribed line and its failed line, using the outcome words that spec already expects (`Subscribed`, and the failed outcome's English `Failed` if the mock includes a failed feed). If the existing mock has no failed feed, add one failed result in this spec's mock only, and assert `Failed` on that row. `capturePageLoad` with `scrollToElement` the results region.

The point is that the page posts and shows per-feed results. It does not stop the whole file.

## Out of this plan

Do not edit string catalogs, the worker, or the membership modal.
