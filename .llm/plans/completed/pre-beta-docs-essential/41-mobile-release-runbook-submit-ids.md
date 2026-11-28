**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Correct the release runbook's iOS submit-id paragraph

## Rows

R5, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/operations/mobile/MOBILE-RELEASE-RUNBOOK.md`

## Tests

none

## Release scratchpad

none

## Issue

none

## Change

One paragraph in `docs/operations/mobile/MOBILE-RELEASE-RUNBOOK.md` still tells the operator to replace `REPLACE_WITH_ASC_APP_ID` and `REPLACE_WITH_APPLE_TEAM_ID`. Those placeholders are not in `apps/mobile/eas.json`. `submit.beta.ios` and `submit.production.ios` already have `ascAppId` and `appleTeamId`.

Replace this paragraph and nothing else:

```markdown
Before the first iOS submit, replace `REPLACE_WITH_ASC_APP_ID` and `REPLACE_WITH_APPLE_TEAM_ID` in
[`apps/mobile/eas.json`](/apps/mobile/eas.json) `submit.beta.ios` (and `submit.production.ios`).
Store the App Store Connect API key and Play service account on EAS (`eas credentials`).
```

with:

```markdown
[`apps/mobile/eas.json`](/apps/mobile/eas.json) `submit.beta.ios` and `submit.production.ios`
already set `ascAppId` and `appleTeamId`. Store the App Store Connect API key and the Play
service account on EAS (`eas credentials`), not in the repo.
```

Do not copy the id values into the doc. Before writing, confirm both submit profiles still have those two keys. If either key is missing, stop and report that instead of inventing a setup step.

Leave every other section of the runbook as it is, including the store-safety rule, the command block, the `ROLLOUT=1` comment, car QA pointers, and the beta-onboarding pointer. Do not add the App Store Connect or Play Console checklists from `apps/mobile/APPS-MOBILE.md`. Do not edit that guide.

## Moves

none
