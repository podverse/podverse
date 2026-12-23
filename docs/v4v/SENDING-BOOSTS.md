# Sending a Lightning boost

This is how a person sends a small boost with the website and the phone app in
this repository. It is written for someone running a fork. It names no deployment, no account,
and no secret.

A boost here is a Lightning payment in satoshis. The apps do not send an on-chain Bitcoin
transaction, and they do not connect to a crypto exchange.

Developer setup for a local Lightning node is a different task. See
[LOCAL-V4V-TESTNET-WALKTHROUGH.md](bitcoin/lnd/LOCAL-V4V-TESTNET-WALKTHROUGH.md) and
[DOCS-V4V.md](DOCS-V4V.md).

## What you connect

You connect a Lightning wallet that you control.

| Surface | How it pays                   | What the wallet must speak                                     |
| ------- | ----------------------------- | -------------------------------------------------------------- |
| Phone   | Nostr Wallet Connect (NIP-47) | `pay_invoice`. `pay_keysend` when the show pays a node address |
| Website | WebLN in the browser          | `sendPayment`. `keysend` when the show pays a node address     |

The phone and the website do not share one saved login. Connecting on the phone does not connect
the website, and the other way around.

The phone stores the wallet connection in the device keychain. The website never stores a Nostr
Wallet Connect secret. On the website, the browser wallet approves each visit. See
[Wallet security](DOCS-V4V.md#wallet-security).

A Podverse account is separate from the wallet. Wallet setup and sending a boost both require
that account to be signed in. Boosts hides wallet setup until the listener accepts the current
Boosts agreement. The app also asks for that agreement before a payment. Signing out on the
phone removes the saved wallet connection. If a later agreement version appears, a wallet that
is already connected can still be disconnected.

## Fund the wallet from an exchange

An exchange withdrawal pays a Bitcoin address. Use that withdrawal to fund the Lightning wallet,
then connect the wallet.

1. Create the Lightning wallet before the withdrawal. The phone's **Alby Hub** button expects an
   [Alby Hub](https://albyhub.com/). Any other wallet that can give you a
   `nostr+walletconnect://` connection link also works on the phone. The website needs a WebLN
   browser wallet. The [Alby browser extension](https://getalby.com/) is one that speaks WebLN and
   can use the same Hub.
2. In the wallet, copy the **on-chain** receive address. That address starts like a normal
   Bitcoin address. A Lightning invoice and a Lightning Address are different, and an exchange
   that only withdraws on-chain cannot pay them.
   In Alby Hub, open **Wallet**, then **Receive**, and choose the on-chain option. The same
   address is under **Node**, **Advanced**, **Deposit Bitcoin**. Alby documents this in
   [On-chain Balance](https://guides.getalby.com/user-guide/alby-hub/node/on-chain-balance) and
   [Receive](https://guides.getalby.com/user-guide/alby-hub/wallet/receive).
3. On the exchange, withdraw a small amount of Bitcoin on the Bitcoin network to that address.
   Wait until the wallet shows the deposit. Alby's guide allows up to six confirmations.
4. Move the deposit into a **Lightning balance**. An on-chain balance cannot pay a boost. In
   Alby Hub, open a channel with that on-chain balance. Alby documents this in
   [Increase Lightning Balance with on-chain bitcoin](https://guides.getalby.com/user-guide/alby-hub/node/advanced-increase-lightning-balance-with-on-chain-bitcoin).
   Another wallet has its own channel or swap step. Wait until the Lightning balance is at least
   the amount you want to send.

Keep the wallet's recovery phrase in the wallet's own backup. Do not put it, or a
`nostr+walletconnect://` string, in git, in a screenshot, or in a chat.

## Connect the phone

Boost shows when the feed has a known payment rail. The home file is `value-for-value.env`.
Unset leaves a rail on. `0` turns that rail off. `make local_env_setup` writes
`NEXT_PUBLIC_BOOST_LIGHTNING_ENABLED`, `NEXT_PUBLIC_BOOST_PAYPAL_ENABLED`,
`NEXT_PUBLIC_BOOST_PATREON_ENABLED`, and `NEXT_PUBLIC_BOOST_BUYMEACOFFEE_ENABLED` for the
website, and the matching `EXPO_PUBLIC_*` keys for the phone. Expo reads the phone values when
the bundle is built. A rail that is off still appears on the Boost form, with a sentence that
the payment is not supported on this app, and the amount stays locked. Value for Value stays
on while any rail is on. Boosts, Donate, and the account menu stay available while any rail is
on. A payment method whose rail is off stays listed as not supported on this app. A store build
that must not offer Bitcoin sets `BOOST_LIGHTNING_ENABLED=0`.

1. Sign in.
2. Open **More → Boosts**. Until the current agreement is accepted, Boosts explains the feature
   and asks the listener to read the agreement. Wallet setup stays hidden.
3. Open the agreement, check **I agree to these terms.**, then tap **Accept**. **Cancel**
   leaves without saving. The agreement is `/boosts/agreement` on the website, and a screen
   opened from Boosts or the boost sheet on the phone.
4. On **NWC**, tap **Set Up**. The screen title is **Lightning Wallet**.
5. Connect in one of these ways:
   - **On This Phone**, then **Connect a Wallet**, opens `nostr+walletauth://` for an installed
     Nostr Wallet Connect app, such as Alby Go. Approve the connection in that app. Any spending
     limit is the wallet's.
   - **Paste a Link**, then **Use This Link**, sends a `nostr+walletconnect://` link from any
     Nostr Wallet Connect wallet. When no app opens, the message is **No wallet opened. Paste a
     connection link instead.**
   - A divider, then **Alby Hub**, then **Connect Alby Hub**, opens a screen that explains the
     browser handoff. It says the next button opens Alby Hub in the default browser, that the
     listener has 10 minutes to finish setup, and that the connection may take a moment after
     returning. Tap **Open Alby Hub** to open `https://my.albyhub.com/apps/new` for a Hub you can
     sign into in the browser. While waiting, the screen shows a spinner, **Waiting for Alby Hub
     to approve.**, and a live time remaining. **Cancel** (or going back) ends the pending
     approval without removing a saved wallet. Approve the app in the browser, return to this app,
     and wait. The phone learns about the approval from the relay. It does not treat the browser's
     return as proof.

   The screen shows the wallet app, then the pasted link, then Alby Hub after the divider.

6. Wait until the screen says **Connected**. Balance and a Lightning Address appear when the
   wallet shares them. Either one can be missing. Returning to the app after the 10-minute
   deadline shows **The wallet did not respond. Try again.** and lets the listener retry. If the
   phone stopped the app while the browser was open, the next cold start with the same signed-in
   account resumes a pending approval while its window remains.

The connection asks the wallet for `pay_invoice`, `pay_keysend`, `get_balance`, and `get_info`.
A wallet that can pay invoices and cannot keysend still connects. Before you send, the boost
sheet says **This wallet cannot pay node addresses. Lightning Address recipients can still be
paid.**

**Disconnect** removes the connection on this phone. Revoke the same connection in the wallet.
The next account on the phone does not keep the previous account's wallet.

The one-tap **Connect a Wallet** flow uses `wss://relay.getalby.com/v1` unless the build sets
`EXPO_PUBLIC_NWC_RELAY_URL` to another `wss://` relay. A pasted link uses the relay inside
that link.

## Connect the website

1. Install a WebLN browser wallet and unlock it.
2. Sign in on the site.
3. Open **Boosts** from the account menu (`/boosts`). Accept the current agreement first.
   Wallet setup stays hidden until that Yes is saved.
4. On **WebLN**, tap **Set Up** and allow the site in the extension.

When the wallet is connected, Boosts shows the wallet alias, the balance, and the node public
key when the extension returns them. WebLN does not return a Lightning Address, so that row
stays hidden. A missing balance uses **Balance is unavailable right now.** The boost form shows
the connected balance when the wallet reports one.

The site asks the extension only for `enable`, `isEnabled`, `getInfo`, `getBalance`,
`sendPayment`, and `keysend`. Opening Boosts reads the wallet with `isEnabled` and does not
call `enable`. Each payment, including a retry, asks the person to approve in the wallet.

The boost form's **Set Up** control opens Boosts. It does not add a Back to Boost control.
The amount and message stay in the browser for the next Boost. The site lists WebLN only. It
has no field for a Nostr Wallet Connect link.

## Send

Open a show whose feed has a Lightning recipient (`podcast:value` with a node address or a
Lightning Address). The boost action stays hidden when the show has neither that recipient nor
a supported MetaBoost tag.

On the phone, Boost is on the full player, including while another device is playing, and on
podcast, episode, clip, album, track, and artist pages, including Add by RSS. A clip page
boosts the parent episode. On the website, Boost is on the desktop player bar, the full-screen
player, and the channel and item pages that render the boost form. The narrow website bar does
not show Boost. Opening Boost keeps that destination if playback later moves to another item.

1. Open Boost.
2. Enter a small amount in satoshis. A name and a message are optional.
3. Submit, and approve the payment in the wallet.

The recipient table lists each payee by name, with the percent and amount. The address and the other value-tag fields stay hidden until **Show More**. **Show Less** hides them again.

When the name and message fields are shown, **How This Works** sits under the message. Opening it explains whether the name and message travel with MetaBoost, a Lightning node payment, or a Lightning Address payment. MetaBoost also shows where the creator receives the message, and the Terms of Service when the creator published one.

The form remembers the last valid amount for the payment method currently selected, and the
sender name, on this device or in this browser. Opening Boost again shows that method's amount
and the saved name. A method with nothing stored starts at 1. The message stays for that visit
only.

On the phone, an amount of 10,000 sats or more asks for confirmation before it pays.

The app pays a Lightning Address by invoice and a node address by keysend. It does not switch
one recipient to the other method. When a show splits a boost across several recipients, each
recipient is its own payment.

After every recipient settles, the website and the phone replace the form with a summary.
Success means every recipient was paid. Partial success means some paid and some failed.
Failure means none paid. Failed rows keep the error and a **Retry** button. Partial success
and failure also offer **Retry All Failed**, which pays only the rows that are still failed
and does not pay a succeeded row again. Full success offers **Done**. A MetaBoost message that
already posted is not posted again. If the largest split succeeds only on retry, the message
posts once then. Full success plays a short fireworks burst unless the device or browser asks
for reduced motion.

A public message is posted only when the show has a MetaBoost URL and the largest split
succeeds. A show with Lightning recipients and no MetaBoost URL can still be paid. The message
list stays empty until the show publishes that URL.

Streaming payments are not part of this app. PayPal, Patreon, and Buy Me a Coffee stay on their
own tabs and are not Lightning.

## Try the form without spending

A local switch can simulate a boost without sending sats. Set
`LOCAL_BOOST_SKIP_PAYMENT` in the home `value-for-value.env` override, then run
`make local_env_setup`. That writes `NEXT_PUBLIC_LOCAL_BOOST_SKIP_PAYMENT` for the website and
`EXPO_PUBLIC_LOCAL_BOOST_SKIP_PAYMENT` for the phone. Production builds ignore it.
`require-wallet` still needs a connected wallet, then Submit simulates the payment.
`skip-wallet` lets a simulated boost go through without a wallet. `true` is an alias of
`skip-wallet`. Empty keeps the wallet. Local seed feeds use stand-in node addresses, so a real
wallet payment against those feeds does not settle. Details are in
[DOCS-V4V.md](DOCS-V4V.md) and [QUICKSTART.md](/docs/QUICKSTART.md).

## Where the code lives

| Piece                           | Path                                                                                                                    |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Phone Boosts and wallet connect | `apps/mobile/src/screens/v4v/`                                                                                          |
| Phone boost sheet               | `apps/mobile/src/components/boost/`                                                                                     |
| Website Boosts page             | `apps/web/src/app/boosts/`                                                                                              |
| Website boost form              | `apps/web/src/components/Boost/`                                                                                        |
| Website WebLN                   | `apps/web/src/utils/value/webln.ts`                                                                                     |
| Nostr Wallet Connect            | `packages/v4v-btc-ln/src/nwcApproval.ts`                                                                                |
| Boost rail flags                | `BOOST_LIGHTNING_ENABLED` and the other `BOOST_*_ENABLED` keys in `dev/env-overrides/local/value-for-value.env.example` |
| Approval relay override         | `EXPO_PUBLIC_NWC_RELAY_URL` in `apps/mobile/.env.example`                                                               |
