# Plan: Trim and parallelize mobile device-cloud artifact downloads

## **Expected Savings: ~2x to ~4x faster mobile cloud (~4h11m → ~2h05m with 2 parallels, or ~1h with 2×2 shards) + ~85–95% smaller artifacts (~10.7 GB → <1 GB per platform) + ~10–20 min faster transfers**

## Implementation PR requirement

When opening or summarizing the implementation PR, include a **large bold heading** (e.g., `## **Expected Savings: ...**`) near the top summarizing the concrete expected before/after savings (e.g., `~2x–4x faster`, `~90% smaller artifacts`, minutes saved on downloads/uploads) so the operator does not miss it.

## Gate

**Unblocked (2026-12-26):** Ready for implementation now. Nightly E2E [run 52018064551](https://github.com/podverse/podverse/actions/runs/52018064551) was cancelled so we can land these efficiency improvements before the next full nightly run. Use completed full baseline [run 51931977304](https://github.com/podverse/podverse/actions/runs/51931977304) for artifact size and duration comparison.

File a GitHub issue before the first product edit and land the implementation on a `chore/nightly-mobile-cloud-artifacts` branch. This `llm/nightly-mobile-cloud-artifacts` PR is plan-only and stays draft.

## Issue

[#1145](https://github.com/podverse/podverse/issues/1145) — Mobile: Trim and parallelize device-cloud artifact downloads

## Problem

1. **10.7 GB artifact per platform**: In [run 51931977304](https://github.com/podverse/podverse/actions/runs/51931977304), `mobile-cloud-ios` uploaded **10,705,903,404 bytes (~10.7 GB)** for `nightly-mobile-ios` alone. `downloadFlowArtifacts()` in `scripts/ci/device-cloud.mjs` downloads `video.mp4`, `screenshots.zip`, `device.log`, `maestro.log`, `network-log.json`, and `maestro-commands.json` **for every single flow** (all 99 flows, including 35 passed and 35 skipped flows).
2. **Strictly sequential downloads**: `downloadFlowArtifacts()` uses a nested `for` loop awaiting every single artifact URL one at a time (~500+ sequential HTTP downloads per platform), adding several minutes to every job, followed by ~5+ minutes uploading 10+ GB to GitHub Actions blob storage.
3. **Serialized iOS + Android (~4h11m total)**: `.github/workflows/nightly-e2e.yml` sets `mobile-cloud.strategy.max-parallel: 1`, so `mobile-cloud-android` sits queued for ~2h15m until `mobile-cloud-ios` finishes.

## Goals

- Cut mobile cloud artifact size by **~80–95%** (e.g. 10.7 GB → <1 GB) by downloading heavy media (`video.mp4`, `screenshots.zip`, `device.log`, `network-log.json`) **only for failed flows** by default, while keeping lightweight status/report files for all flows and an opt-in `--all-artifacts` flag when full media is needed.
- Parallelize artifact downloads with bounded concurrency (e.g., 6–8 concurrent requests) to cut download time.
- Evaluate whether our BrowserStack plan's parallel limit allows running `mobile-cloud-ios` and `mobile-cloud-android` concurrently (`max-parallel: 2`) while still reserving at least 1 parallel slot for local opt-in runs.

## Settled decisions (2026-12-26)

- **Mobile passing-flow media:** Default nightly to `--artifact-mode failures-only` (download `video.mp4`, `screenshots.zip`, `device.log`, `network-log.json` only for failed flows; BrowserStack already retains video/screenshots on its side; keep lightweight metadata/status for all flows and opt-in `--artifact-mode all` when needed).
- **Parallel capacity (Open Source plan — typically 5 parallels):** BrowserStack's Open Source plan typically grants **5 parallels** and unlimited minutes. During implementation, verify the exact `teamMaxAllowed` from `provider.getPlan()` (`/app-automate/plan.json`):
  - If `teamMaxAllowed >= 3`, raise `mobile-cloud.strategy.max-parallel` to `2` (iOS + Android concurrently, halving ~4h11m → ~2h05m while reserving ≥1 slot for local opt-in).
  - If `teamMaxAllowed >= 5`, also evaluate sharding each platform across 2 parallel jobs (2 iOS + 2 Android = 4 parallels, still reserving 1 slot for local opt-in), cutting total mobile wall-clock from **~4h11m → ~1h** with zero test loss.

## Scope and files

- `scripts/ci/device-cloud.mjs`
- `scripts/ci/device-cloud.test.mjs`
- `scripts/ci/run-nightly-mobile-cloud.sh`
- `.github/workflows/nightly-e2e.yml` (only if `max-parallel` is increased after verifying BrowserStack plan capacity)

## Implementation plan

1. **Failure-only heavy artifact policy (`scripts/ci/device-cloud.mjs`)**:
   - Add an `--artifact-mode failures-only|all` CLI flag (default `failures-only` for nightly, `all` available for on-demand/debugging).
   - For `passed` and `skipped` flows in `failures-only` mode: skip downloading `video`, `screenshots`, `deviceLog`, `networkLog`, `maestroLog`, `maestroCommands` (all flow metadata, status, duration, and BrowserStack build/session IDs remain in `device-cloud-result.json`).
   - For `failed` flows: download all artifacts as today so debugging has full video, screenshots, and logs.
2. **Bounded-concurrency artifact downloads (`scripts/ci/device-cloud.mjs`)**:
   - Replace the strictly sequential nested `for` loop in `downloadFlowArtifacts()` with a bounded worker pool (e.g., concurrency 6) while preserving deterministic ordering in `artifactErrors` and `flow.artifacts`.
3. **Evaluate `max-parallel` for `mobile-cloud`**:
   - Check the BrowserStack plan parallel count via `getPlan()` / `setup` mode.
   - Only raise `max-parallel` from `1` to `2` in `.github/workflows/nightly-e2e.yml` if `teamMaxAllowed >= 3` (leaving ≥1 parallel free for local opt-in runs) and BrowserStackLocal tunnel identifiers stay isolated per job (they already use `pv-${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}-${PLATFORM}`).
4. **Unit tests**:
   - Add tests in `scripts/ci/device-cloud.test.mjs` covering `failures-only` vs `all` artifact modes and bounded-concurrency download behavior + error handling.

## Verification

- `node --test scripts/ci/device-cloud.test.mjs`
- Confirm artifact size and upload time drop dramatically on a nightly run while failed flows still retain video, screenshots, and logs.

## Non-goals

- Do not drop artifacts for failed flows.
- Do not exhaust all BrowserStack parallels if the plan only has 1–2 total slots.

## Handoff

- **Done:** Merged the `--artifact-mode failures-only|all` policy, bounded-concurrency artifact downloads, nightly harness default `failures-only` (with `DEVICE_CLOUD_ARTIFACT_MODE=all` override), and unit tests in [PR #1148](https://github.com/podverse/podverse/pull/1148) on `develop` (merge commit [6c8f7a644](https://github.com/podverse/podverse/commit/6c8f7a644ea71ee3ac30f61de4072e17778d09f8)). Closed issue [#1145](https://github.com/podverse/podverse/issues/1145) with the merged summary. Verified BrowserStack capacity read-only through the OpenBao-backed provider wrapper on 2026-12-26: `maxAllowed=5`, `teamMaxAllowed=5`, `running=1`, effective max `5`. Opened follow-up issue [#1155](https://github.com/podverse/podverse/issues/1155) and [PR #1156](https://github.com/podverse/podverse/pull/1156) to raise `mobile-cloud.strategy.max-parallel` from `1` to `2`.
- **Next agent work:** None in this plan draft. After the next nightly run, confirm `mobile-cloud-ios` and `mobile-cloud-android` start concurrently and compare artifact size/duration with baseline [run 51931977304](https://github.com/podverse/podverse/actions/runs/51931977304). 2×2 sharding is within capacity (`4` jobs + `1` spare) but deferred because it needs flow partitioning plus per-shard report merging into the single `mobile-<platform>` failure fragment.
- **Operator decisions:** Whether to pursue 2×2 sharding as a separate change after observing the 2-parallel run.
- **Operator actions:** Review/merge [PR #1156](https://github.com/podverse/podverse/pull/1156), then verify the next nightly run starts both cloud platform jobs concurrently and compare artifact size/transfer time with the baseline.
- **Open questions and blockers:** Follow-up [PR #1156](https://github.com/podverse/podverse/pull/1156) is open for issue [#1155](https://github.com/podverse/podverse/issues/1155). Live nightly verification of concurrency and artifact savings remains. This plan-only draft PR stays draft and is never merged.
