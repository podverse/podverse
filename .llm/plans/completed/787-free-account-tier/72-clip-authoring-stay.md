**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R50

## Runs after

10, 70

## Files

apps/mobile/src/screens/clip/clipAuthoringAccess.ts
apps/mobile/src/screens/clip/clipAuthoringAccess.test.ts
apps/mobile/src/screens/clip/ClipDetailScreen.tsx
apps/mobile/src/screens/clip/MakeClipScreen.tsx
apps/mobile/src/screens/library/LibraryMyClipsScreen.tsx

## Tests

Add `apps/mobile/src/screens/clip/clipAuthoringAccess.test.ts` for the cases under **What a press does**. No API integration test, Playwright spec, or Maestro flow. Do not render the screens. Leave `make-clip.yaml` and `player-screen.yaml` as they are. Those flows use a member who can open Make Clip.

## Release scratchpad

## Clip edit still asks for a membership

- Surfaces: mobile
- Change: Edit on a clip, and Save on Make Clip, stop on tap when the signed-in account has no valid membership. Delete stays available. The full-player create control already asks for a membership.
- Who notices: a signed-in person whose Trial or Premium has ended, when they tap edit on a clip they own or Save on Make Clip.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Create already gates

`FullPlayerActionRow` uses `GatedHeaderBarAction` with `gate="clip_authoring"` on `full-player-create-clip`. That key stays `membership` in plan 10. Do not edit `FullPlayerActionRow.tsx` or `FullPlayerScreen.tsx`. Do not add a second check on that button.

Plan 70 owns the dialog text and which screen the confirm button opens. This plan only calls `openGate` with a reason.

Delete stays free. Do not put a membership check in front of `clipRepository.delete` or `useMakeClipForm` `deleteClip`.

## What a press does

Add `clipAuthoringPressAccess` in `apps/mobile/src/screens/clip/clipAuthoringAccess.ts`.

```ts
export type ClipAuthoringPress = 'edit' | 'save' | 'delete';

export function clipAuthoringPressAccess(input: {
  press: ClipAuthoringPress;
  isSignedIn: boolean;
  isTierKnown: boolean;
  authoringAllowed: boolean;
}): 'run' | 'login' | 'wait' | 'membership'
```

- `delete`: `run`. Do not read the other fields.
- `edit` or `save`, not signed in: `login`.
- `edit` or `save`, signed in, `isTierKnown` false: `wait`.
- `edit` or `save`, signed in, tier known, `authoringAllowed` true: `run`.
- `edit` or `save`, signed in, tier known, `authoringAllowed` false: `membership`.

`authoringAllowed` is `evaluateFeature('clip_authoring').allowed`. Call that exact key. `isTierKnown` is `useAccessTier().isTierKnown`.

On `login`, `openGate('needs_account')` and return. On `membership`, `openGate(membership.isExpired ? 'membership_expired' : 'needs_membership')` and return. On `wait` or `run`, keep the navigation or the save the screen already does, and keep `handleGateError` on a save or delete failure.

## Call sites

`ClipDetailScreen` `handleOpenEdit`: call the function with `'edit'` before `loadItemPausedAt` and before `navigateToMakeClipScreen`. `login` and `membership` return. Do not gate `handleDelete`.

`LibraryMyClipsScreen`: the edit action lives on `LibraryMyClipRow` and calls `prepareClipForEdit` then `navigateToMakeClipScreen`. Change `prepareClipForEdit` so it returns `Promise<boolean>`. `false` means the edit did not open. The row skips `navigateToMakeClipScreen` when the result is `false`. At the start of `prepareClipForEdit`, call the function with `'edit'`. `login` and `membership` return `false` before the playback load. `wait` and `run` keep today's load and return `true`.

`MakeClipScreen` `handleSave`: call the function with `'save'` before `form.saveClip`. `login` and `membership` return. `wait` and `run` keep the save and `handleSaveResult`, including `handleGateError` on `request_error`. Do not gate `handleDelete`.

Do not add a tier check inside `useMakeClipForm`. The screen handlers own the tap.

## Tests

- `delete` returns `run` for signed out, tier unknown, and `authoringAllowed` false.
- `edit` and `save`, not signed in: `login`.
- Those two, signed in, tier unknown, `authoringAllowed` false: `wait`.
- Those two, signed in, tier known, `authoringAllowed` true: `run`.
- Those two, signed in, tier known, `authoringAllowed` false: `membership`.

## Out of this plan

Do not edit `FullPlayerScreen.tsx`, `FullPlayerActionRow.tsx`, `useFeatureGate.ts`, `useMakeClipForm.ts`, or string catalogs.
