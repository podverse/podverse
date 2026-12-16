**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

## Rows

R1, R2, R3, R51

## Runs after

24, 50

## Files

apps/web/src/components/Modal/ModalClip.tsx
apps/web/src/components/Clip/ClipForm.tsx
apps/web/src/app/clip/edit/[clip_id]/ClipEditPageForm.tsx
apps/web/e2e/clip-create-lapsed.spec.ts

## Tests

Add `apps/web/e2e/clip-create-lapsed.spec.ts`. No API integration test. No Maestro flow. Plan 24 locks create, update, and delete on the API. Do not edit `clip.test.ts`. Leave `clip-editor-modal.spec.ts` on the member path.

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Create and edit

`clip_authoring` stays `membership` (plan 10). After the existing signed-out login return, call `blockUnlessFeature('clip_authoring')` and return when it is true, before the request:

- `ModalClip` `onSubmit`, before `reqClipCreate`. The signed-out fill in `ClipForm` stays (`login_to_create_clips` and the login button). Do not replace that fill with the membership dialog.
- `ClipEditPageForm` `onSubmit`, before `reqClipUpdate`.

Keep `tryHandleMembershipGateError` on the catch.

## Delete stays free

Do not call `blockUnlessFeature` in `ClipForm` `handleDelete` or `RemovedClipPage`'s delete. Both already call `reqClipDelete`, which skips membership. Leave those catches as they are.

## Playwright

`apps/web/e2e/clip-create-lapsed.spec.ts`. Log in as `e2e-api-keys-expired@example.com` the way `settings-developer.spec.ts` does. Do not paste a password.

Follow the open path in `clip-editor-modal.spec.ts`: go to `/episode/${E2E_EMBED_VIDEO_ITEM_ID_TEXT}` from `e2e/helpers/seedConstants.ts`, click Play, wait until the player title is visible, click `media-player-clip-button`. The Create Clip dialog opens. Click `Submit` inside it. The membership dialog name is `Membership Expired`. No POST whose path ends with `/clip`. `capturePageLoad` with `scrollToElement` the membership dialog.

## Out of this plan

Do not edit string catalogs, the API, the player clip button, or the membership modal. Delete stays on the existing delete handlers.
