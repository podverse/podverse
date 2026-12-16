# Boost payment methods — summary

Models and run order for the planning run: `.llm/plans/active/abcplan-786-boost-payment-methods/COPY-PASTA.md`.
Request, operator answers, and the proposed design: `00-REQUEST.md`. Security and store
items: `00-SECURITY-AND-STORES.md`. #770 connect defaults that this set still follows:
`.llm/plans/active/770-nwc-wallet/OPERATOR-REVIEW.md` (this set's answers override that note
where they differ: NWC also ships on the website, sign-out clears connections, Alby Hub is one
method, the boost form uses chips).

## Issue

[#786](https://github.com/podverse/podverse/issues/786) — every plan records it. NWC plans also
record [#770](https://github.com/podverse/podverse/issues/770). [#705](https://github.com/podverse/podverse/issues/705)
is superseded and is not a second product change. Commits reference #786, and #770 when the
change is the NWC work.

## Requirement ledger

Rows quote `00-REQUEST.md` unless the line says the security note or the #770 review.
"(all areas)" rows are constraints every numbered plan lists under `## Rows`.
Assemble filled each Plan from that plan's Rows. R95 is the last prompt.

- **R1** (area A) "we will support multiple different payment options for purposes of boosting" — Plan: 10
- **R2** (areas E, I) "we are adding Noster" — Nostr Wallet Connect, from #770 — Plan: 52, 90
- **R3** (areas E, H) "something specific to AlbiHub" — Alby Hub, a connect shortcut inside NWC — Plan: 55, 80
- **R4** (area A) "we may add Ethereum in the future or other blockchain or related services that allow for paying with stablecoins" — model only — Plan: 10
- **R5** (area A) "we may even add PayPal in the future" — model only — Plan: 10
- **R6** (area A) "a good architecture to be able to support users switching between these" — Plan: 10
- **R7** (areas J, K) "surface this to users so it is clear which payment vehicle they are using and when" — Plan: 100, 110
- **R8** (areas J, K) "the boot screens may need to display this information of which provider they are using" — boost screens — Plan: 100, 110
- **R9** (areas J, K) "a boost screen should show the user all of the available supported options for payment" — Plan: 100, 110
- **R10** (areas J, K) "the form itself should tell the user if it is connected or not" — Plan: 100, 110
- **R11** (areas G, H, J, K) "direct them through the setup flow or put a button that allows them to go through the setup flow" — Plan: 70, 80, 100, 110
- **R12** (areas J, K) "if it is, it should just display the boost form" — Plan: 100, 110
- **R13** (areas J, K, L) "a green connected text and indicator somewhere so the user knows that it is enabled" — Plan: 100, 110, 120
- **R14** (areas E, F, I) "needs for the user to log back in again or things like that that may be service specific" — Plan: 52, 60, 90
- **R15** (areas E, F, I) "refined and potentially nuanced with each individual service provider" — Plan: 52, 60, 90
- **R16** (areas G, H, J, K) "as much parity between web and mobile as we can" — Plan: 70, 80, 100, 110
- **R17** (areas A, F, K) "web has a WebLN feature that will not be supportable on mobile" — Plan: 10, 60, 110
- **R18** (all areas) "uses Grok 4.7 as much as possible, unless you think something is so important that Opus 5.5 you carry it out" — the request's Model routing section is the lock — Plan: every numbered plan
- **R19** (areas B, E, I, M) "assess the security of this process" — the security note's Required items — Plan: 20, 50, 51, 52, 53, 54, 55, 90, 130
- **R20** (area M) "comply with the Apple and Google stores on mobile" — Plan: 130
- **R21** (area D) "a clear and concise and legally acceptable terms and conditions specifically for approving of using this device" — the draft is pending counsel; an agent cannot make it legally acceptable — Plan: 43
- **R22** (areas C, J, K) "users must be logged in in order to use this feature" — Plan: 30, 100, 110
- **R23** (areas D, G, H, J, K) "if they enable the value for value feature, there should be terms and conditions that they have to accept" — Plan: 44, 45, 70, 80, 100, 110
- **R24** (area D) "it should be able to be version controlled" — Plan: 42
- **R25** (area D) "force users to accept new terms and conditions over time, similar to how we have other terms and conditions" — Plan: 41, 44, 45
- **R26** (areas E, M) "aggressively ask questions over important pieces where you have significant ambiguity" — the open items named on those areas; write them in Decisions and still write the plans — Plan: 51, 55, 130
- **R27** (area C) "Boosting is account tier: any signed-in account can boost, including a lapsed one." — Plan: 30
- **R28** (areas C, J, K) "The sign-in gate uses the generic `authentication.login_required` copy ("Log in to use this feature.") and no membership wording." — Plan: 30, 100, 110
- **R29** (area C) "One plan adds `boost: 'account'` to `FEATURE_REQUIRED_TIER`" and gates send through `evaluateFeatureAccess`, web `useMembershipGate`, and mobile `useAccessTier`. — Plan: 30
- **R30** (area C) "A signed-out tap uses `authentication.login_required`. A signed-in account, lapsed or not, is allowed." — Plan: 30
- **R31** (all areas) "What #787 owns, and this set must not redesign:" subscribe and follows, queue and history, Add by RSS, playback position, renewal reminder timing, gate copy for membership features, and the shape of `evaluateFeatureAccess`. — Plan: every numbered plan
- **R32** (area C) "Do not paste today's tier table, and do not anchor that plan to line numbers" — Plan: 30
- **R33** (all areas) "The payment-method model, the adapters, NWC, the agreement, the chips, and the store notes are planned against this tree and do not change when #787 lands." — Plan: every numbered plan
- **R34** (area D) Copy the Taste Profile version: an env value, date-shaped id, same places as `TASTE_PROFILE_AGREEMENT_VERSION`. A new value prompts accounts that accepted an older one. — Plan: 42
- **R35** (area D) "Text: Markdown bundled with the API, with an optional mount" and "served localized for a signed-in account" at a Value for Value legal GET, same shape as `GET /legal/taste-profile-agreement`. — Plan: 42, 43
- **R36** (area D) "New columns go through a linear migration plus `make db_regen_linear_baseline`." Columns live on `account_settings`, same shape as `listen_stats_accepted` and `listen_stats_agreement_version`. — Plan: 40, 42
- **R37** (area D) Decision helpers with `allowed`, `opted_out`, `stale_acceptance`, and `undecided`, plus "prompt required", same shape as `tasteProfileConsent.ts`. — Plan: 41
- **R38** (area D) "`publicClientConfig` exposes the current version" — Plan: 42
- **R39** (area D) "Mobile resolves one consent surface" in `accountConsentPhase.ts` and `TermsAcceptanceProvider.tsx`. — Plan: 41, 44
- **R40** (area D) "Its versioning is the model, but the Value for Value agreement does not replace" site terms (`TERMS_OF_SERVICE_VERSION`, `POST /account/accept-terms`, `skipTermsAcceptance`). — Plan: 42, 44
- **R41** (area B) "Decode the BOLT11 invoice in the shared package. Refuse to pay unless its amount equals the requested msat and it has not expired." "Fail that recipient the same way as other failures." Pure JavaScript, both apps. — Plan: 20
- **R42** (area E) "Mobile: Secure Store with a this-device-only, after-unlock keychain class. No iCloud or Android backup." — Plan: 51
- **R43** (area E) "Website: browser storage, as decided." — Plan: 51
- **R44** (area E) "Never send it to our API. Never write it to logs, observability, the mobile error log (`sync_event_log`), analytics, crash reports, or MetaBoost." — Plan: 51, 54
- **R45** (area E) "A unit test proves that the error and log paths redact a `nostr+walletconnect://` string." — Plan: 54
- **R46** (area E) "On mobile, clearing goes through `clearSession`. On the website, it runs on logout and on session expiry. The data must be gone before the next account can act" — Plan: 51
- **R47** (area E) "The scheme must be `nostr+walletconnect`." Public key and secret are 64-character hex. "Relays must be `wss://`. Allow `ws://` only on a non-production build." "Reject anything else, and never echo the secret into the UI or an error." — Plan: 50
- **R48** (area E) "The secret never leaves the device. The link carries only the app's public key." Accept the info event only when it is signed by the wallet key and `p`-tagged to this app's key. "The deep-link callback carries nothing secret. A forged callback can only make the app wait, then time out." — Plan: 52
- **R49** (area E) "Use NIP-44 when the wallet's info event lists it, and NIP-04 otherwise. The planner confirms what `@getalby/sdk` does." — Plan: 53
- **R50** (areas I, J, K) "Every payment starts from a Submit tap and has an in-flight guard." "No streaming and no automatic boosts." "The total is visible before Submit." — Plan: 90, 100, 110
- **R51** (areas C, D, J, K) "The login and agreement checks are client gates on both surfaces." — Plan: 30, 42, 44, 45, 100, 110
- **R52** (area D) "The API also refuses MetaBoost-related calls it serves when the account has not accepted the current agreement. The planner lists which calls those are." — Plan: 42
- **R53** (area E) "A per-boost maximum set by the app, separate from the wallet budget." First review keeps the planner choice: no Podverse per-boost maximum. The spending limit stays with the wallet (R84). — Plan: 51
- **R54** (area E) "On the website, where storage is weaker, ask the listener to set a budget in the wallet." First review keeps the planner choice: Podverse does not ask for a budget and does not store one. — Plan: 51
- **R55** (area E) "the website's Content Security Policy and third-party scripts are part of this change's review. The planner records what the site loads today." — Plan: 51
- **R56** (areas J, K, M) Apple 3.2.1(vii): the gift is optional, 100% goes to the receiver, and it is not connected to digital content or services. "A reviewer could read the message as a service the payment buys." First review: the message stays. See R96. — Plan: 100, 110, 130
- **R57** (areas H, K, M) "The phone app must never offer a donation to Podverse itself." The website `/donate` page (`app_only`) stays off mobile. "a boost must never grant membership, badges, or anything else." — Plan: 80, 110, 130
- **R58** (area M) Apple 3.1.5(i): NWC holds no funds; Apple may still treat a wallet connection as wallet functionality. First review: see R97. — Plan: 130
- **R59** (area M) Review notes cover non-custodial, direct payment, 100% to the podcaster's recipients, nothing unlocked, opt-in behind sign-in and an agreement. "A test wallet for the reviewer: an NWC faucet string, entered in the review notes and never committed." — Plan: 130
- **R60** (area M) Google Play tips need no Play billing when 100% goes to the creator and nothing is granted. Same message decision as R56 and R96. — Plan: 130
- **R61** (area M) "The October 2026 crypto exchange and software wallet policy has a non-custodial software wallet option." First review: see R98. — Plan: 130
- **R62** (area M) List what leaves the device: sender name and message to MetaBoost, the payment to Lightning recipients, nothing about the payment to Podverse's API. "The operator updates both forms." — Plan: 130
- **R63** (areas H, M) "Free-software Android. Value for Value stays off. Nothing changes there." — Plan: 80, 130
- **R64** (areas D, M) "It is marked draft pending legal review." "The eligibility age" stays the jurisdiction sentence. First review: see R99. Do not invent an age. — Plan: 43, 130
- **R65** (area D) "Topics the draft covers" — every bullet in that list in the security note (non-custodial, voluntary irreversible gifts, nothing unlocked, 100% to the feed's recipients, creator splits, third-party wallets and relays, public boost messages, the connection secret, taxes, eligibility age left open, no refunds from Podverse, contact). — Plan: 43
- **R66** (area A) "Shared model, framework-free" in a package both apps may import. "The planner checks architecture-tier-dependencies." — Plan: 10
- **R67** (area A) Connection-state union: `unavailable_here`, `not_set_up`, `connecting`, `connected` (display name, capabilities, optional balance and address), `needs_reconnect` with a reason, `error`. — Plan: 10
- **R68** (areas A, J, K) "Rail tab building, moved out of the two apps." — Plan: 10, 100, 110
- **R69** (areas A, J, K) "The rule for picking the method a boost uses for a given rail" and "the last selected chip per rail is remembered on the device." — Plan: 10, 100, 110
- **R70** (area A) Each method is an adapter with `getState`, `subscribe`, `connect`, `disconnect`, and a rail-specific payment provider. For Lightning that is `BoostPaymentProvider`. — Plan: 10
- **R71** (areas A, E, F) "Web: WebLN and NWC. Mobile: NWC." — Plan: 10, 52, 55, 60
- **R72** (areas J, K, L) Chip row of that rail's methods on this surface. The selected chip pays. Status shows green "Connected", "Not connected", or "Reconnect". Reuse `ChipRow` on the website and `SectionChipRow` or `OptionChipGroup` on the phone. The form plan picks the phone component. — Plan: 100, 110, 120
- **R73** (areas G, H, J, K) "When the method is not connected, the row shows a Set up or Reconnect button. Setup returns the listener to the same form with the amount and message kept." "The form does not wait until Submit to find this out." — Plan: 70, 80, 100, 110
- **R74** (areas J, K, L) "When a rail has no method on this surface, the row follows deferred-feature-placeholders." — Plan: 100, 110, 120
- **R75** (areas J, K, L) "The local skip switch (`LOCAL_BOOST_SKIP_PAYMENT`) keeps working and labels itself on non-production builds." — Plan: 100, 110, 120
- **R76** (areas G, H, J, K) "The website gets a settings page that matches More → Value for Value on the phone. The boost form's Set up button also links to it." — Plan: 70, 80, 100, 110
- **R77** (areas A, E) "#770 lands inside this set. The shared model comes first, and NWC is the first new adapter." "Alby OAuth goes away." #705 is superseded. — Plan: 10, 52, 56
- **R78** (area E) "NWC on the website. Yes. The secret is saved in browser storage and cleared on sign-out." — Plan: 51
- **R79** (areas E, H) "Alby Hub. It is a connect shortcut inside NWC: one method, with an Alby Hub button." — Plan: 55, 80
- **R80** (area E) "Connections and the chosen method stay on the device. Nothing goes to the server." — Plan: 51
- **R81** (area E) "It clears every wallet connection on both surfaces, and on account switch." — Plan: 51
- **R82** (area A) "Rails built now. Lightning only: WebLN, plus NWC on both surfaces. PayPal and crypto rails are only modeled." — Plan: 10
- **R83** (areas J, K) "both web and mobile should use the chips style of design to switch between different service providers." — Plan: 100, 110
- **R84** (areas E, I) "The spending limit is left to the wallet." — Plan: 51, 52, 90
- **R85** (area E) "The default relay is `wss://relay.getalby.com/v1`, with an optional env override." — Plan: 52
- **R86** (areas I, J, K, L) "Wallets without keysend are allowed, with a warning before submit." — Plan: 90, 100, 110, 120
- **R87** (area M) "Store review acceptance of named third-party wallets is still the operator's to confirm." First review: see R100. — Plan: 130
- **R88** (area A) Later rails "add a rail send function and adapters. No form changes. The planner does not build them." Confirm the model can express a PayPal redirect, an injected Ethereum wallet on the web, and WalletConnect on mobile. "MetaBoost currency support is its own decision." — Plan: 10
- **R89** (area E) "#770: One connect action, plus paste or scan, plus an Alby Hub web link." Wallet link uses `nostr+walletauth://`. Callback is `{first deep-link scheme}://nwc/callback`. "If the wallet never returns, returns without approving, the info event does not arrive in time, or the pasted string does not parse, the provider stays disconnected." "A second tap while a connect is in flight does nothing." — Plan: 52, 55
- **R90** (areas E, H) "`EXPO_PUBLIC_MOBILE_V4V_ENABLED` remains the only switch that shows Value for Value. Builds that leave it unset keep hiding all of this." — Plan: 55, 56, 80
- **R91** (area E) "The four `EXPO_PUBLIC_ALBY_*` values are removed. A phone that still holds Alby tokens from an earlier v5 build drops them on first launch and shows the wallet as disconnected." — Plan: 51, 56
- **R92** (area I) "Paying stays on the existing boost path. Invoice recipients use `pay_invoice`. Node recipients use `pay_keysend`, including the boost record." Splits, order, the MetaBoost post, and the skip switch stay as they are. — Plan: 90
- **R93** (areas C, J, K) Today "a signed-out listener can pay. Only the name and message stay locked" (`useBoostSheetSend.ts`, `BoostFormFields.tsx` `isLoggedIn`). The gate replaces signed-out payment. A signed-in listener still sets the name and message as today. — Plan: 30, 100, 110
- **R94** (areas A, I) "`sendManualBoost` is Lightning-only, which is right for that rail. A future rail needs its own send function behind the same form, not a branch inside this one." — Plan: 10, 90
- **R95** (Close) Ticket reply: the last implementation step writes `proposed-reply.md` in this set and repeats it in a fenced `text` block. It does not post it. Recommending comments and closes waits until the change is merged into `develop`, then #786, #770, and #705 as superseded. A few sentences, no file names or plan names. — Plan: Close
- **R96** (areas J, K, M; plans 100, 110, 130; first review) "the public message stays on the website and the phone as a signed MetaBoost registry note tied to a Podverse account and the payment is the gift, so do not call it a purchased service, do not hide it, and do not unset the switch for it" — Plan: 100, 110, 130
- **R97** (area M; plan 130; first review) "App Store submission describes a non-custodial connection where Podverse does not host the wallet or move the funds, and the enrollment type does not hide the feature" — Plan: 130
- **R98** (area M; plan 130; first review) "when Play turns the feature on, file the non-custodial software wallet declaration" — Plan: 130
- **R99** (areas D, M; plan 130; first review) "the age sentence stays You must meet the age required where you live, with no number added, and counsel still approves the agreement before a store build sets the switch" — Plan: 130
- **R100** (area M; plan 130; first review) "store builds keep the Alby Hub button because it opens the hosted Alby page, while Connect a Wallet and paste stay generic" — Plan: 130

## Areas

### A — Shared payment-method model and adapter contract

- Rows: R1, R4, R5, R6, R17, R18, R31, R33, R66, R67, R68, R69, R70, R71, R77, R82, R88, R94
- Starts from: `packages/v4v-helpers/src/index.ts` and `boostFormRules.ts` (tier 1; this package cannot import `@podverse/v4v-btc-ln`). Read `BoostPaymentProvider` in `packages/v4v-btc-ln/src/boostPaymentProvider.ts`. Read rail tabs in `apps/web/src/components/Boost/hooks/useBoostSelection.ts` and `apps/mobile/src/components/boost/boostFormModel.ts` (`buildBoostValueTabs`). Tier table: `.llm/context/architecture.md`.
- Depends on: no other area
- Shares files with: none that another area edits. This area owns the new model module (in `@podverse/v4v-helpers` or a new package that may depend on lower tiers). It does not edit `packages/v4v-btc-ln/**`, app files, `packages/helpers/src/index.ts`, catalogs, or `sendManualBoost.ts`. The adapter type may mention `BoostPaymentProvider` only from a package that is allowed to import it. Rail-tab callers move in areas J and K.
- Plan number block: 10–19
- Wave: 1
- Planning step: 02
- Implementation model: Opus 5.5 · high

### B — Invoice amount check

- Rows: R18, R19, R31, R33, R41
- Starts from: `sendLnaddressPayment` in `packages/v4v-btc-ln/src/payments.ts`. The provider is `BoostPaymentProvider.payInvoice`. `sendManualBoost` calls this path.
- Depends on: no other area
- Shares files with: `packages/v4v-btc-ln/src/index.ts` (this area may add one export for the decoder). Areas E and I may add later export lines and must keep this one. This area owns `payments.ts` and the decoder module. It does not edit `boostPaymentProvider.ts`, `sendManualBoost.ts`, `blip10.ts`, or app files.
- Plan number block: 20–29
- Wave: 1
- Planning step: 03
- Implementation model: Opus 5.5 · high

### C — Sign-in gate

- Rows: R18, R22, R27, R28, R29, R30, R31, R32, R33, R51, R93
- Starts from: `GatedFeature` and `FEATURE_REQUIRED_TIER` in `packages/helpers/src/lib/accessTier.ts`, `evaluateFeatureAccess` in that file, web `useMembershipGate`, mobile `useAccessTier`. The gate copy rule is `generic-login-required-copy` (`authentication.login_required`).
- Depends on: no other area
- Shares files with: none. This area owns `accessTier.ts` and `accessTier.test.ts` only. `packages/helpers/src/index.ts` already exports `accessTier.js`; do not edit the barrel. Do not edit boost form files, `TermsAcceptanceProvider.tsx`, or catalogs. Areas J and K add the call at the tap and at send, using the symbols this plan names. #787 edits `accessTier.ts` first; the plan names `boost: 'account'` beside whatever that file holds after rebase, with no line anchors and no paste of today's table. These sign-in answers are final.
- Plan number block: 30–39
- Wave: 1
- Planning step: 04
- Implementation model: Cursor Grok 4.7 · extra high

### D — Value for Value agreement

- Rows: R18, R21, R23, R24, R25, R31, R33, R34, R35, R36, R37, R38, R39, R40, R51, R52, R64, R65
- Starts from: the Taste Profile shape named in the request: `packages/helpers/src/lib/tasteProfileConsent.ts`, `packages/orm/src/entities/account/accountSettings/accountSettings.ts`, `apps/api/src/routes/legal.ts`, `apps/api/src/controllers/publicClientConfig.ts`, `apps/mobile/src/terms/accountConsentPhase.ts`, `apps/mobile/src/terms/TermsAcceptanceProvider.tsx`. MetaBoost routes today: `apps/api/src/routes/metaboost.ts`. Migrations: `infra/k8s/base/ops/source/database/linear-migrations/app/` (the directory has two `0023_` files; #787 may add more before this branch rebases). The next number is chosen at implementation, not frozen from this checkout.
- Depends on: no other area
- Shares files with: `packages/helpers/src/index.ts` (this area adds the export for the new consent module). No later area adds a helpers export. This area owns the migration, the entity columns, the helper, the legal route, the markdown draft, `publicClientConfig`, the mobile consent phase, and the API refusal. It does not edit boost forms, catalogs, `accessTier.ts`, or wallet storage. `TermsAcceptanceProvider.tsx` is large: grep, then read a window. The first review keeps the eligibility sentence with no age number (R64, R99). The draft is marked pending legal review, and counsel still approves it before a store build sets the switch.
- Plan number block: 40–49
- Wave: 1
- Planning step: 05
- Implementation model: the migration plan is Cursor Grok 4.7 · extra high. The endpoint, helper, and copy plans are Cursor Grok 4.7 · high.

### E — NWC connection security

- Rows: R2, R3, R14, R15, R18, R19, R26, R31, R33, R42, R43, R44, R45, R46, R47, R48, R49, R53, R54, R55, R71, R77, R78, R79, R80, R81, R84, R85, R89, R90, R91
- Starts from: `.llm/plans/active/770-nwc-wallet/OPERATOR-REVIEW.md`, `apps/mobile/src/v4v/valueProviders.ts`, `apps/mobile/src/v4v/alby/`, `clearSession` in `apps/mobile/src/auth/AuthProvider.tsx`, `apps/web/src/lib/auth/signOutThisBrowser.ts` and the website session-expiry clear. Mobile account data rule: `mobile-account-scoped-data`.
- Depends on: areas A, B, and D (steps 02, 03, 05; plans 10–19, 20–29, 40–49)
- Shares files with: `packages/v4v-btc-ln/src/index.ts` (may add one export; keep area B's decoder export). `apps/mobile/package.json`, the website dependency file if NWC is added there, and `apps/mobile/fdroid/DRIFT.md` (this area adds the dependency and reads that file). `apps/mobile/src/navigation/index.tsx` only to register the connect route and the `nwc/callback` deep link; it is large, so grep then read a window. Area H may later edit the More item in that file and must keep those routes. This area owns parsing, secret storage, connect and disconnect, the connect screen on both surfaces, session clear (logout, session expiry, account switch, selected method included), redaction, Alby OAuth removal, and dropping stored Alby tokens. It does not edit `payments.ts`, `ValueProvidersScreen.tsx`, boost form files, catalogs, or `packages/helpers/src/index.ts`. R53 and R54 stay in Decisions; do not build an app maximum or a stored budget.
- Plan number block: 50–59
- Wave: 2
- Planning step: 06
- Implementation model: secret storage, parsing, approval, encryption, and redaction are Opus 5.5 · high. The connect screen is Cursor Grok 4.7 · high.

### F — WebLN adapter

- Rows: R14, R15, R17, R18, R31, R33, R71
- Starts from: `apps/web/src/utils/value/webln.ts` and the `ensureWeblnEnabled` call in `useBoostPayments.ts` (read that call; area J owns the hook).
- Depends on: areas A and D (steps 02 and 05; plans 10–19 and 40–49)
- Shares files with: none. This area owns `webln.ts` and its unit test. It does not edit `useBoostPayments.ts`, NWC files, the settings page, or catalogs. WebLN stays off mobile (R17).
- Plan number block: 60–69
- Wave: 2
- Planning step: 07
- Implementation model: Cursor Grok 4.7 · high

### G — Website Value for Value settings

- Rows: R11, R16, R18, R23, R31, R33, R73, R76
- Starts from: `apps/web/src/app/settings/page.tsx` and `SettingsClient.tsx`. The page lists methods and connection state and mounts area E's connect UI. Area G owns the route. Area J links the boost form's Set up button at that route and does not edit this page.
- Depends on: areas A, D, E, and F (steps 02, 05, 06, 07; plans 10–19, 40–49, 50–59, 60–69)
- Shares files with: none. Do not edit boost form files, `webln.ts`, NWC storage, catalogs, or mobile files.
- Plan number block: 70–79
- Wave: 3
- Planning step: 08
- Implementation model: Cursor Grok 4.7 · high

### H — Mobile Value for Value setup

- Rows: R3, R11, R16, R18, R23, R31, R33, R57, R63, R73, R76, R79, R90
- Starts from: `apps/mobile/src/screens/v4v/ValueProvidersScreen.tsx` and the More item gated by `getMobileConfig().isV4vEnabled` in `apps/mobile/src/navigation/index.tsx` (grep `MoreValueProviders`, then read that window). `EXPO_PUBLIC_MOBILE_V4V_ENABLED` is read in `apps/mobile/src/config/env.ts`.
- Depends on: areas A, D, and E (steps 02, 05, 06; plans 10–19, 40–49, 50–59)
- Shares files with: `apps/mobile/src/navigation/index.tsx` (the More item only; keep area E's connect route and callback). This area owns `ValueProvidersScreen.tsx`. It does not edit `apps/mobile/src/v4v/alby/**`, `valueProviders.ts`, `AlbyProviderScreen.tsx`, `DRIFT.md`, boost sheet files, or catalogs. Area E removes Alby. This screen stops importing it and links to E's connect screen. Free-software Android keeps the flag unset (R63). The phone never offers a Podverse donation (R57).
- Plan number block: 80–89
- Wave: 3
- Planning step: 09
- Implementation model: Cursor Grok 4.7 · high

### I — NWC Lightning payment

- Rows: R2, R14, R15, R18, R19, R31, R33, R50, R84, R86, R92, R94
- Starts from: `packages/v4v-btc-ln/src/sendManualBoost.ts`, `apps/mobile/src/lib/boost/albyBoostPaymentProvider.ts` (the provider shape to replace), and `packages/v4v-btc-ln/src/blip10.ts` for the boost record that keysend already carries.
- Depends on: areas A, B, and E (steps 02, 03, 06; plans 10–19, 20–29, 50–59)
- Shares files with: `packages/v4v-btc-ln/src/index.ts` (may add one export; keep area B's and area E's lines). This area owns the NWC `BoostPaymentProvider` on both surfaces and the keysend TLV mapping. It does not edit `payments.ts`, the decoder, secret storage, connect screens, `sendManualBoost.ts` (call it; do not branch a future rail into it), boost form hooks, package.json, or `DRIFT.md`. The invoice check in area B stays on the pay path.
- Plan number block: 90–99
- Wave: 3
- Planning step: 10
- Implementation model: Opus 5.5 · high

### J — Website boost form

- Rows: R7, R8, R9, R10, R11, R12, R13, R16, R18, R22, R23, R28, R31, R33, R50, R51, R56, R68, R69, R72, R73, R74, R75, R76, R83, R86, R93
- Starts from: `apps/web/src/components/Boost/BoostFormBase.tsx`, `BoostFormFields.tsx`, `hooks/useBoostSelection.ts`, `hooks/useBoostPayments.ts`. Chip row: `packages/ui/src/components/navigation/Chip/ChipRow.tsx`. Placeholder rule: `.cursor/rules/deferred-feature-placeholders.mdc`.
- Depends on: areas A, B, C, D, E, F, G, and I (steps 02, 03, 04, 05, 06, 07, 08, 10; plans 10–19, 20–29, 30–39, 40–49, 50–59, 60–69, 70–79, 90–99)
- Shares files with: none. This area owns the website boost form, its hooks, and the Set up link to area G's route. It does not edit `webln.ts`, NWC modules, `accessTier.ts`, the agreement helper, `payments.ts`, the settings page, mobile files, or catalogs. It calls the sign-in gate, the agreement helper, and the adapters those plans name. It keeps area B's invoice failure as a recipient failure. WebLN is on this surface. It does not wait for area K's plan; both follow this summary.
- Plan number block: 100–109
- Wave: 4
- Planning step: 11
- Implementation model: Cursor Grok 4.7 · high

### K — Mobile boost sheet

- Rows: R7, R8, R9, R10, R11, R12, R13, R16, R17, R18, R22, R23, R28, R31, R33, R50, R51, R56, R57, R68, R69, R72, R73, R74, R75, R76, R83, R86, R93
- Starts from: `apps/mobile/src/components/boost/BoostSheet.tsx`, `boostFormModel.ts`, `useBoostSheetSend.ts`. Chips: `apps/mobile/src/components/form/SectionChipRow.tsx` and `OptionChipGroup.tsx`. The sheet's Set up action opens More → Value for Value (area H).
- Depends on: areas A, B, C, D, E, H, and I (steps 02, 03, 04, 05, 06, 09, 10; plans 10–19, 20–29, 30–39, 40–49, 50–59, 80–89, 90–99)
- Shares files with: none. This area owns the boost sheet and its send hook. It does not edit `navigation/index.tsx`, `ValueProvidersScreen.tsx`, NWC modules, `accessTier.ts`, the agreement helper, `payments.ts`, website files, or catalogs. There is no WebLN chip on this surface (R17). It does not offer a Podverse donation (R57). It does not wait for area J's plan.
- Plan number block: 110–119
- Wave: 4
- Planning step: 12
- Implementation model: Cursor Grok 4.7 · high

### L — Catalog copy

- Rows: R13, R18, R31, R33, R72, R74, R75, R86
- Starts from: the key names in the plans this step depends on. Catalogs: `packages/i18n-catalog` consumer originals for en-US, es, fr, and el-GR. Do not edit `overrides/`. Grep a key prefix and insert beside its siblings. Login copy stays the existing `authentication.login_required` key (area C). Agreement prose is area D's markdown, not a catalog key.
- Depends on: areas D, E, F, G, H, I, J, and K (steps 05, 06, 07, 08, 09, 10, 11, 12; plans 40–49, 50–59, 60–69, 70–79, 80–89, 90–99, 100–109, 110–119)
- Shares files with: none. This area is the only one that edits catalog JSON. Other areas name keys and do not edit the files.
- Plan number block: 120–129
- Wave: 5
- Planning step: 13
- Implementation model: Cursor Grok 4.7 · medium

### M — Store compliance notes

- Rows: R18, R19, R20, R26, R31, R33, R56, R57, R58, R59, R60, R61, R62, R63, R64, R87
- Starts from: `00-SECURITY-AND-STORES.md` and area D's, E's, and H's plans (agreement text, what leaves the device, CSP findings, the feature flag). Write the notes in this plan set. Do not edit product code, `DRIFT.md`, or catalogs.
- Depends on: areas D, E, and H (steps 05, 06, 09; plans 40–49, 50–59, 80–89)
- Shares files with: none that another area edits.
- Plan number block: 130–139
- Wave: 5
- Planning step: 14
- Implementation model: Cursor Grok 4.7 · medium
- First review settled R56, R58, R60, R61, R64, and R87 in plan 130 (R96–R100). The planner options stay in Decisions to review.

### Close — ticket reply

- Rows: R95
- No planning area. Assemble's last implementation prompt writes `proposed-reply.md`.

## Waves

- Wave 1, no dependencies: area A (step 02, Opus 5.5 · high), area B (step 03, Cursor Grok 4.7 · extra high), area C (step 04, Cursor Grok 4.7 · extra high), area D (step 05, Cursor Grok 4.7 · extra high).
- Wave 2: area E (step 06, Cursor Grok 4.7 · extra high) depends on steps 02, 03, and 05. Area F (step 07, Cursor Grok 4.7 · high) depends on steps 02 and 05. E and F do not depend on each other.
- Wave 3: area G (step 08, Cursor Grok 4.7 · high) depends on steps 02, 05, 06, and 07. Area H (step 09, Cursor Grok 4.7 · high) depends on steps 02, 05, and 06. Area I (step 10, Cursor Grok 4.7 · high) depends on steps 02, 03, and 06. G, H, and I do not depend on each other.
- Wave 4: area J (step 11, Cursor Grok 4.7 · high) depends on steps 02, 03, 04, 05, 06, 07, 08, and 10. Area K (step 12, Cursor Grok 4.7 · high) depends on steps 02, 03, 04, 05, 06, 09, and 10. J and K do not depend on each other.
- Wave 5: area L (step 13, Cursor Grok 4.7 · high) depends on steps 05, 06, 07, 08, 09, 10, 11, and 12. Area M (step 14, Cursor Grok 4.7 · high) depends on steps 05, 06, and 09. L and M do not depend on each other.

## File split

- Area A: the new payment-method module only.
- Area B: `packages/v4v-btc-ln/src/payments.ts`, the BOLT11 decoder, and one export line in `packages/v4v-btc-ln/src/index.ts`.
- Area C: `packages/helpers/src/lib/accessTier.ts` and its test.
- Area D: agreement helper, `packages/helpers/src/index.ts` export, `account_settings` columns, one linear migration, API legal route and MetaBoost refusal, markdown draft, `publicClientConfig`, `accountConsentPhase.ts`, `TermsAcceptanceProvider.tsx`.
- Area E: NWC parse, secret storage, connect screen, session clear (`clearSession`, `signOutThisBrowser`, website session expiry), Alby removal, relay env, redaction test, NWC dependency, `apps/mobile/fdroid/DRIFT.md`, connect route in `navigation/index.tsx`.
- Area F: `apps/web/src/utils/value/webln.ts`.
- Area G: website settings page for Value for Value, and the route area J links to.
- Area H: `ValueProvidersScreen.tsx` and the More item in `navigation/index.tsx`.
- Area I: NWC `BoostPaymentProvider` and keysend TLV. Export line in `packages/v4v-btc-ln/src/index.ts` only if needed, keeping earlier lines.
- Area J: `apps/web/src/components/Boost/**` form, selection, and payment hooks.
- Area K: `apps/mobile/src/components/boost/BoostSheet.tsx`, `boostFormModel.ts`, `useBoostSheetSend.ts`.
- Area L: `packages/i18n-catalog` originals only.
- Area M: notes in this plan set only.

## Order

- Planning models follow the request's Model routing section. Spanning web and mobile is not a reason for Opus. Area A is the one Opus planning step. Areas B, C, D, and E plan at extra high because they cover the invoice check, the sign-in gate, the agreement migration, and NWC secret storage. Every other planning step is Cursor Grok 4.7 · high.
- Implementation models are on each area above. Assemble copies those lines. Opus 5.5 · high is only the shared model (area A), the NWC secret and the NWC payment mapping (areas E and I), and the invoice check (area B).
- R27, R28, R29, and R30 are final. Do not ask them again. Do not block on #787. Do not look for #787's request in this checkout.
- R53, R54, R56, R58, R61, R64, and R87 were operator questions. The first review keeps every planner choice in Decisions to review. R53 and R54 stay as planned: no app maximum and no stored budget. R56, R58, R60, R61, R64, and R87 are settled in that review (R96–R100) and recorded in plans 100, 110, and 130. No second-pass planning step: those edits are the settled sentences in plans that already owned the rows.

## Decisions to review

Collected from each area step's `## Decisions`. Step 01 (Split) has no Decisions section. The first review keeps every choice below. The store rows in step 14 were unchosen; that review settled them, and the chosen line is under each item.

### Step 02 — plan `10-payment-method-model.md`

1. A seventh state, `checking`. It means the adapter has not finished reading device storage, and it shows a spinner. Without it, a connected phone would first flash "Not connected" with a Set up button. The alternative is to start at `not_set_up`.
2. `error` shows as "Not connected" with Set up. The settings screens show the error detail and a retry. The alternatives are to show "Reconnect", or add a fourth label.
3. One remembered value per rail. Both a chip tap and "set as default" on the settings screens write it. The alternative is to store a default and a last-used method separately.
4. Which method pays. The remembered method wins even when it is not connected (the form shows its Set up button). Otherwise the first connected method pays, otherwise the first in list order. On the website WebLN comes before NWC, so listeners who already use a browser extension keep that default. The alternatives are NWC first, or a connected method beating the remembered one.
5. A method that can't run here gets no chip (`unavailable_here`). The alternative is a disabled chip.
6. Item values pair with a tab only by matching rail. This drops the website's fallback to the first item value, which could pair a PayPal tab with a Lightning item value. It changes one edge case on the website. The alternative is to keep the fallback.

### Step 03 — plan `20-invoice-amount-check.md`

1. The reader is plain TypeScript in `@podverse/v4v-btc-ln` and does not check the signature. The alternative was `light-bolt11-decoder`, which would also have to be declared on the mobile app.
2. An invoice is expired at the exact timestamp-plus-expiry millisecond, with no grace interval. The alternative was a few seconds of clock skew.
3. A refused invoice fails that recipient once. The Lightning Address callback is not requested again. The alternative was to fetch another invoice.
4. Testnet, signet, and regtest invoices are payable when the amount and expiry match. The alternative was mainnet only.
5. More than one expiry tag is unreadable. The alternative was to keep the first tag.

### Step 04 — plan `30-sign-in-gate.md`

1. The boost sheet and modal still open while signed out. Submit and the send function stop payment. The alternative was to refuse to open the form from the header boost control.
2. The website donate form (`app_only`) does not use this gate. The alternative was to require an account there too, because it shares `submitBoost`.

### Step 05 — plans `40` through `45`

1. **Eligibility age (R64).** The draft says the listener must meet the age required where they live. Counsel can later put a number in that section and bump `VALUE_FOR_VALUE_AGREEMENT_VERSION`. A number chosen now would ship an unreviewed age into the store text. Plan 43. First review: the sentence stays "You must meet the age required where you live," with no number added. Counsel still approves the agreement before a store build sets the switch.
2. **Launch asks again only for a stale Yes.** The other path was a full-screen prompt for every undecided account, matching Taste Profile. Undecided and No stay in the app and answer when they enable the feature or submit a boost. Plans 41, 44, and 45.
3. **A No records the decline and leaves every other account row in place.** The other path was the listen-stats delete and a separate opt-out time. There is no cooldown column. Plans 40, 41, and 42.
4. **The website uses a full-page gate in `AppChrome` for a stale Yes.** The other path was the boost form only. Plan 45.
5. **The boost sheet does not present the root consent modal.** The other path was opening `TermsAcceptanceProvider` from the sheet. Plan 44. Areas J and K render the agreement on the form.
6. **`app_only` (website donate) does not use this agreement.** The other path was requiring it for every boost scope. Plans 44 and 45.
7. **The row stores `value_for_value_decided_at` with the Yes or No.** The other path was only the accepted flag and the version. Plan 40.

### Step 06 — plans `50` through `56`

1. **R53.** No Podverse per-boost maximum. The alternative was a cap on the send path. Plan 51. Not built.
2. **R54.** Podverse does not ask for a budget and does not store one. The alternative was a prompt and a saved number. Plan 51. Plan 52 omits `max_amount` and `budget_renewal`. Not built.
3. **Paste only.** No camera scanner. The alternative was `expo-camera`. Plan 55.
4. **A missing `state` tag is accepted** when the signature and the `p` tag match. A `state` tag that is present must match. The alternative was requiring `state` every time. Plan 52.
5. **The Alby Hub button opens `https://my.albyhub.com/apps/new`.** Self-hosted hubs use paste. Plan 52.
6. **Sign-in clears the connection, as sign-out does.** The alternative was keeping it when the same account signs in again. Plans 51 and 55.
7. R84 stays as already decided: the spending limit stays with the wallet.

### Step 07 — plan `60-webln-adapter.md`

1. **Silent status check.** The probe calls optional `isEnabled()` and does not call `enable()` until the listener connects, or until `getPaymentProvider()` runs for a method that is already `connected`. Plan 60.
2. **Locked or not yet allowed.** `isEnabled()` resolving `false` on the first look is `not_set_up`. The same `false` after this page was `connected` is `needs_reconnect` with `permission_denied`. Plan 60.
3. **WebLN reasons.** The only reconnect reason is `permission_denied`. Error codes are `timed_out` and `unknown`. Plan 60.
4. **Disconnect.** `disconnect()` suppresses the connected state in memory for this document and writes nothing. It does not revoke the extension's site permission. Plan 60.
5. **What connected shows.** `address` is null. `displayName` is the node alias. Balance is whole sats only when the currency is missing or `sats`. Plan 60.

### Step 08 — plan `70-value-for-value-settings.md`

1. **Route.** `/settings/value-for-value`, linked from every Settings tab. Plan 70.
2. **Return.** `?from=boost` and Back calls `router.back()`. The amount and message stay in `sessionStorage` under `podverse.boost.form_draft`. Plan 70.
3. **Agreement.** A signed-in listener who is undecided, or whose Yes is out of date, sees the agreement and not the wallet list until they answer. After No, the wallet list shows. A current Yes has no revoke control. A signed-out visitor sees the wallets with no agreement. Plan 70.
4. **Entry.** A Value for Value button on the settings page, not a new account-menu row. Plan 70.

### Step 09 — plan `80-mobile-value-for-value-setup.md`

1. **The list links to the connect screen.** Set Up, Reconnect, and the connected open button navigate to `MoreNwcConnect`. The other path was to embed those controls on the list. Plan 80.
2. **A signed-in agreement load shows a spinner until the request settles.** An empty version still skips the agreement. Plan 80.
3. **Back to Boost runs a handler the boost sheet registers, and otherwise calls `goBack`.** The amount and message are not route params. Plan 80.
4. **A failed default save is an inline sentence.** The website uses a toast for the same failure. Plan 80.

### Step 10 — plan `90-nwc-lightning-payment.md`

1. After a wallet code that maps to a reconnect reason, later recipients in that send fail without another wallet call. The other option was to try every remaining recipient. Plan 90.
2. The warning sentence is `value.payment_methods.keysend_warning`: "This wallet cannot pay node addresses. Lightning Address recipients can still be paid." The other option was a shorter "keysend is unavailable" line. Plan 90. Submit stays allowed.

### Step 11 — plan `100-website-boost-form.md`

1. Set Up and Reconnect open `/settings/value-for-value?from=boost`. The other option was calling WebLN `connect()` in the dialog. Plan 100.
2. The amount, name, message, and recipients stay on screen when the method is not connected. The other option was hiding them until the wallet is connected. Plan 100.
3. Answering Yes on the agreement returns to the form and does not pay. The other option was paying as soon as they accept. Plan 100.
4. Submit stays pressable for a signed-out listener. When login allows, it is disabled if the method cannot pay and the local skip switch is off, unless the agreement still needs an answer. Plan 100.
5. The agreement reuses `ValueForValueAgreementGate` inside the boost dialog. The other option was a second layout. Plan 100.
6. **R56.** The form keeps today's message field and MetaBoost post. The other option was to remove or limit that message. Plan 100. First review: keep it on the website as a signed MetaBoost registry note tied to a Podverse account. The payment is the gift. Do not call it a purchased service, do not hide it, and do not unset the switch for it.

### Step 12 — plan `110-mobile-boost-sheet.md`

1. **Method chips use `OptionChipGroup`.** The rail tabs stay the wrapping buttons the sheet already has. The alternative was `SectionChipRow`. Plan 110.
2. **Set Up and Reconnect open More, then Value for Value.** Neither calls `connect()`. Plan 110.
3. **The agreement appears on the sheet after Submit.** Amount, name, and message stay. Plan 110.
4. **Back to Boost reopens the sheet over Value for Value.** Plan 110.
5. **The Alby stub stays.** `AlbyProviderScreen` and the navigation callback still import it. Plan 110.
6. **R56.** The optional public message stays as it is today. Plan 110. First review: keep it on the phone as a signed MetaBoost registry note tied to a Podverse account. The payment is the gift. Do not call it a purchased service, do not hide it, and do not unset the switch for it.

### Step 13 — plan `120-catalog-copy.md`

1. **Skip label:** `Lightning payment is skipped on this build.` The other wording was `Payment is skipped on this build.`
2. **Unavailable rail:** `Sending with this payment type is not available yet.` The other wording was `Sending on this payment type is not available yet.`
3. **Connected:** keep both `value.payment_methods.status.connected` and `value.nwc.status_connected`. The other option was one shared key.
4. **Feature name in translations:** Spanish, French, and Greek follow `media_player.value_for_value` (`Valor por valor`, `Valeur pour valeur`, `Αξία για αξία`). The other option was to leave the English words.

### Step 14 — plan `130-store-compliance-notes.md`

The first review settled these. The options stay so the choice is visible.

1. **R56 and R60.** A public MetaBoost message may be read as a service the gift buys. This client does not enforce `minimum_message_amount_minor`.
   - Option A: leave the message on store builds. The sheet and the MetaBoost post stay. Rejection risk stays with the reviewer.
   - Option B: hide the message on the phone. The Lightning gift can remain. The website can keep the message. That needs a later product edit.
   - Option C: leave the phone switch unset, so store builds hide Value for Value. Apple and Play can differ. Option B applies to both if they ship the same binary.
   - **Chosen:** the public message stays on the website and the phone as a signed MetaBoost registry note tied to a Podverse account. The payment is the gift. Do not call it a purchased service. Do not hide it. Do not unset the switch for it. Plan 130.
2. **R58.** Apple may treat NWC as wallet functionality, which 3.1.5(i) allows for an organization enrollment. This plan does not know the enrollment type.
   - Option A: submit with the non-custodial review notes. No code change. An individual enrollment can be rejected.
   - Option B: confirm organization enrollment before an App Store build turns the switch on. An individual account leaves the switch unset. Play is R61.
   - Option C: leave the App Store switch unset until Apple answers.
   - **Chosen:** App Store submission describes a non-custodial connection where Podverse does not host the wallet or move the funds. The enrollment type does not hide the feature. Plan 130.
3. **R61.** Play's October 2026 policy has a non-custodial software wallet declaration. The app stores a secret that can spend up to the wallet's budget.
   - Option A: file that declaration when Play turns the switch on. The binary is unchanged.
   - Option B: declare that the app is not a wallet or an exchange. Play may still treat the spending secret as wallet software.
   - Option C: leave the Play switch unset until the declaration is filed.
   - **Chosen:** when Play turns the feature on, file the non-custodial software wallet declaration. Plan 130.
4. **R64** (shared with plan 43). The served sentence is "You must meet the age required where you live." No age was added.
   - Option A: counsel accepts that sentence. The Markdown stays as written.
   - Option B: counsel keeps a jurisdiction rule and does not put one number in the text. A rewrite bumps `VALUE_FOR_VALUE_AGREEMENT_VERSION`.
   - Option C: counsel sets one minimum age for every listener. Each locale file changes, the version changes, and older acceptances are asked again.
   - **Chosen:** the age sentence stays "You must meet the age required where you live," with no number added. Counsel still approves the agreement before a store build sets the switch. Plan 130.
5. **R87.** The screen button "Alby Hub" opens `https://my.albyhub.com/apps/new`. "Connect a Wallet" does not name a vendor. There is no "Alby Go" string.
   - Option A: keep the Alby Hub button on store builds. Those words are on the screen.
   - Option B: remove the named button before a store build. Paste and Connect a Wallet remain. Dropping it only on the phone breaks parity with the website panel.
   - Option C: leave the switch unset until the name is confirmed. Local and preview builds can keep the button.
   - **Chosen:** store builds keep the Alby Hub button because it opens the hosted Alby page. Connect a Wallet and paste stay generic. Plan 130.
