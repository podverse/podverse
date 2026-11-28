**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Keep the mobile contributor guide and drop the release-runbook repeat

`apps/mobile/APPS-MOBILE.md` stays the contributor guide. Do not reduce it to a pointer. Do not delete it. Path-named directory docs stay.

The release task already has `docs/operations/mobile/MOBILE-RELEASE-RUNBOOK.md`. Plan 41 edits one paragraph there and does not copy the App Store Connect or Play Console checklists into it. Do not edit the runbook, `docs/`, `README.md`, `docs/QUICKSTART.md`, `.cursor/`, `docs/proposals/`, `apps/mobile/AGENTS.md`, `apps/mobile/e2e/`, or `apps/mobile/modules/podverse-media-engine/`.

## Rows

R7, R18, R19, R20, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `apps/mobile/APPS-MOBILE.md`

## Tests

none

## Release scratchpad

none

## Issue

none

This set does not change behavior. Do not open a GitHub issue.

## Leave in place

These files are already the short page for their directory. Do not rename, merge, shorten, or delete them. `docs/proposals/mobile/_master-plan_/phase-1/details/430-download-queue-design.md` asserts `test -f apps/mobile/src/data/README.md`. Comments in `apps/mobile/src/data/db/schema.ts` and `apps/mobile/src/downloads/downloadManager.ts` cite the two `src/` paths. None of the four files link a page that an earlier plan moved or deleted.

- `apps/mobile/src/data/README.md`
- `apps/mobile/src/downloads/README.md`
- `apps/mobile/store-metadata/README.md`

Leave every other section of `APPS-MOBILE.md` as it is, including `## Project layout`, `## Membership billing`, `## Dev client workflow`, `## Testing`, and `## Related docs`. Plan 191 edits `## Testing` after this plan. Headings that inbound links use, and that this plan does not rename:

- `## Membership billing` (`#membership-billing` from `docs/billing/BILLING-GOOGLE-PLAY-SANDBOX.md`, which plan 33 retargets to `/apps/mobile/APPS-MOBILE.md#membership-billing`)
- `## Dev client workflow` (`docs/QUICKSTART.md` links `#dev-client-workflow`)

Do not convert working relative links to repo-root paths.

## Confirm before editing

Stop and report the path if any of these is no longer true. Do not invent a replacement step.

- `makefiles/local/Makefile.local.mobile.mk` still defines `mobile_eas_android_download` and `mobile_eas_ios_download`. The runbook's release command block does not list either target.
- `apps/mobile/eas.json` `build.internal`, `build.beta`, and `build.production` each set `autoIncrement: true` on both `android` and `ios`.
- There is still no `.github/workflows/mobile-*.yml`.
- `docs/billing/BILLING-GOOGLE-PLAY-SANDBOX.md` still has the heading that resolves `#app-on-a-testing-track`.

## Edits

### Media engine intro

In the media-engine section (heading starts "Media engine"), replace only this sentence:

```markdown
First-party native media engine (PG-2b, Track 2) at `modules/podverse-media-engine/`. Single shared
`AVPlayer` (iOS) / Media3 `ExoPlayer` (Android) for phone, lock screen, and future CarPlay / Android
Auto now-playing. **Do not** use `react-native-track-player`.
```

with:

```markdown
First-party native media engine (PG-2b, Track 2) at `modules/podverse-media-engine/`. Single shared
`AVPlayer` (iOS) / Media3 `ExoPlayer` (Android) for the phone, the lock screen, CarPlay, and Android
Auto. **Do not** use `react-native-track-player`.
```

Leave the bridge, unit-test, car-rule, and GO-NO-GO bullets. Browse and play are already described in the module README (plan 60). Do not copy that description here.

### Store bundles

Under `### Store bundles (EAS, on demand)`, keep the paragraph that points at `MOBILE-RELEASE-RUNBOOK.md` and `scripts/mobile/eas-store.sh`. Keep the paragraph that starts `` `build` and `submit` show the EAS environment `` and the link to `BILLING-GOOGLE-PLAY-SANDBOX.md#app-on-a-testing-track`.

Replace the fenced command block (build, submit, list, version, and `mobile_eas_env_set`) with:

```bash
# Download a finished build. The release runbook does not list these.
make mobile_eas_android_download  # BUILD_ID=<id> for one build
make mobile_eas_ios_download
```

### Marketing version

Under the heading "Marketing version (`X.Y.Z`)", keep the `package.json` / `app.config.ts` / prebuild paragraphs. Replace this paragraph:

```markdown
Monotonic **build numbers** (`CFBundleVersion`, `versionCode`) are CI-only and planned for master plan step
4.17 — not in app config yet. See
[DOCS-MOBILE-VERSIONING-RELEASE.md](/docs/proposals/mobile/initial-decisions/DOCS-MOBILE-VERSIONING-RELEASE.md).
```

with:

```markdown
Monotonic build numbers (`CFBundleVersion`, `versionCode`) come from `autoIncrement: true` on the
`internal`, `beta`, and `production` profiles in [`apps/mobile/eas.json`](/apps/mobile/eas.json).
```

Do not add a new link to the versioning proposal. The runbook already links it for `EXPO_PUBLIC_*` values.

### CI sections that repeat the runbook

Keep the two bullets under `## CI and build graph`. Keep the heading "Store identity isolation (`.next`) checklists" and everything under it byte for byte, including both checklists and the store-safety sentence. The runbook only states the safety rule.

Delete these headings and everything under them:

- `### PG-3 CI tooling and account costs`
- `### Isolation from server publish`
- `### Runner and signing guidance (PG-3)`
- `### Profiles, environments, and versions (PG-3)`
- `### OTA policy and EAS profiles (PG-3)`

Put this in their place, after the two CI bullets and before the store-identity checklists:

```markdown
### Release operations

Account cost, signing, the EAS profile table, isolation from server publish, and the no-OTA rule
are in
[MOBILE-RELEASE-RUNBOOK.md](../../docs/operations/mobile/MOBILE-RELEASE-RUNBOOK.md).
There is no `.github/workflows/mobile-*.yml`. Day-to-day simulator and emulator names are under
[iOS simulator or device selection](#ios-simulator-or-device-selection-expo-sdk-58).
```

After the store-identity checklists, keep these three pieces and nothing else from the deleted sections:

```markdown
Ship only QA-validated binaries. Rollouts should stay staged (App Store phased release / Play staged
rollout), not instant 100% rollout.

Store metadata as code:

- Keep next-gen listing metadata under `apps/mobile/store-metadata/`.
- Do not sync these assets to existing Podverse production listings before step 4.25.
```

Do not keep the Fastlane sentence, the free-tier sentence, the profile table, the versioning bullets, or "Mobile workflows use those profiles directly for branch-channel mapping." Account prices, the profile table, signing, and the no-OTA rule are already in the runbook. `autoIncrement` is stated in `## Marketing version`. There is no mobile workflow that maps branches to channels.

## Moves

none
