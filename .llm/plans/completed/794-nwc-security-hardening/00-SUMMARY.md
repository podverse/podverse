# 794 NWC security hardening

**Issue:** #794 (NWC secret boundary). No new issue has been opened for this set. The operator
asked for local plans only: do not open, edit, or comment on any GitHub issue or pull request,
and do not commit or push, unless the message running the plan says so.

**Branch:** `feature/boost-payment-methods`, in this checkout. The boost payment feature is
still uncommitted. This set must finish before that work is committed or merged.

## Why this set exists

The security review of the uncommitted boost payment work returned **Concerns** and said
**do not commit and merge**. Five findings, then the accepted risks this set now hardens:

1. **Blocking: the next account can pay with a leftover wallet.**
   - A wallet connected while signed out survives a later sign-in.
   - `clearSession` in `apps/mobile/src/auth/AuthProvider.tsx` deletes tokens before the wallet.
     If the app dies between the two steps, the wallet secret stays behind.
   - `hydrateFromSecureStorage` sets `anonymous` when there is no token and never clears the wallet.
   - `setTokens` (sign-in) never clears the wallet.
2. **The Android backup claim is false.** `apps/mobile/src/v4v/nwc/nwcSecretStore.ts` says
   SecureStore data is already excluded from cloud backup and device transfer. The
   `expo-secure-store` config plugin is not in `apps/mobile/app.config.ts`, and no backup rules
   exist, so Android's default `allowBackup` applies.
3. **Wallet impersonation during approval.** `isApprovalEvent` in
   `packages/v4v-btc-ln/src/nwcApproval.ts` accepts any verified kind 13194 event tagged to the
   app key. A missing `state` tag is allowed, there is no freshness check, and the wallet picks
   the relays. Anyone who sees the approval link can answer first. Payment success is then taken
   on the wallet's word, and MetaBoost posts a boost record.
4. **A late write can erase a newer connection.** In `settleSecretWrite`, when an older write
   finishes while a newer save is still writing, `store.clear()` can wipe the newer record, and
   an old pending attempt can be rewritten.
5. **Website leftovers and redaction gaps.** The website still carries `NEXT_PUBLIC_NWC_RELAY_URL`
   and docs that describe NWC links and pasted strings. `redactNwcSecretText` misses escaped JSON,
   URL-encoded links, `nsec1` keys, and bare 64-character hex.

Accepted risks this set now hardens: the website has no Content-Security-Policy, so a script
injection reaches WebLN. The wallet's own budget is the only spending limit. The iOS keychain
survives an uninstall. The paste field shows the secret and leaves it on the clipboard.

## Security bar (every plan holds it)

- Podverse servers, logs, analytics, error reports, and other people never receive a key that
  can sign or send.
- The website never holds an NWC secret: not in localStorage, sessionStorage, memory, a paste
  field, a URL, or a disconnect path that reads it. WebLN is the only Lightning method there.
- The phone holds the secret only in the OS secure store, never in backups or device transfer.
- Sign-out wins over a save that is still finishing. The next account cannot pay with the
  previous account's wallet, even after a crash between steps.
- A callback or deep link is not proof of approval and never carries a secret.
- A payment counts as made only with proof the payee can check.

## Settled

The operator settled these before the run. Do not reopen them.

- Wallet setup on the phone requires sign-in. Plan 21.
- The website gets a Content-Security-Policy only when it leaves WebLN, playback, artwork,
  PayPal, and page caching working. Plan 32 states the stops.
- A pasted connection is removed from the clipboard only when the clipboard still holds that
  text. Plan 25.
- Every prompt uses Cursor Grok 4.7. Fast stays off.

## Close

The operator waived the gate on this branch. `AGENTS.md` stays over the 4096-byte always-on budget, matching `develop`. Tests run on `develop` after the operator reviews this branch and merges it.

## Rails

Lightning is the only rail this set changes. `packages/v4v-helpers` already treats a rail key as
an open string (`BoostRailKey`), and a later rail adds its own key. Dollars, stablecoins, and
Ethereum are later rails. They do not inherit sats, NWC, BOLT11, or a Lightning budget.

- A spending limit lives on the method that can enforce it. The NWC budget is a Lightning wallet
  request, in sats, inside `packages/v4v-btc-ln`. It is not a field on `BOOST_PAYMENT_METHODS`.
- The large-boost confirmation looks up a threshold by rail. Only `lightning` has one. Any other
  rail returns none until that rail adds its own amount and unit.
- Payment proof for an invoice stays in the Lightning payment path. A later rail adds its own
  proof beside it.

## Lightning budget

Plan 40 asks the Lightning wallet for 50,000 sats per month on the NWC connect link. The wallet
shows that limit and the person can change it there. Podverse does not store it and does not
apply it to any other rail. This reverses R53, R54, and R84 of `786-boost-payment-methods` for
Lightning NWC only.

## Accepted risks (no plan; recorded on purpose)

- **NIP-04 fallback.** Requests are signed by the app key, so a relay cannot alter them. NIP-04
  still leaks message length and uses older encryption. Refusing it would cut off older wallets.
  The fallback stays; plan 50 records it in the docs.
- **The secret lives in JavaScript memory while signed in.** JavaScript cannot wipe a string,
  so reading it from the secure store per payment gains little. Plans 10, 20, and 22 shorten
  how long it can outlive the session, which is where the risk is.
- **A boost to a keysend recipient has no proof.** The sender picks the preimage, so it proves
  nothing. Plan 12 keeps keysend results as reported and documents the gap.

## Requirement ledger

- **R1** (phone session) "The next account cannot pay with the previous account's wallet." — Plan: 20, 21, 22
- **R2** (phone session) The wallet is cleared before the tokens at sign-out, so a crash between steps leaves no secret. — Plan: 20
- **R3** (phone session) Startup with no session clears any stored wallet before the status becomes anonymous. — Plan: 20
- **R4** (phone session) A sign-in from signed out clears any stored wallet before the first authenticated render. A token refresh does not. — Plan: 20
- **R5** (phone session) Sign-out stays anonymous only after an in-flight secret write has settled or been wiped. — Plan: 10, 20
- **R6** (phone setup) Connecting, pasting, Alby Hub, and resume require sign-in. Signed out, the wallet screens show a sign-in prompt. — Plan: 21
- **R7** (phone setup) The stored connection names the account that made it. A different or missing account gets no payment provider and the record is wiped. — Plan: 22
- **R8** (controller) A late secret write never erases a newer connection, never resurrects a stale pending attempt, and never leaves its own secret stored after a disconnect. — Plan: 10
- **R9** (controller) Disconnect drops the in-memory secret at once, even while a store write hangs. — Plan: 10
- **R10** (approval) An approval event older than the attempt start, less a small clock skew, is refused. — Plan: 11
- **R11** (approval) Two valid approval events with different wallet keys for one attempt refuse the attempt. — Plan: 11
- **R12** (approval) Relays named by the wallet are limited to secure relays and capped in number. Insecure relays stay development-only. — Plan: 11
- **R13** (approval) A `state` tag that is present must match. The paste and Alby Hub flows show the wallet identity before the first payment. — Plan: 11
- **R14** (payment) An invoice payment counts only when the returned preimage hashes to the invoice payment hash, on WebLN and NWC. — Plan: 12
- **R15** (payment) MetaBoost posts only after a verified invoice payment or a reported keysend payment. — Plan: 12
- **R16** (logs) Redaction removes escaped JSON secrets, URL-encoded wallet links, `nsec1` keys, and bare 64-character hex. — Plan: 13
- **R17** (Android) SecureStore data is excluded from cloud backup and device transfer. The comment is corrected. — Plan: 23
- **R18** (iOS) A fresh install wipes wallet keychain entries before the controller loads. — Plan: 24
- **R19** (phone setup) The paste field is masked, has no autofill or keyboard learning, and is cleared when the screen loses focus or the app goes to the background. — Plan: 25
- **R20** (phone setup) After a pasted connection works, the clipboard is cleared when it still holds that text. — Plan: 25
- **R21** (website) The website has no NWC relay setting, runtime field, sidecar variable, or doc. — Plan: 30
- **R22** (website) Lint fails when website code imports NWC code or reads NWC storage. — Plan: 31
- **R23** (website) The website sends an enforced Content-Security-Policy with `frame-ancestors 'none'`. — Plan: 32
- **R24** (spending) Approval and Alby Hub links ask the wallet for a default budget. — Plan: 40
- **R25** (spending) The phone confirms a boost at or above the threshold before paying. — Plan: 41
- **R26** (docs) The docs and an agent rule record the wallet secret lifecycle and the accepted risks. — Plan: 50
- **R27** (close) The gate passes and the set moves to `completed/`. — Plan: 99
