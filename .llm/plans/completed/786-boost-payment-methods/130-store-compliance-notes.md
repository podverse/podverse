**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

# 130 — Store compliance notes

## Issue

[#786](https://github.com/podverse/podverse/issues/786). The commit subject includes `#786`. NWC behavior also cites [#770](https://github.com/podverse/podverse/issues/770). These notes do not implement either issue.

## Rows

R18, R19, R20, R26, R31, R33, R56, R57, R58, R59, R60, R61, R62, R63, R64, R87, R96, R97, R98, R99, R100

R18: this prompt stays Cursor Grok 4.7 · medium.

R19: the Required security items are recorded below against the plans that carry them. This plan adds no control.

R20, R57, R59, R60, R62, R63: the decided store notes are below.

R26: the first review answered the questions this file used to leave open. Follow the chosen lines. Do not pick a different option during implementation.

R56, R96: the public message stays on the website and the phone. See the first-review section.

R58, R97: App Store submission describes a non-custodial connection. The enrollment type does not hide the feature.

R61, R98: when Play turns the feature on, file the non-custodial software wallet declaration.

R64, R99: the age sentence stays "You must meet the age required where you live." No number is added. Counsel still approves the agreement before a store build sets the switch.

R87, R100: store builds keep the Alby Hub button. Connect a Wallet and paste stay generic.

R31: leave the #787 surface alone. Do not look for #787. Do not edit `accessTier.ts`, `evaluateFeatureAccess`, subscribe, follows, queue, history, Add by RSS, playback position, renewal reminder timing, or membership gate copy.

R33: these notes are against this tree. They do not change when #787 lands.

## Runs after

none

## Files

none. This file is the notes. Do not create another file. Do not edit product code, tests, `apps/mobile/fdroid/DRIFT.md`, catalogs, or `00-SUMMARY.md`.

## Tests

none

## Release scratchpad

none

## What the implementer does

Read this file. Leave it in place. Leave the product tree in place. A later prompt that edits a boost form, the agreement Markdown, or the connect screen owns that edit. Follow the first-review choices below. Do not hide the message, do not unset the switch because of the message or the enrollment type or the Alby Hub name, and do not add an age number.

## Where the rules were read

`00-SECURITY-AND-STORES.md` (written 2026-12-14) is the source for the guideline paraphrase. Apple's page is dated 2026-10-16 there. Google's crypto-wallet policy is dated October 2026 there. Re-read both live pages before a store build turns Value for Value on. This plan does not replace that reading.

Fountain 1.4.0 and Castamatic 12.5 ship NWC on both stores. Insight Timer was approved and later told to move tips to in-app purchase. Precedent is not approval.

## Switch that hides the phone feature

`EXPO_PUBLIC_MOBILE_V4V_ENABLED` is the only phone switch. `isMobileV4vEnabledFromEnv` in `apps/mobile/src/config/env.ts` is true only when the value is `1`. `getMobileConfig().isV4vEnabled` hides More → Value for Value and the connect actions when it is false (plans 55 and 80).

Store production leaves the switch unset until the operator chooses a build that should show Value for Value. Expo inlines the value when the bundle is built. Free-software Android leaves it unset (R63). The website has no matching switch: WebLN and the NWC panel are website features, and the store binaries are the phone builds.

`isLocalBoostPaymentSkipped` ignores the local skip flag when the build is production. A store build cannot skip Lightning and still post a message.

Do not add a second flag.

## Security record (R19)

Each Required item already has a plan. This list is the map a store submission uses.

1. **Invoice check.** `sendLnaddressPayment` decodes the BOLT11 invoice and refuses a mismatch or an expired invoice before `payInvoice`. Plan 20. Plan 90 pays Lightning Address recipients through that function. Keysend is unchanged.
2. **NWC secret.** Phone: Secure Store, `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`, excluded from Android cloud backup. Website: `localStorage`. The secret is not sent to the API, a log, the mobile error log, analytics, a crash report, or MetaBoost. Plan 51 stores it. Plan 54 redacts a `nostr+walletconnect://` string on the error and log paths. Plan 55 clears the paste field after submit and does not put the string in an error, a URL, or a `data-*` attribute.
3. **Session end.** Phone `clearSession` and website sign-out, session expiry, and account switch call disconnect and finish before the next account can act. Plans 51 and 55. Legacy Alby keys are deleted on cold start.
4. **Connection string.** Scheme `nostr+walletconnect`, 64-character hex wallet public key, 64-character hex secret, `wss://` relays. `ws://` only when the build is non-production. Plan 50. A rejected string is not echoed.
5. **Approval.** The link carries the app public key, not the secret. The info event must be signed by the wallet key and `p`-tagged to this app's key. The callback cannot finish the connection. Plan 52.
6. **Encryption.** NIP-44 when the wallet info event lists it, NIP-04 otherwise, via `@getalby/sdk`. Plan 53. Those libraries are JavaScript. No camera library.
7. **No unattended payment.** A payment starts from Submit. An overlapping pay does not send. There is no streaming boost and no automatic boost on this form. The total is on the form before Submit. The wallet's own budget is the spending limit. Plans 51 and 52 do not add a Podverse cap and do not send `max_amount` or `budget_renewal`.
8. **Gates.** Sign-in is an account-tier client gate on send (area C). The Value for Value agreement is a second client gate on send (plans 41, 44, 45). `boostPaymentScope === 'app_only'` is the website `/donate` page and skips those two gates there. The phone has no `app_only` path. The API refuses `POST /metaboost/mbrss-v1/mint-app-assertion` and `GET /metaboost/mbrss-v1/mint-app-assertion/rate-limit-status` when the account has not accepted the current agreement. The code is `value_for_value_agreement_required`. Plan 42. The handler does not store the mint body.

### Website scripts that can read the secret

Plan 51 recorded this. This set does not add a Content-Security-Policy header. There is no Content-Security-Policy header in Next config, `infra/k8s`, or nginx config. The page already loads:

- The runtime-config inline script (`RuntimeConfigScript`).
- The inline style `#pv-custom-theme-variables`.
- Self-hosted Roboto.
- `https://static.cloudflareinsights.com/beacon.min.js` only when cookie consent allows analytics.
- The PayPal JS SDK on checkout only.
- A same-origin web-push service worker.

Any of those scripts, and any script added later on the same origin, can read the NWC secret in `localStorage`. The phone secret is not in that storage.

## Agreement the listener accepts

Plan 43 writes the draft. Line 1 of each Markdown file is the draft mark. Plan 42 strips that line before the API serves the text, so a reviewer using the app does not see the draft mark. The files stay a draft until counsel approves them. An agent cannot make the text legally acceptable.

The served text covers: the gift is optional; Podverse does not hold the payment and does not take a share; the payment is irreversible from Podverse and unlocks nothing; the creator chooses the recipients and the splits; the wallet and relay are not Podverse's; a boost message is public and goes to a separate MetaBoost server; the listener keeps the connection secret and sign-out removes it from that device; taxes and local law are the listener's; refunds are not available from Podverse; a contact line when a contact email is configured.

The eligibility sentence stays "You must meet the age required where you live." No number is added (R64, R99).

Counsel approves the text before a store build sets `EXPO_PUBLIC_MOBILE_V4V_ENABLED=1`. A wording change bumps `VALUE_FOR_VALUE_AGREEMENT_VERSION` (first value `2026-12-14`) so a stored Yes is asked again.

## Decided store behavior

### The phone does not collect a gift for Podverse (R57)

`BoostPaymentScope` in `apps/web/src/components/Boost/boostPaymentScope.ts`:

- `creator_only` pays the recipients in the show's value block. It does not add a Podverse recipient.
- `app_only` is the website `/donate` page (`apps/web/src/app/donate/`). It pays an app Lightning recipient.

The phone has no donate screen and no `/donate` route. Plan 80's setup screen has no donate row, no `/donate` link, no `app_only` recipient, and no membership or badge grant. Plan 110's boost sheet is the same. A boost must not grant membership, a badge, or any other Podverse feature. Cryptocurrency must not unlock a feature. Membership purchase stays on the existing store billing path, which this set does not edit.

Do not port `/donate` onto the phone. A gift to the developer on iOS has to use in-app purchase (guideline 3.1.1 in the security note).

### Free-software Android (R63)

`apps/mobile/fdroid/build.env.example` leaves `EXPO_PUBLIC_MOBILE_V4V_ENABLED` empty. Plan 80 does not edit that file, `DRIFT.md`, or `apps/mobile/.env`, and it does not add a native module. Plan 55 adds no camera. Plan 53's JavaScript NWC libraries do not by themselves show the feature. With the switch unset, More hides Value for Value and the connect screen shows the unavailable sentence if opened. Leave that build unset.

### What leaves the device (R62)

The operator updates the Apple privacy labels and the Play data safety form from this list. This plan does not fill either form.

**Stays on the device**

- The NWC secret, the pending approval, and the display cache (name, balance when the wallet shares it, Lightning Address when the wallet shares it).
- The remembered method per rail.
- Sign-out, session expiry, and account switch delete them on that device.

**Lightning payment, from the listener's wallet to the show's recipients**

- The sats move on Lightning. Podverse does not receive them and does not store a payment row for them.
- A Lightning Address payment asks that recipient's server for an invoice. The phone's invoice description, when the MetaBoost path is active, is the boost message, or the app name plus the word boost when the message is blank (`mobileBoostPaymentDescription`).
- A node keysend can include a bLIP-10 record: action, amounts, app name, sender name, message, show id and title, episode id and title, recipient name (`buildNodeKeysendCustomRecords` in `packages/v4v-btc-ln/src/sendManualBoost.ts`). That record goes to the recipient node.

**Public boost message, from the device to the show's MetaBoost server**

Posted only after the largest split succeeds, when the show has a MetaBoost target and the account has a `sender_guid`. The JSON is built in `buildMbrssV1CreateBoostRequest`: currency BTC, amount in sats, action `boost`, app name, show id and title, and, when present, app version, item id and title, sender name, and message. `sender_guid` is added for the post. The client then POSTs that JSON to the show's ingest URL.

The boost form does not send action `stream`. This set does not add streaming.

The capability parser ignores the deprecated field `minimum_message_amount_minor`. This client does not enforce a minimum amount before a message can be attached. The public message stays. It is a signed MetaBoost registry note tied to a Podverse account. The payment is the gift. Do not call the note a purchased service (R56, R60, R96).

**What the Podverse API sees**

- The Lightning invoice, the destination, and the NWC secret are not sent to the API.
- `POST /metaboost/mbrss-v1/mint-app-assertion` receives `ingest_url` and `body_json`. `body_json` is the same MetaBoost JSON, including sender name, message, sat amount, show titles, and `sender_guid`, when a public message is signed. `MetaboostMbrssV1AppAssertionController.mintAppAssertionBody` hashes that body, signs a short-lived assertion, and returns `authorization` and `ingest_url`. It does not write the body to an account table.
- `GET /metaboost/mbrss-v1/mint-app-assertion/rate-limit-status` carries no payment and no message.
- Agreement Yes or No is stored on the account. That is the consent record, not the payment.

For the forms, treat the public message and sender name as user content sent to MetaBoost and transiting the API for the signature. Treat `sender_guid` as an identifier sent the same way. Treat the sats as a payment between the listener's wallet and the creator's recipients. Treat the NWC secret as data Podverse does not collect.

### Review notes to paste (R59)

Paste the block below into App Store Connect review notes and the Play review notes. Add the test wallet in the console only: an NWC faucet string the reviewer can paste into Connection String. Do not commit that string, do not put it in chat, and do not put it in this file.

```text
Value for Value is optional. The reviewer can use the rest of the app without it.

The app does not hold funds. It is not a wallet that stores bitcoin. Podverse does not host the wallet and does not move the funds. The connection is non-custodial. A listener connects their own Lightning wallet with Nostr Wallet Connect, or, on the website only, a browser wallet. Payments go from that wallet to the recipients listed in the podcast's feed. The app does not take a share. The payment is a gift. It does not unlock a feature, a membership, or a badge, and it does not buy a service.

An optional note may be posted to the show's MetaBoost registry. It is tied to the listener's Podverse account. That note is not a service the payment buys.

A button labeled Alby Hub opens the hosted Alby page. Connect a Wallet and paste do not name a wallet vendor.

The listener signs in and accepts the Value for Value agreement before a creator boost is sent. The agreement is versioned. A new version asks for acceptance again.

To try a payment: sign in, accept the agreement, open More, then Value for Value, then Set Up, and paste this connection string:

<paste the faucet string here, in the console only>

Then open a show that lists Lightning recipients and send a small boost. The amount is shown before Submit. Nothing is sent until Submit.
```

If the store build still has the switch unset, say that in the notes and do not include the faucet steps. The faucet steps apply only to a build with `EXPO_PUBLIC_MOBILE_V4V_ENABLED=1`.

The connect screen's visible third-party name is the button "Alby Hub". "Connect a Wallet" does not name a vendor. Store builds keep that button (R87, R100).

## First review

The options below stay. Implementation follows the chosen line in each section. Do not apply a different option.

### R56 and R60 — public message and the gift rules

Apple 3.2.1(vii) and the Play tips rule both need three facts: the gift is optional, 100% goes to the receiver, and the gift is not tied to digital content or a service. Creator boosts meet the first two: the listener can skip Value for Value, `creator_only` does not add a Podverse recipient, and the splits are the creator's value block. The public MetaBoost message stays. It is optional text. It is posted to a third-party server after the largest split succeeds. It does not unlock anything inside Podverse. It is a signed MetaBoost registry note tied to a Podverse account. The payment is the gift. Do not describe the note as a service the payment buys.

The client does not apply `minimum_message_amount_minor`.

- **Option A — leave the message on store builds.** The phone sheet and the website form keep the message field and the MetaBoost post, as they do today. Store review argues from the three facts above and from the agreement section "Public messages". What changes: a build with the switch on shows the message field. Rejection risk stays with the reviewer.
- **Option B — hide the message on store builds.** The phone boost sheet omits the message and does not post to MetaBoost. The Lightning gift to the feed recipients can remain. The website can keep the message, because the stores do not review that site. What changes: a later product edit, not this plan, removes the message path from the store binary.
- **Option C — keep the switch unset until this is answered.** Store production hides Value for Value, including the message. What changes: no store binary shows the gift. Alpha can still set the switch on an EAS preview build.

**Chosen (R56, R60, R96).** The public message stays on the website and the phone. Do not hide it. Do not unset the switch for it. Plans 100 and 110 keep the field and the post.

### R58 — Apple 3.1.5(i) and a wallet connection

NWC does not hold a balance inside Podverse. The connect screen can show the balance and Lightning Address the wallet chooses to share. Apple may still call that wallet functionality. Guideline 3.1.5(i) allows wallets only from developers enrolled as an organization. The enrollment type does not hide the feature.

- **Option A — describe the connection as non-custodial and submit.** Review notes use the paste block above. What changes: no code. Risk: Apple classifies the connect screen as a wallet and rejects an individual enrollment.
- **Option B — confirm organization enrollment before the switch is set on an App Store build.** What changes: if the account is an individual, App Store production leaves the switch unset until enrollment changes. Play is a separate question (R61). No code in this plan.
- **Option C — leave the App Store switch unset until Apple answers.** What changes: that binary hides Value for Value. A preview build can still be used to ask the question.

**Chosen (R58, R97).** App Store submission uses the review notes above: a non-custodial connection, Podverse does not host the wallet, and Podverse does not move the funds. Do not leave the switch unset because of the enrollment type.

### R61 — Play financial-features declaration

The October 2026 policy, as recorded in the security note, has a non-custodial software wallet option. The app stores a secret that can spend from the listener's wallet up to the budget the wallet set. It does not hold, exchange, or take custody of coins.

- **Option A — declare a non-custodial software wallet** when the Play build turns the switch on. What changes: the operator files that declaration. The binary is unchanged.
- **Option B — declare that the app is not a wallet or an exchange**, and describe NWC as a connection used for an optional creator gift. What changes: the form says Podverse does not custody or exchange crypto. Risk: Play decides the spending secret is wallet software and rejects the declaration.
- **Option C — leave the Play switch unset until the declaration is filed.** What changes: Play production hides Value for Value. No code.

**Chosen (R61, R98).** When Play turns the feature on, file the non-custodial software wallet declaration. The binary is unchanged. Do not leave the switch unset in place of that filing.

### R64 — eligibility age

Shared with the agreement draft (plan 43). Do not invent an age. The served sentence is "You must meet the age required where you live." Counsel replaces that section if a number is required, and bumps `VALUE_FOR_VALUE_AGREEMENT_VERSION`.

- **Option A — keep the jurisdiction sentence.** What changes: nothing in the Markdown. A reviewer may ask for a number. Counsel can still replace it later.
- **Option B — counsel names the age the listener's own jurisdiction requires, with no single number in the text.** What changes: counsel may leave the current sentence or rewrite it without a digit. A rewrite bumps the version.
- **Option C — counsel names one minimum age for every listener.** What changes: the eligibility section in each locale file gains that age, the version id changes, and accounts that accepted the older text are asked again. This plan must not choose the number.

**Chosen (R64, R99).** The sentence stays "You must meet the age required where you live." No number is added. Counsel still approves the agreement before a store build sets the switch. A later rewrite, if counsel requires one, bumps `VALUE_FOR_VALUE_AGREEMENT_VERSION`. This plan does not add a number.

### R87 — naming a third-party wallet

The #770 review asked about naming Alby Go, Alby Hub, and a generic wallet link. This set's screen is narrower. The button `value.nwc.hub` reads "Alby Hub" and opens `https://my.albyhub.com/apps/new` (plan 52). "Connect a Wallet" opens `nostr+walletauth://` with no wallet name in the link. There is no "Alby Go" catalog string. Paste accepts any NWC connection string. The method chip says "NWC", not a vendor.

- **Option A — keep the Alby Hub button** on store builds. What changes: the review notes can say the button is a shortcut to the listener's own hub, and the review account still needs a faucet string. The words "Alby Hub" are on the screen.
- **Option B — remove the named button before a store build.** Paste and Connect a Wallet remain. What changes: a later edit drops the Hub action and `value.nwc.hub` on the phone. The website panel uses the same three actions; dropping the name on the phone only is a parity break the operator would be choosing. This plan does not make that edit.
- **Option C — leave the switch unset until the name is confirmed.** What changes: store builds hide the screen. The button can stay in the code for local and preview builds.

**Chosen (R87, R100).** Store builds keep the Alby Hub button because it opens the hosted Alby page at `https://my.albyhub.com/apps/new`. Connect a Wallet and paste stay generic. Do not unset the switch because of the button name.

## Before a store build sets the switch

1. Re-read the Apple guidelines and the Play payments and crypto-wallet policy.
2. Counsel has approved the agreement text. If the eligibility sentence changed, the version id changed with it.
3. The first review has answered R56, R58, R61, R64, and R87. Follow those chosen lines. Counsel approval is still required before the switch is set.
4. Privacy labels and the data safety form match the "What leaves the device" list.
5. Review notes are pasted, and the faucet string exists only in the console.
6. Free-software Android stays unset.
7. The phone build still has no donate screen and no gift to Podverse.
