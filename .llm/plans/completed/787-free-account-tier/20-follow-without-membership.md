**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R76, R84

## Runs after

none

## Files

apps/api/src/controllers/account/accountFollowingChannel.ts
apps/api/src/controllers/account/accountFollowingPerson.ts
apps/api/src/controllers/account/accountFollowingPlaylist.ts
apps/api/src/controllers/account/accountFollowingAccount.ts
apps/api/src/lib/tasteSubscribeSeed.ts
apps/api/src/test/account-follows-notifications.test.ts

## Tests

Update `apps/api/src/test/account-follows-notifications.test.ts`. `apps/api/src/test/subscribe-taste-seed.integration.test.ts` must still seed for a valid membership. No Playwright spec or Maestro flow. Do not edit `apps/api/src/test/api-key-auth.integration.test.ts`; that file already locks that a key ignores `skipMembershipStatus`.

## Release scratchpad

## A signed-in account can follow without a membership

- Surfaces: api
- Change: A session can follow a channel (one or many), a person, a playlist, or another account without a valid membership. Unfollow was already allowed. The follow does not create notification rows unless the account still has a valid membership and the notifications capability. Taste seeding still uses the existing listen rule, so a lapsed account does not seed and a Trial or Premium account still does. An API key still requires a valid membership on every route.
- Who notices: a signed-in person whose Trial or Premium has lapsed, when they subscribe or follow.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Session follow

Set `skipMembershipStatus: true` on these handlers. Leave `apiKeyAccess` as it is (`subscriptions` / `create`).

- `AccountFollowingChannelController.followChannel`
- `AccountFollowingChannelController.followChannelsBulk`
- `AccountFollowingPersonController.followPerson`
- `AccountFollowingPlaylistController.followPlaylist`
- `AccountFollowingAccountController.followAccount`

Unfollow handlers already use `skipMembershipStatus: true`. Do not change them. Do not change list reads.

`verifyApiKeyAndMembership` in `apps/api/src/lib/auth/index.ts` sets `enforceMembership: true` on every key, including where the session skips. Do not change that function. A lapsed account's key still gets `403` `membership_expired` on follow.

Rewrite the comment above `followChannelsBulk` so it describes the session rule as it stands: a session may follow without a valid membership; an API key may not. Do not narrate the old requirement.

The follow limit stays in `assertNewFollowAllowed` (`packages/orm/src/services/account/accountFollowLimit.ts`). Do not edit that file or `accountTrust.ts`. A stored `max_follows` still wins; an empty column still uses `DEFAULT_MAX_FOLLOWS` (500). `FollowLimitReachedError` still returns `403` `follow_limit_reached`.

## Notifications stay off this path (R84)

`followChannel`, `followChannelsBulk`, and `followPerson` create notification rows when `auto_enable_on_subscribe` is on (`createNotificationChannelForFollow`, `AccountNotificationPersonService.enable`). That write stays behind the same rule as `AccountNotificationChannelController.create`: `hasValidMembership` and `accountHasCapability` for `ACCOUNT_ENTITLEMENT_CAPABILITY.allowNotifications`.

Load the account the way `resolveAccountStoresListens` does. If the check is false, skip the notification write and still return the follow success (`201`, or `200` for bulk). Do not answer `403` for the follow. One check per request is enough for bulk; skip every notification create in that request when it fails.

Playlist follow and account follow have no notification side effect. Do not add one.

## Taste

`storesListensFromAuthenticatedUser` is false when the gate did not set `account_membership_id`. After this change the follow gate does not set it, so channel follow and bulk follow must call `resolveAccountStoresListens(account.id)` and pass that boolean to `seedTasteFromSubscriptions`. Do not pass `true` for a lapsed account. A valid Trial or Premium account keeps the result that helper already returns. Do not call it from person, playlist, or account follow.

## Tests

In `account-follows-notifications.test.ts`:

- The bulk case "returns 403 when the membership has expired, matching single follow" becomes a success: status `200`, `followChannelsBulk` called, body not `membership_expired`.
- Add the same expired-session success for `POST /follow/channel`, `POST /follow/person`, `POST /follow/playlist`, and `POST /follow/account` (the status each member case already expects, and the follow mock called).
- With `auto_enable_on_subscribe` on and the membership expired, channel follow, bulk follow, and person follow do not call the notification create or enable mock.
- The existing member cases that create notification rows when the flag is on stay as they are.

`subscribe-taste-seed.integration.test.ts` follows as a member. It must still seed. Change it only if the member path stopped calling `seedTasteFromSubscriptions`.
