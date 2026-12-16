# NWC wallet connect — operator review

Planning note for review. No implementation set yet. Written 2026-12-14.

**This work is planned inside `.llm/plans/completed/786-boost-payment-methods/` (#786).** Its answers
override this note. Sign-out clears connections. NWC also ships on the website. Alby Hub is a
shortcut inside NWC. The boost form uses method chips. The defaults below for the budget, the
relay, and keysend-less wallets still apply.

- https://github.com/podverse/podverse/issues/770
- https://github.com/podverse/podverse/issues/705

Reply with corrections, or say the recommendations below are accepted. The plan set comes after that.

## How it will work

More → Value for Value connects a listener wallet with Nostr Wallet Connect (NIP-47). Alby OAuth goes away. No Alby client id, no client secret, and no registration page.

Two ways to connect, on the value screen and from the boost sheet:

1. **Connect a wallet.** The app makes a key pair, stores the secret in Secure Store, and opens a wallet-approval link (`nostr+walletauth://`) for Alby Go and other NWC apps. It also offers an Alby Hub web link for Hub, which is a site. After approval the wallet returns to `{first deep-link scheme}://nwc/callback`. The app then reads the wallet's info from the relay.
2. **Paste or scan** a `nostr+walletconnect://` string from any NWC wallet.

Connected state shows balance and Lightning Address when the wallet shares them. Either can be missing; the screen uses the existing unavailable copy. Disconnect deletes the stored secret. The copy says the listener can also revoke the connection in the wallet.

If the wallet never returns, returns without approving, the info event does not arrive in time, or the pasted string does not parse, the provider stays disconnected and the screen shows a message. A second tap while a connect is in flight does nothing.

Paying stays on the existing boost path. Invoice recipients use `pay_invoice`. Node recipients use `pay_keysend`, including the boost record. Splits, order, the MetaBoost post, and the local skip switch stay as they are. A wallet that cannot keysend is told so before submit: it can pay Lightning Address recipients only, and the other recipients are skipped the way a failed keysend is today.

`EXPO_PUBLIC_MOBILE_V4V_ENABLED` remains the only switch that shows Value for Value. Builds that leave it unset keep hiding all of this. The four `EXPO_PUBLIC_ALBY_*` values are removed. A phone that still holds Alby tokens from an earlier v5 build drops them on first launch and shows the wallet as disconnected.

## Website

The website pays through the browser wallet extension (WebLN) at the moment of the boost. It has no Alby OAuth and no saved wallet. Alby’s browser extension and Alby Hub already speak WebLN, so a listener who uses those on the site is unaffected.

This change leaves the website on that path. A saved NWC string in the browser, for someone with no extension, would be a separate feature.

## Operator setup

Nothing to register with Alby, and nothing to put in git or in chat.

| Build | What you do |
| --- | --- |
| Local | Value for Value is already on. After the code lands, restart Metro. Connect with Alby Go, Alby Hub, or a pasted connection string. |
| Alpha | On the EAS `preview` environment, set `EXPO_PUBLIC_MOBILE_V4V_ENABLED=1` if it is still unset, then make a new beta build. Expo inlines that value at bundle time. The alpha server env does not reach the phone. The Dec 10 note on #705 recorded this as unset. |
| Internal dev client | Same decision as local until you say otherwise. |
| Store production | Leave Value for Value unset until you want that build to show the wallet screen. |
| Free-software Android | Leave Value for Value unset. The new libraries are JavaScript only. The same change reads `apps/mobile/fdroid/DRIFT.md` and confirms the dependency scan. |

Drop the plan to set `EXPO_PUBLIC_ALBY_OAUTH_CLIENT_ID`. The discovery relay defaults to `wss://relay.getalby.com/v1`. An optional env override exists only if you want a different relay for the one-tap flow. A pasted string carries its own relay.

## Issue 705

#705 asked you to register an Alby OAuth client and set the client id on local and alpha. That registration page now 404s, and #770 replaces that approach.

After you accept this note, the #705 body should be rewritten to say: do not register a client; the phone connects with NWC under #770; the remaining alpha step is `EXPO_PUBLIC_MOBILE_V4V_ENABLED=1` on EAS `preview` and a new beta build. The earlier planning note at `.llm/plans/active/alby-oauth-client-deferred/00-SUMMARY.md` gets the same pointer. This chat will not edit the GitHub issue until you accept.

## Recommendations

1. **Clear the wallet secret on sign-out and on account switch.** It can spend money. The next account on the phone should not boost from the previous person’s wallet. Today’s Alby tokens survive sign-out; this is a deliberate change.
2. **Leave the spending limit to the wallet.** The approval screen in Alby Go and Alby Hub already asks the listener to set a budget.
3. **Default relay, optional override.** `wss://relay.getalby.com/v1`, overridable by env, left unset for normal builds.
4. **One connect action, plus paste or scan, plus an Alby Hub web link.** If no installed app handles the link, the screen says so and the paste field stays available.
5. **Keysend-less wallets are allowed in the beta**, with the warning before submit. A side channel such as BoostBox stays out of this change. Many shows pay node addresses by keysend, so those wallets will not pay those recipients.
6. **Remove Alby OAuth.** No client id to keep for existing Alby Account users.

## Open questions

Answer these before the plan set. The recommendations above are the defaults if you accept them as a group.

1. Clear the NWC secret on sign-out, or keep it on the phone the way Alby tokens do today?
2. Should the approval link suggest a budget, and if so what amount and renewal, or leave the budget to the wallet?
3. Is the Alby relay the right default, with an optional env override?
4. Are the three connect actions (wallet link, paste or scan, Alby Hub web link) the right set?
5. Is “Lightning Address recipients only” acceptable for wallets that cannot keysend, for the beta?
6. Store builds that turn Value for Value on will show a screen that names third-party wallets (Alby Go, Alby Hub, and a generic wallet link). Confirm that is acceptable for App Store and Play review.
7. Should a saved NWC connection on the website be a follow-up issue, or is the browser wallet enough?
