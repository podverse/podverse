# Native cache read spike — iOS (master step 12.5)

**Detail:** [384-spike-cache-read-no-js-ios](/docs/proposals/mobile/_master-plan_/phase-1/details/384-spike-cache-read-no-js-ios.md)
**Goal:** prove iOS native code can read the durable native cache **with the JS runtime not
started** — the "get in the car, browse and play, never open the phone app" contract from
[DOCS-MOBILE-CARPLAY-ANDROID-AUTO.md](/docs/proposals/mobile/initial-decisions/DOCS-MOBILE-CARPLAY-ANDROID-AUTO.md).

The entitlement and the CarPlay scene are in place. Ongoing browse-and-play proof is
[`CARPLAY-SIMULATOR-CHECKLIST.md`](./CARPLAY-SIMULATOR-CHECKLIST.md). This page is how to read the
JSON without that window.

## What landed for the spike

- `ios/PodverseNativeCache.swift`
  - `read(_:)` — atomic-safe file read of each payload; returns `nil` (never throws) when absent.
  - `debugDump()` — logs every `PodverseNativeCacheKind` (presence, byte size, parsed
    `schemaVersion`). The CarPlay scene calls it on connect.
- Writes come from JS (step 12.4) via `PodverseMediaEngineModule.write*` →
  `PodverseNativeCache.write`. See engine README § "Durable storage + read helpers".

## Storage location (v1)

`appGroupIdentifier` is `group.com.podverse.app.next`. `baseDirectory()` prefers that group's
container:

```
<App Group container>/native-cache/
  queue-snapshot-av.json
  queue-snapshot-music.json
  downloads-index.json
  library-index.json
  advance-window.json
  history-index.json
  live-index.json
  playback-journal.json
  account-context.json
  library-children/<sanitized channel id>.json
```

When the group container is unavailable, the same files are under Application Support
`native-cache`:

```
<app container>/Library/Application Support/native-cache/
  queue-snapshot-av.json
  queue-snapshot-music.json
  downloads-index.json
  library-index.json
  advance-window.json
  history-index.json
  live-index.json
  playback-journal.json
  account-context.json
  library-children/<sanitized channel id>.json
```

## Proof procedure

This reads the JSON on disk with Metro not attached.

1. Boot a simulator and install a dev-client build:

```bash
xcrun simctl list devices booted
```

2. Launch the app **without Metro** (do not run `npm run mobile:dev`). Exercise the write path:
   add queue items, download an episode, and sign in (library-browse index). Then fully quit the
   app from the app switcher so JS is dead.
3. Read the group container first. **Mobile CarPlay**:

```bash
xcrun simctl get_app_container booted com.podverse.app.next group.com.podverse.app.next
set group_container (xcrun simctl get_app_container booted com.podverse.app.next group.com.podverse.app.next)
ls -la "$group_container/native-cache"
```

The files are in that directory's `native-cache/`.

4. When the group container does not resolve, the code uses the data container, then
   `Library/Application Support/native-cache`:

```bash
xcrun simctl get_app_container booted com.podverse.app.next data
set data_container (xcrun simctl get_app_container booted com.podverse.app.next data)
ls -la "$data_container/Library/Application Support/native-cache"
```

5. Confirm the JSON files exist and are non-empty. Each versioned payload starts with
   `{"schemaVersion":2,"updatedAtMs":…,"payload":…}` (detail 380).

## GO / NO-GO

**GO (file-level).** The durable files are written by JS and read by non-JS tooling with Metro not
attached, and the Swift `read` / `debugDump` helpers are wired for the CarPlay scene. In-scene
proof is [`CARPLAY-SIMULATOR-CHECKLIST.md`](./CARPLAY-SIMULATOR-CHECKLIST.md).

## Limitations / remaining work

- Stale cache after uninstall/reinstall: container is removed with the app; first launch rewrites.
- Schema mismatch → readers return `nil` and the tree renders empty, no crash (12.1 / 380).

## Cross-links

- GO/NO-GO gate: [GO-NO-GO.md](./GO-NO-GO.md) (rows 12.5 / 12.6)
- CarPlay entitlement (operator): [CARPLAY-ENTITLEMENT.md](./CARPLAY-ENTITLEMENT.md)
- CarPlay Simulator checklist: [CARPLAY-SIMULATOR-CHECKLIST.md](./CARPLAY-SIMULATOR-CHECKLIST.md)
- Android counterpart: [NATIVE-CACHE-SPIKE-ANDROID.md](./NATIVE-CACHE-SPIKE-ANDROID.md)
- Storage detail: [381-ios-native-cache-storage](/docs/proposals/mobile/_master-plan_/phase-1/details/381-ios-native-cache-storage.md)
