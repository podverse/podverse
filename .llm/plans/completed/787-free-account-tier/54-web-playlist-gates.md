**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R49

## Runs after

23, 50

## Files

apps/web/src/app/playlist/create/PlaylistCreatePageForm.tsx
apps/web/src/app/playlist/edit/[playlist_id]/PlaylistEditPageForm.tsx
apps/web/src/components/Modal/ModalPlaylistAddTo.tsx
apps/web/e2e/playlist-create-lapsed.spec.ts

## Tests

Add `apps/web/e2e/playlist-create-lapsed.spec.ts`. Leave `membership-gating.spec.ts` on the Trial-plus-mocked-403 path. That user is a member, so `blockUnlessMember` must not skip the POST. No API integration test. No Maestro flow. Plan 23 locks the API flags.

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Create, edit, and add stay membership

There is no playlist key in `FEATURE_REQUIRED_TIER`. Do not add one. Do not edit `accessTier.ts`. Use `blockUnlessMember` from plan 50.

Call it at the start of the write, before the request, after any signed-out login return that is already there:

- `PlaylistCreatePageForm` `onSubmit`, before `reqPlaylistCreate`.
- `PlaylistEditPageForm` `onSubmit`, before `reqPlaylistEdit`.
- The handler in `ModalPlaylistAddTo` that calls `addResource`, before `addResource`.

When `blockUnlessMember` returns true, return. Do not POST. Keep `tryHandleMembershipGateError` on the catch so a member who is still refused (and the mocked 403 in `membership-gating.spec.ts`) still gets plan 50's dialog.

## View, delete, and like stay free

Do not call `blockUnlessMember` on:

- `PlaylistForm` `handleDelete` (`reqPlaylistDelete`)
- the remove helpers in `ModalPlaylistAddTo` (`removeAddByRss` and the other `reqPlaylistResource*Delete` calls)
- `useCatalogLikesBatch`, `useLikesAddByRssBatch`, or `useLikesClipBatch` (`reqPlaylistToggleLike`)

Do not edit those like hooks. Playlist reads and the likes-membership read stay ungated.

## Playwright

`apps/web/e2e/playlist-create-lapsed.spec.ts`. Log in as `e2e-api-keys-expired@example.com` the way `settings-developer.spec.ts` does. Do not paste a password.

Open `/playlist/create`. Fill the title with `Lapsed playlist`. Click the submit button (name `Submit`). The dialog name is `Membership Expired`. No POST whose path ends with `/playlist` (method POST). The URL stays `/playlist/create`. `capturePageLoad` with `scrollToElement` the dialog.

## Out of this plan

Do not edit string catalogs, the API, or the membership modal.
