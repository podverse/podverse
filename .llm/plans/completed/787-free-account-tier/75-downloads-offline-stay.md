**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

## Rows

R1, R2, R3, R57

## Runs after

10

## Files

none

## Tests

none

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Downloads and offline playback stay anonymous

`downloads` and `offline_playback` stay `anonymous` in plan 10. A signed-out person can download and can play a file already on the phone. A signed-in account with no valid membership keeps both. Do not add a gate. Do not call `evaluateFeature('downloads')` or `evaluateFeature('offline_playback')`. Do not call `openGate` from a download or a play of a local file.

Confirmed in this planning step, and left as they are:

- `startDownloadAction` in `apps/mobile/src/downloads/useDownloads.ts` enqueues through `downloadManager` and does not read a tier. Callers are episode chrome, track detail, Home rows, and Add by RSS detail. Do not edit them.
- `apps/mobile/src/playback/` has no `evaluateFeature` call for `downloads` or `offline_playback`.
- Offline Mode, the downloaded library, and removing a download stay as they are.

Auto-download toggles are plan 74. Do not treat a manual download as auto-download.

## Do not edit

Do not edit product code, tests, or string catalogs in this plan. If a search finds `evaluateFeature('downloads')` or `evaluateFeature('offline_playback')` under `apps/mobile/src`, stop and report the file. Do not delete that call in this plan.

## Out of this plan

Playlist create and add are plan 71. Clip create and edit are plan 72. Notification switches are plan 73. Auto-download is plan 74. The tap dialog is plan 70.
