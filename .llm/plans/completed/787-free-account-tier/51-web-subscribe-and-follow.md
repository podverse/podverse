**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R11, R13, R17

## Runs after

10, 20

## Files

apps/web/e2e/subscribe-lapsed.spec.ts

## Tests

Add `apps/web/e2e/subscribe-lapsed.spec.ts`. No API integration test. No Maestro flow. Do not edit `apps/api`. Plan 20 already covers the follow routes.

## Release scratchpad

none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## What stays a request

Plan 10 sets `subscribe_sync`, `follow_person`, `follow_playlist`, and `follow_account` to `account`. Plan 20 lets a session follow a channel, a person, a playlist, or an account without a valid membership. Unfollow already skips membership.

Do not call `blockUnlessMember`, `blockUnlessFeature`, or `evaluateFeature` on these buttons. A signed-in free or lapsed account posts the follow. A follow-limit 403 still goes through `tryHandleMembershipGateError` (plan 50's limit dialog, no renew button).

Signed out stays a login dialog. Do not turn that into the membership dialog.

- `SubscribeButton` `toggleSubscribe`, `toggleSubscribePlaylist`, and `toggleFollowAccount`: when `loggedInAccount` is missing, keep `setModalLoginRequired` with `tInstructions('login_to_subscribe')`. Unsubscribe and unfollow stay the existing unfollow calls, including the artist album prompt. Do not open a membership dialog before those calls.
- `PersonPageClient` `follow`: when signed out, keep `setModalAuthLogin`. Follow and unfollow stay the existing person routes. Do not open a membership dialog first.
- The quiet push register after a channel subscribe stays in its existing catch. Do not remove `tryHandleMembershipGateError` there. Plan 56 owns notification enable.

There is no seeded person page. Do not add a person fixture. The podcast button is the Playwright proof. The same file's playlist and profile buttons follow the rule above. `PersonPageClient` follows it too.

## Playwright

`apps/web/e2e/subscribe-lapsed.spec.ts`. Podcast page `/podcast/e2ePodChnl001`. The Subscribe button name is `Subscribe`. The unfollow label is `Unsubscribe`. Log in the way `settings-developer.spec.ts` logs in. Use `e2e-api-keys-expired@example.com` for the lapsed account. Do not paste a password into the plan or a new helper. Reuse that spec's login function or `loginSeedUser` from `e2e/helpers/addByRSSCredentials.ts` only for the seeded Trial user if you add a signed-out contrast that does not need it.

- Signed out: open the podcast page, click Subscribe, the login dialog is visible, and no request posts to a path ending in `/account/follow/channel`. `capturePageLoad` with `scrollToElement` the dialog.
- Lapsed: log in as `e2e-api-keys-expired@example.com`, unfollow that channel first with `unfollowChannelOnServer` from `e2e/helpers/channelFollows.ts` so the button starts as Subscribe. Click Subscribe. The follow POST returns ok. The button name becomes Unsubscribe. The membership dialog is not visible (no dialog named `Membership Expired` and no dialog named `Premium Required`). `capturePageLoad` with `scrollToElement` the Subscribe control after it reads Unsubscribe. Cleanup: unfollow on the server.

Do not edit `SubscribeButton.tsx` or `PersonPageClient.tsx` unless one of them already calls `evaluateFeature` or `blockUnlessFeature`. Today neither does. If you find that call, remove it and add the file here.

## Out of this plan

Do not edit the membership modal, string catalogs, queue pages, or the API.
