**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Correct the Android E2E speed note's upgrade status

`docs/testing/MOBILE-E2E-ANDROID-VS-IOS-SPEED.md` is the page for why a measured Android Maestro suite took about twice as long as iOS. The measurement is a real record (report `20260830-135844`, Maestro 2.5.1, `tapOnElement` Android median 2.582 s). Keep that record.

The "Recommended plan" section still says the Maestro upgrade is not started and that the flake is five releases behind 2.9.0. The repo flake's `maestro` is 2.12.1 (`maestro --version` after `direnv`, 2026-11-28). Correct that status. Do not re-measure, and do not claim the 2.582 s figure still holds.

Do not edit HOW-TO-RUN, the flake, or `.cursor/skills/abce2efulltestdebug/SKILL.md`. That skill links this path. The path stays.

## Rows

R6, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- docs/testing/MOBILE-E2E-ANDROID-VS-IOS-SPEED.md

## Tests

none

## Release scratchpad

none

## Issue

none

## Keep

Leave these parts as they stand. They are the measurement and the harness explanation, and HOW-TO-RUN already owns the operator steps they point at.

- Title and the "Answer in one paragraph" section.
- "The measured gap", including both tables. Those numbers are the 2.5.1 run.
- "Root cause: Maestro's Android input path", including the 2.5.1 and PR links.
- "Our flows also do ~19% more work on Android".
- "Answers to the specific questions".
- "Reliability: the failure mode that costs more than the gap", including the HOW-TO-RUN § Blocked runs link.
- "How to re-measure" and "References".

Do not add a new measurement, a new Maestro pin, or a new recommendation.

## Change the recommended-plan section only

In `## Recommended plan`:

- Replace the lead that says five changes are still to do, in order, with: Items 1–5 have landed. The medians in this page are from Maestro 2.5.1 (report `20260830-135844`) and were not taken again after the upgrade to 2.12.1.
- In the status table, change row 1 only. The change text stays "Upgrade Maestro 2.5.1 → 2.9.0" or, if you touch that cell, "Upgrade Maestro past 2.5.1". Status cell: `Landed. Flake maestro is 2.12.1. Medians above are still the 2.5.1 run.`
- Leave rows 2–5 as landed, with their existing change text.
- Replace `### 1. Upgrade Maestro`. Delete "we are five releases behind" and the instruction to pin 2.9.0 and A/B it on a branch. State that the flake now provides Maestro 2.12.1, that this page does not record a new `tapOnElement` median, and that a re-measure uses the existing "How to re-measure" section. Keep one sentence that a Maestro bump can change selectors, so the check is a suite run rather than the pin alone. Do not say that suite was run.
- Retitle `### Hold off until 1–4 land` to `### Still open`. Leave the three-row table. In the sentence above it, do not say to wait until items 1–4 land. Say these three are not done.
- In the bundled-JS paragraph, replace "Worth it only if 1–4 leave the gap painful" with: worth it only if a re-measure on the current Maestro still leaves the gap painful.
- Leave "Not worth doing" as it stands.

Leave the link to `/apps/mobile/e2e/HOW-TO-RUN.md`. Plan 50 keeps `#blocked-runs-exit-78`. The reliability section links that heading without the fragment in one place and with the section name in prose. Do not retarget it.

## Moves

none
