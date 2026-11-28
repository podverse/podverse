**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Shorten the mobile E2E directory page

`apps/mobile/e2e/README.md` is the device matrix and the rules for adding a flow. Its "Current flows" list is a stale sample (`home-feed` is not a file; several names disagree with `apps/mobile/e2e/*.yaml`). The run commands repeat [HOW-TO-RUN.md](apps/mobile/e2e/HOW-TO-RUN.md). Remove that sample and those commands. Keep the matrix and the author rules.

Do not rename the file. Path-named directory docs are rows R18–R20, which this area does not own. Do not edit HOW-TO-RUN, TEST-ENV, `APPS-MOBILE.md`, `AGENTS.md`, `.cursor/`, or `docs/proposals/`.

## Rows

R6, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- apps/mobile/e2e/README.md

## Tests

none

## Release scratchpad

none

## Issue

none

## Edits

Keep the opening pointer: run the tests from HOW-TO-RUN, and do not jump to `mobile:e2e:test:all`.

Keep the Maestro decision in present tense: mobile E2E uses Maestro. Detox was rejected for this Expo app because of the native wiring. You may drop the words "Track 5" and "for v1". Do not add a second framework.

Keep, without rewriting:

- The device matrix table (manual phone, E2E phone, E2E tablet).
- The sentence that tablet is opt-in via `npm run mobile:e2e:test -- tablet`, linked to HOW-TO-RUN `#tablet-screenshots-opt-in`.
- The mid-band sentence (600–899dp is breakpoint unit tests, outside the default rendered matrix, optional nightly under master-plan 18.16). That pointer stays. Do not edit `docs/proposals/`.
- The report-slot tree under `.artifacts/mobile-e2e-reports/latest/`.
- The paragraph on separate terminals, strict Metro, and no auto-install, linked to `#pause-local-for-maestro`.
- The directory and naming rules: one `apps/mobile/e2e/<area>.yaml`, kebab-case, no `.e2e.ts`, `takeScreenshot`, `runFlow: shared/connect-dev-client.yaml` after `launchApp`. In the kebab-case example, replace `home-feed` with `home`. `home.yaml` exists. `home-feed.yaml` does not.
- The dev-client paragraph and the not-wired release-binary paragraph, including the `#dev-client-developer-menu` link and the `eas.json` profiles named there (`internal`, `beta`, `production`).
- The parallel-worktree paragraph and the link to `mobile-worktree-scope`.
- The sentence that points environment and seed at `apps/mobile/e2e/TEST-ENV.md`.
- The sentence that reports are reviewed at `.artifacts/mobile-e2e-reports/latest/index.html`.

Delete the whole `## Current flows` section, including the sample names and this bash fence:

```bash
npm run mobile:e2e:test:all -- --platform ios
npm run mobile:e2e:test:all -- --platform android
npm run mobile:e2e:test -- hello-world
```

Replace that section with these sentences:

- A flow selector is the basename of `apps/mobile/e2e/<area>.yaml`. The phone list is [HOW-TO-RUN.md § Complete area list](./HOW-TO-RUN.md#complete-area-list). Do not copy the names onto this page.
- The runner includes a new top-level YAML file in `mobile:e2e:test:all` on its own. HOW-TO-RUN and `docs/testing/FULL-REPO-VERIFICATION-COMMANDS.md` still get the new command when a flow is added. Say that in one sentence. Do not explain the skill.
- Keep the Make alias sentence that is there today: `make mobile_e2e_test` and `make mobile_e2e_test_report_spec SPEC=…` call the same npm script, and `SPEC=all` is the full suite. That sentence is not in HOW-TO-RUN. Do not delete it.

## Links

Leave the HOW-TO-RUN anchors `#tablet-screenshots-opt-in`, `#pause-local-for-maestro`, and `#dev-client-developer-menu`. Plan 50 keeps those headings. Add `#complete-area-list` as specified above. Do not retarget TEST-ENV. Plan 51 keeps that path.

## Moves

none
