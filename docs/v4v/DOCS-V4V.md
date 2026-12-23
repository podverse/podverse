# V4V (Value for Value)

V4V is a broad feature that supports multiple payment types. Documentation is grouped by payment
implementation.

To send a boost from the website or the phone, start with
[SENDING-BOOSTS.md](SENDING-BOOSTS.md). That guide covers a Lightning wallet, funding it from an
exchange withdrawal, and connecting Nostr Wallet Connect on the phone or WebLN on the website.

## Payment types

- **Bitcoin / Lightning (LND):**
  - Send a boost on local regtest: [LOCAL-V4V-TESTNET-WALKTHROUGH.md](bitcoin/lnd/LOCAL-V4V-TESTNET-WALKTHROUGH.md)
  - Run and troubleshoot the Nigiri stack: [LOCAL-LIGHTNING.md](bitcoin/lnd/LOCAL-LIGHTNING.md)
  - MetaBoost, LNURL, and keysend behavior: [V4V-METABOOST-LNURL.md](bitcoin/lnd/V4V-METABOOST-LNURL.md)
  - Pipeline diagrams: [V4V-BITCOIN-LN-SETUP-DIAGRAM.md](bitcoin/lnd/V4V-BITCOIN-LN-SETUP-DIAGRAM.md)
- **Donate (`/donate`) vs channel/item MetaBoost:** The **Donate** app flow uses MetaBoost **mb-v1** only.
  Channel and item boosts post `mbrss-v1` or `mb-v1` to match the show. See [apps/web/ENV.md](/apps/web/ENV.md) for `NEXT_PUBLIC_APP_VALUE_METABOOST_*` on `/donate`.
- **MetaBoost boost messages:** After split payments, Podverse posts one boost message to the channel’s
  `metaBoost` URL once the largest split recipient’s payment succeeds.

## Boostagram support status

A boostagram is a manual Value-for-Value payment. The previous app sent Lightning keysend only.
This app stores lightning recipients from the feed and sends manual boosts on the web and on
mobile. Streaming sats are not part of this app.

### Previous app

`convertValueTagIntoValueTransactions` accepts a value tag only when `type` is `lightning` and
`method` is `keysend`. Anything else is rejected, and the error names that pair as the only one
accepted. `v4vGetActiveValueTag` selects that pair. `extractV4VValueTags` uses the episode value
list when it has entries, and the channel value list otherwise.

Payments go out through Alby’s multi-keysend API. The previous app supports Alby keysend payments
and has no Lightning Address (`lnaddress`) send path.

Streaming sats live in that app (`saveStreamingValueTransactionsToTransactionQueue`,
`v4vStreaming.ts`). This app does not add streaming sats. Manual boostagrams are the payment.
Time-split rows stay stored and are not a send path.

### Stored recipients

`compatChannelValueDtos` and `compatItemValueDtos` store value recipients from the RSS parse. A
node recipient stays keysend. A Lightning Address recipient is its own block. PayPal, Patreon,
and Buy Me a Coffee stay their own blocks. When one lightning value includes both a node
recipient and a Lightning Address recipient, both blocks are stored. A node-only value stays on
the feed’s method, so keysend stays keysend. A lightning value that sits beside another value
type is split the same way. Parsing again removes recipient rows the feed no longer includes.

Each recipient keeps `type`, `address`, `split`, `name`, `custom_key`, `custom_value`, and
`fee`.

Channel detail (`channelGetOneRelations`) returns `channel_values`, recipients, and
`channel_meta_boost`. Item detail (`itemGetOneRelations`) returns `item_values`. List payloads
omit those arrays. Playback refetches an item when `item_values` is missing
(`playbackContentRepository.ensureItemValues`).

Add by RSS maps the same blocks in `buildAddByRssBoostChannel` and does not use the database
value tables. The boost gate reads value rows.

### Web

`apps/web/src/components/Boost/` is the boost form. `useBoostPayments.ts` pays a recipient with
`recipient_type` `lnaddress` by Lightning Address invoice, and a recipient with `recipient_type`
`node` by WebLN keysend. It does not switch one recipient to the other method.

With no channel MetaBoost URL, keysend still sends and attaches bLIP-0010. Lightning Address
payments still send, without message metadata. See
[bitcoin/lnd/V4V-METABOOST-LNURL.md](bitcoin/lnd/V4V-METABOOST-LNURL.md).

After the largest split succeeds, one MetaBoost message is posted when the channel has a
MetaBoost URL: `mbrss-v1` for a channel or item boost, and `mb-v1` when the show uses that
standard.

A local switch can simulate a boost without sending sats. Set `LOCAL_BOOST_SKIP_PAYMENT` in
the home `value-for-value.env` override. `make local_env_setup` writes
`NEXT_PUBLIC_LOCAL_BOOST_SKIP_PAYMENT` for the website. When the value is `require-wallet`,
`skip-wallet`, or `true`, and `NODE_ENV` is not `production`, the form names that developer
mode and says payments will not be sent. `require-wallet` still locks the form until a wallet
is connected. `skip-wallet` and `true` leave the amount editable without a wallet. Submit does
not open WebLN. When a MetaBoost post would have followed a successful largest split, it posts
the message with the sats typed in the form. Donate uses the same path and posts mb-v1. A
boost with no MetaBoost URL still simulates success and does not open the wallet. A production
build ignores the switch.

Until the selected method can pay, the amount, name, and message stay visible and locked.
Set Up stays available.

The public message list is on the web channel and item pages that render `BoostMessagesSection`.

The form keeps tabs for PayPal, Patreon, and Buy Me a Coffee. Those value types are not sent as
lightning.

### Mobile

`BoostSheet` (`apps/mobile/src/components/boost/BoostSheet.tsx`) collects amount, name, and
message. Submit sends the boost through the connected Lightning wallet, then posts the MetaBoost
message when the largest split succeeded.

The same home switch simulates that payment on mobile. `make local_env_setup` writes
`EXPO_PUBLIC_LOCAL_BOOST_SKIP_PAYMENT` from `LOCAL_BOOST_SKIP_PAYMENT`. When that value is
`require-wallet`, `skip-wallet`, or `true`, and the build is not production, Submit does not
open the wallet. `require-wallet` still needs a connected wallet. `skip-wallet` and `true` let
Submit proceed without a wallet. When the sheet would post an mbrss-v1 or mb-v1 message, it
posts with the sats typed in the sheet. The person must be signed in. A MetaBoost capability
check must already have succeeded when the show has that URL. A channel with no MetaBoost URL
still simulates success and does not open the wallet.

Boost buttons call `useBoostSheet` from the full player, including while another device is
playing, and from podcast, episode, clip, artist, album, and track detail, including the Add by
RSS home, episode, track, and livestream screens. A clip page boosts the parent episode.

`getBoostEligibilityForContent` is what shows the boost action on those screens.
`canShowBoostAction` is true when the effective value list has a known payment rail, or when
the channel has a value row and the MetaBoost standard is `mbrss-v1` or `mb-v1`. The effective
list is the item value rows when that list is non-empty, and the channel value rows otherwise.
`canShowBoostMessagesTab` needs `mbrss-v1`. A PayPal-only channel shows Boost.

Mobile depends on `@podverse/v4v-metaboost` and `@podverse/v4v-btc-ln`. Connect lives on the
value screen and uses Nostr Wallet Connect. See [Wallet security](#wallet-security).

### Left unchanged

- Streaming sats are not a feature of this app.
- PayPal, Patreon, and Buy Me a Coffee value blocks stay as they are.
- `/donate` stays MetaBoost mb-v1. It is separate from channel and item boosts.

## Wallet security

The phone pays Lightning with Nostr Wallet Connect. The website pays Lightning with WebLN.
Dollars, stablecoins, and Ethereum are later rails. They do not inherit sats, NWC, BOLT11, or
the Lightning budget.

### Security bar

- Podverse servers, logs, analytics, error reports, and other people never receive a key that
  can sign or send.
- The website never holds an NWC secret: not in localStorage, sessionStorage, memory, a paste
  field, a URL, or a disconnect path that reads one. WebLN is the only Lightning method there.
  `clearStoredNwcBrowserSecrets` deletes leftover website keys and does not read them.
- The phone's durable copy of the secret is only in the OS secure store, and that store is left
  out of backups and device transfer. While the person is signed in, a copy also sits in
  JavaScript memory. See [Accepted risks](#accepted-risks).
- Sign-out wins over a save that is still finishing. The next account cannot pay with the
  previous account's wallet, including after a crash between the wallet clear and the token
  delete.
- A callback or deep link is not proof of approval and never carries a secret.
- A payment counts as made only with proof the payee can check.

### Where the phone keeps the secret

`apps/mobile/src/v4v/nwc/nwcSecretStore.ts` writes three SecureStore keys:
`v4v.nwc.connection` (the spending secret), `v4v.nwc.pending` (an approval that has not come
back), and `v4v.nwc.display` (balance, address, and capabilities, with no secret). Each record
uses `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`. There is no `requireAuthentication` on the item.

The connection and the pending approval each store the account `id_text` of the person who
saved them. That account owns the wallet. A different person on the same phone does not.

On Android, the `expo-secure-store` plugin in `apps/mobile/app.config.ts`
(`configureAndroidBackup`) sets `android:fullBackupContent` and `android:dataExtractionRules`
to the module rules that omit the SecureStore shared preferences from cloud backup and device
transfer. On iOS, the same keychain class stays on this device. The keychain can outlive an
uninstall, so app storage holds an install marker, `v4v.nwc.install`. A missing marker means
those wallet keys are deleted.

### When the phone clears it

Every clear drops the in-memory wallet (`disconnectNwc`) and then the stored connection
(`clearNwcDeviceConnection`). A failure in one step still runs the other. A token refresh does
not clear the wallet.

- **Sign-out.** `clearSession` in `apps/mobile/src/auth/AuthProvider.tsx` clears the wallet
  before it deletes tokens. A crash between those steps leaves no secret.
- **Sign-in.** `setTokens` with `replacingSession` clears the wallet before the new tokens are
  published, and before the first authenticated render.
- **Startup with no session.** `hydrateFromSecureStorage` clears the wallet when there is no
  access token, before the status becomes `anonymous`.
- **Fresh install.** `wipeWalletOnFreshInstall` runs on every cold start. A missing install
  marker deletes the wallet keys. A failed marker read deletes nothing, so the next launch can
  try again.
- **Owner mismatch.** A stored connection with a missing or different account `id_text` is not a
  payment provider. `releaseStoredWallet` clears the record.

Wallet setup (connect, paste, Alby Hub, and resume) requires sign-in. Signed out, those screens
show a sign-in prompt and do not keep a connection.

On cold start, `hydrateFromSecureStorage` calls `resumeNwcApproval()` after the stored token and
cached account snapshot are loaded. A pending approval saved before the app was backgrounded or
stopped listens again while its approval window remains, and is cleared as `timed_out` once the
window has passed. Startup does not resume it without a cached account snapshot, because the
owner check would otherwise see no account.

### What proves a payment

An invoice payment counts only when the wallet returns a preimage whose SHA-256 equals the
invoice payment hash. `packages/v4v-btc-ln/src/payments.ts` checks that for WebLN and for NWC. A
missing, malformed, or wrong preimage is `payment_unverified`, and MetaBoost is not posted for
that recipient.

A keysend has no such proof. The sender chooses the preimage, so a matching hash would not show
that the payee received the sats. Keysend success is what the wallet reported (`verified: false`).
MetaBoost may post after a reported keysend.

### Lightning budget and confirmation

The NWC approval link and the Alby Hub link do not request a spending limit. Any limit is the
wallet's. Podverse does not store a budget and does not apply one to any other rail.

Before the phone pays, a Lightning amount of 10,000 sats or more asks for confirmation
(`largeBoostConfirmation` in `apps/mobile/src/lib/boost/mobileBoostRecipients.ts`). Another rail
returns no threshold until that rail names its own amount and unit. It does not reuse sats.

### Accepted risks

- **NIP-04 fallback.** `preferredNwcEncryption` uses NIP-44 v2 when the wallet lists it, and
  NIP-04 otherwise. Requests are signed by the app key, so a relay cannot alter them. NIP-04
  still leaks message length and uses older encryption. Refusing it would cut off older wallets.
- **JavaScript memory.** The secret is in memory while the person is signed in. JavaScript cannot
  wipe a string, so reading the secure store again on every payment would not remove that copy.
  The clears above are what stop the secret from outliving the session.
- **Keysend.** A boost to a node recipient has no proof the payee can check. The result stays
  reported.
- **Content-Security-Policy.** Production sends an enforcing policy. `script-src` and
  `default-src` are omitted so a wallet extension can set `window.webln`. An injected script can
  still reach WebLN. Other environments send the same policy as report-only.
- **Biometrics.** The keychain item is readable after first unlock, without a biometric prompt.
  Asking for biometrics before each payment is a later option.
