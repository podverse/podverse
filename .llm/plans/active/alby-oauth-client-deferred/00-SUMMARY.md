# Alby OAuth client — deferred

Planning notes, not an implementation set. There is no `COPY-PASTA.md`. Written on 2026-12-10.
Issue: https://github.com/podverse/podverse/issues/705

The operator deferred the Alby account work. Do not register a client or set the id until they
ask.

## What it is

The Alby screen says "Alby is not configured on this build" when
`EXPO_PUBLIC_ALBY_OAUTH_CLIENT_ID` is empty. That is the only switch for Connect. Authorize URL
and API host already fall back to `https://getalby.com/oauth` and `https://api.getalby.com`.
The callback this app sends is `podverse-next://alby/callback`. The requested scopes are
`account:read`, `balance:read`, and `payments:send`. The app sends no client secret.

## Where each build gets the id

| Build | Where the id lives | Status on 2026-12-10 |
| --- | --- | --- |
| Local | Home override, written into `apps/mobile/.env` by `make local_env_setup` | Value for Value is on. The client id is empty, and setup does not copy that key. |
| Alpha testers | EAS `preview` (the `beta` profile, aimed at alpha) | Neither the client id nor `EXPO_PUBLIC_MOBILE_V4V_ENABLED` is set. |
| Internal dev client | EAS `development` | Not checked for a decision. Treat it with local until someone says otherwise. |
| Store production | EAS `production` | Unset until a production client is chosen. |
| Free-software Android | `apps/mobile/fdroid/build.env` | Stays unset while that build must hide Value for Value. |

Alpha server env files do not reach the phone. Do not add the client id there.

## What has to happen first

Register a public client at https://getalby.com/oauth_clients with callback
`podverse-next://alby/callback`. Leave the previous app's client unused. Its callback is
`com.podverse://callback_alby`, and this app only accepts `{scheme}://alby/callback`.

Keep the client secret out of git, chat, and the mobile env.

## Then

- Put `EXPO_PUBLIC_ALBY_OAUTH_CLIENT_ID` in the home Podverse env overrides. Teach
  `make local_env_setup` to write it into `apps/mobile/.env`. An empty value stays empty.
- On the EAS `preview` environment, set that id and `EXPO_PUBLIC_MOBILE_V4V_ENABLED=1`.
  From the repo root, **Podverse Mobile** tab, one variable per command:
  `make mobile_eas_env_set NAME=... VALUE=...`
- Decide `development` and `production` the same way. Leave the free-software build unset.
- Expo inlines `EXPO_PUBLIC_*` at bundle time. Restart Metro for a local check. Alpha needs a
  new beta build.

## Leave as it is

Local Value for Value is already on (`EXPO_PUBLIC_MOBILE_V4V_ENABLED=1` from the home MetaBoost
override). Local MetaBoost boosts can skip the wallet when `LOCAL_BOOST_SKIP_PAYMENT` is true.
Configuring Alby does not change that.
