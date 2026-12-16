# Boost payment methods — request

Status: answered 2026-12-14. Ready for the planning run.

## Request

Before we proceed, it is planned in our future that we will support multiple different payment
options for purposes of boosting. For example, we are adding Noster, it looks like today, and also
something specific to AlbiHub. But we may add Ethereum in the future or other blockchain or related
services that allow for paying with stablecoins, and we may even add PayPal in the future.

Does our system and infrastructure have a good architecture to be able to support users switching
between these? We need to be able to surface this to users so it is clear which payment vehicle
they are using and when. I imagine the boot screens may need to display this information of which
provider they are using, and a boost screen should show the user all of the available supported
options for payment.

But when the user presses it, the form itself should tell the user if it is connected or not. And
if it's not, it should direct them through the setup flow or put a button that allows them to go
through the setup flow. And if it is, it should just display the boost form, and maybe there could
be like a green connected text and indicator somewhere so the user knows that it is enabled. There
may be different ways of handling this, and there may be needs for the user to log back in again or
things like that that may be service specific. This needs to be refined and potentially nuanced
with each individual service provider. Create and save plan files for this work locally and ask
questions for any ambiguity you have. And remember, we need as much parity between web and mobile
as we can, albeit, web has a WebLN feature that will not be supportable on mobile.

### Follow-up request (2026-12-14)

Before we proceed, we want to make sure that our plan and run process uses Grok 4.7 as much as
possible, unless you think something is so important that Opus 5.5 you carry it out. Furthermore,
I need you to assess the security of this process and also if we can make it so that it will
comply with the Apple and Google stores on mobile. For we want to make sure that we do it in a way
that complies with it, and we probably need a clear and concise and legally acceptable terms and
conditions specifically for approving of using this device.

And also, I think we may have decided that users must be logged in in order to use this feature.
If I'm wrong about that, correct me somewhere in the planning run to ask for clarification. But I
think we want users to log in, and if they enable the value for value feature, there should be
terms and conditions that they have to accept, and it should be able to be version controlled.

And we should also be able to force users to accept new terms and conditions over time, similar to
how we have other terms and conditions. So make sure your plans account for this all as well, and
you should aggressively ask questions over important pieces where you have significant ambiguity.

## Model routing

This section overrides the abcplan § Split model rule. Spanning web and mobile is not a reason
for Opus here.

**Planning run:** every step is **Cursor Grok 4.7**. That covers the split (high), every area
step (high), the review (medium), and the assembly (high). There is one exception: the area step
that plans the shared payment-method model and adapter contract uses **Opus 5.5 high**, because
the proposed design below leaves that architecture to the planner and every other area builds on
it. An area step that plans the NWC secret storage, invoice verification, the agreement migration,
or the sign-in gate runs at **extra high**.

**Implementation run:** every prompt defaults to **Cursor Grok 4.7**, at the lowest
reasoning that reliably completes the prompt (**copy-pasta-recommend-model**). **Opus 5.5 high**
is used only for these prompts:

- The shared payment-method model and adapter contract, which every other prompt builds on.
- The NWC adapter: secret storage, payment mapping, and keysend TLV encoding. This is money and a
  credential.
- Invoice amount verification before payment. This is money.

Everything else is Cursor Grok 4.7, and those plans resolve every either/or for it:

- UI, chips, and setup screens
- The agreement endpoint and copy
- The migration, at extra high because it is persisted data
- i18n, E2E, Maestro, and docs

## Security and stores

Read `00-SECURITY-AND-STORES.md`. Its **Required** items become plan work.

## Sign-in today (correction)

Boosting does **not** require sign-in today. On both surfaces a signed-out listener can pay. Only
the name and message stay locked: `useBoostSheetSend.ts` on mobile, and `BoostFormFields.tsx`
`isLoggedIn` on the website. Requiring sign-in is a behavior change and diverges from
**mobile-anonymous-vs-account-features**. The operator confirmed it below.

### Dependency: the free-account policy (2026-12-14)

**Decided.** Boosting is **account** tier: any signed-in account can boost, including a lapsed
one. The sign-in gate uses the generic `authentication.login_required` copy ("Log in to use this
feature.") and no membership wording. A free account only comes from a lapsed trial or Premium.
These answers are final. Do not ask them again, and do not block this planning run on #787.

#787 (free account tier) is planned and implemented in another worktree, and it merges to
`develop` before this set is implemented. Its request is not in this checkout. Do not look for
it, and do not wait for its plans.

**What #787 owns, and this set must not redesign:** subscribe and follows, queue and history,
Add by RSS, playback position, renewal reminder timing, gate copy for membership features, and
the shape of `evaluateFeatureAccess`. Cite those only to say this set leaves them alone.

**The one crossover, and how to plan it without #787's code.** One plan adds `boost: 'account'`
to `FEATURE_REQUIRED_TIER` in `packages/helpers/src/lib/accessTier.ts` and gates boost send on
both surfaces through the existing evaluators (`evaluateFeatureAccess`, web `useMembershipGate`,
mobile `useAccessTier`). A signed-out tap uses `authentication.login_required`. A signed-in
account, lapsed or not, is allowed. Name those symbols. Do not paste today's tier table, and do
not anchor that plan to line numbers: #787 edits that file first. On implementation, this branch
is rebased onto `develop` and the `boost` key is added beside whatever #787 left.

**No second planning session for the payment work.** The payment-method model, the adapters,
NWC, the agreement, the chips, and the store notes are planned against this tree and do not
change when #787 lands. After the rebase, re-plan only if the boost gate's call sites moved to
files that plan did not name.

## Versioned agreement: reuse the Taste Profile pattern

The Taste Profile agreement already does what the request asks. Copy its shape for a Value for
Value agreement:

- **Version:** an env value, `TASTE_PROFILE_AGREEMENT_VERSION` (date-shaped id, in
  `dev/env-overrides/local/legal.env.example` and `apps/api/ENV.md`). A new value prompts accounts
  that accepted an older one.
- **Text:** Markdown bundled with the API, with an optional mount
  (`TASTE_PROFILE_AGREEMENT_CONTENT_DIR`). It is served localized for a signed-in account at
  `GET /legal/taste-profile-agreement`.
- **Stored:** `listen_stats_accepted` and `listen_stats_agreement_version` on `account_settings`
  (`packages/orm/src/entities/account/accountSettings/accountSettings.ts`). New columns go through
  a linear migration plus `make db_regen_linear_baseline`.
- **Decision helpers:** `packages/helpers/src/lib/tasteProfileConsent.ts` has `allowed`,
  `opted_out`, `stale_acceptance`, and `undecided`, plus "prompt required".
- **Clients:** `publicClientConfig` exposes the current version (`tasteProfileAgreementVersion`).
  Mobile resolves one consent surface in `apps/mobile/src/terms/accountConsentPhase.ts` and
  `TermsAcceptanceProvider.tsx`.
- **Site terms:** a separate, account-wide mechanism. It uses `TERMS_OF_SERVICE_VERSION`,
  `POST /account/accept-terms`, and the `skipTermsAcceptance` route option. Its versioning is the
  model, but the Value for Value agreement does not replace it.

## Glossary

- "Noster" — Nostr. Here it means Nostr Wallet Connect (NWC, NIP-47), from #770.
- "AlbiHub" — Alby Hub, a self-custodial Lightning wallet that gives out NWC connections.
- "boot screens" — boost screens: the web boost form and the mobile boost sheet.
- "payment vehicle" / "provider" — what this plan calls a **payment method** (below).

## Terms this set uses

- **Rail** — what the creator accepts, from the feed's value block: `lightning`, `paypal`,
  `patreon`, `buymeacoffee`, and later a stablecoin or other chain. The feed decides the rails.
- **Payment method** — how this listener pays on one rail: WebLN, NWC, and later an Ethereum
  wallet or a PayPal account. The listener decides the method.
- **Connection state** — whether a method is ready to pay on this surface: not available here,
  not set up, connecting, connected, needs reconnect, or error.

## Orientation

Checked on 2026-12-14.

**What already holds up**

- Rails are already modeled and shown. Both surfaces build one tab per rail from the feed.
  - Web: `apps/web/src/components/Boost/hooks/useBoostSelection.ts`, with tabs rendered in
    `BoostFormBase.tsx`.
  - Mobile: `apps/mobile/src/components/boost/boostFormModel.ts` (`buildBoostValueTabs`), used by
    `BoostSheet.tsx`. Mobile tabs other than Lightning tell the listener that sending is not
    available yet.
- The Lightning payment step is already separate from the wallet.
  - `packages/v4v-btc-ln/src/boostPaymentProvider.ts` defines `BoostPaymentProvider`
    (`payInvoice`, `keysend`).
  - `sendManualBoost.ts` handles splits, ordering, the boost record, and per-recipient results.
    Any Lightning wallet that implements the provider pays through the same path.
- MetaBoost posting is separate from payment, in `@podverse/v4v-metaboost`. Only BTC is a
  supported MetaBoost currency today (`isPodverseMetaBoostCurrencySupported`).

**What is missing**

- There is no shared idea of a payment method or its connection state.
  - Web hardwires WebLN in `apps/web/src/utils/value/webln.ts`. `useBoostPayments.ts` calls
    `ensureWeblnEnabled()` only after Submit. A missing wallet appears as a failed status on
    every recipient, with the English text "WebLN wallet not available." The form never shows
    the connection before Submit.
  - Mobile hardwires Alby. `apps/mobile/src/v4v/valueProviders.ts` is a registry with one key,
    `alby`. `useBoostSheetSend.ts` has its own `albyPhase`: `loading`, `not_configured`,
    `disconnected`, `connected`. Screens: `apps/mobile/src/screens/v4v/ValueProvidersScreen.tsx`
    and `AlbyProviderScreen.tsx`.
- Rail tab building is duplicated. The `mergeLightning*` and value-key logic appears in both
  `useBoostSelection.ts` (web) and `boostFormModel.ts` (mobile).
- The website has no page for wallet setup. `apps/web/src/app/settings/` has no payment section.
- `sendManualBoost` is Lightning-only, which is right for that rail. A future rail needs its own
  send function behind the same form, not a branch inside this one.

**Conclusion.** The payment layer is shaped well for more Lightning wallets. Rails already work.
The missing layer is above it: a shared model of the methods, connection state, and the
listener's choice, which both apps render the same way.

## Proposed design (planner refines)

1. **Shared model, framework-free.** Add it to a package both apps may import, such as
   `@podverse/v4v-helpers` or a new `@podverse/v4v-payment-methods`. The planner checks
   **architecture-tier-dependencies**. It contains:
   - A method descriptor: key, rail, label key, surfaces it runs on, and capabilities (for
     Lightning: invoice, keysend).
   - A connection-state union:
     - `unavailable_here`
     - `not_set_up`
     - `connecting`
     - `connected`, with display name, capabilities, and optional balance and address
     - `needs_reconnect`, with a reason
     - `error`
   - Rail tab building, moved out of the two apps.
   - The rule for picking the method a boost uses for a given rail.
2. **Adapters per app.** Each method is an adapter with `getState`, `subscribe`, `connect`,
   `disconnect`, and a rail-specific payment provider. For Lightning that is
   `BoostPaymentProvider`.
   - Web: WebLN and NWC.
   - Mobile: NWC.
   - Service-specific behavior lives in the adapter: reconnect, budgets, revoked connections, and
     expired logins. The adapter reports `needs_reconnect`, and the form renders it the same way
     for every method.
3. **Boost form, both surfaces.**
   - Rail tabs stay as they are.
   - Under the tabs, a chip row lists that rail's methods on this surface. The selected chip is
     the method that pays. A status indicator shows green "Connected", "Not connected", or
     "Reconnect". Reuse `ChipRow` from `@podverse/ui` on the website and `SectionChipRow` or
     `OptionChipGroup` (`apps/mobile/src/components/form/`) on the phone.
   - When the method is not connected, the row shows a Set up or Reconnect button. Setup returns
     the listener to the same form with the amount and message kept. The form does not wait until
     Submit to find this out.
   - When it is connected, the form shows as it does today.
   - When a rail has no method on this surface, the row follows **deferred-feature-placeholders**.
   - The local skip switch (`LOCAL_BOOST_SKIP_PAYMENT`) keeps working and labels itself on
     non-production builds.
4. **Setup surface, both apps.** Mobile keeps More → Value for Value. The website gets a matching
   page. Each lists the methods for each rail with their connection state, plus connect,
   disconnect, and set-as-default actions.
5. **NWC from #770 is the first new adapter.** WebLN becomes an adapter on the website. Alby OAuth
   goes away (#770). #705 is superseded.
6. **Later rails** (PayPal, a stablecoin or Ethereum wallet) add a rail send function and
   adapters. No form changes. The planner does not build them. It confirms the model can express
   them:
   - PayPal is a redirect or checkout flow that likely needs server credentials.
   - An Ethereum wallet is injected on the web and uses WalletConnect on mobile.
   - MetaBoost currency support is its own decision.

**Intentional divergence.** WebLN exists only on the website. It is a browser extension, and the
mobile app has no equivalent. Everything else should match.

## Operator answers

Answered 2026-12-14.

1. **#770 order.** It lands inside this set. The shared model comes first, and NWC is the first
   new adapter. #770 is not shipped separately before this set.
2. **NWC on the website.** Yes. The secret is saved in browser storage and cleared on sign-out.
3. **Alby Hub.** It is a connect shortcut inside NWC: one method, with an Alby Hub button.
4. **Storage.** Connections and the chosen method stay on the device. Nothing goes to the server.
5. **Sign-out.** It clears every wallet connection on both surfaces, and on account switch.
6. **Website setup.** The website gets a settings page that matches More → Value for Value on the
   phone. The boost form's Set up button also links to it.
7. **Rails built now.** Lightning only: WebLN, plus NWC on both surfaces. PayPal and crypto rails
   are only modeled.
8. **Issue.** A new issue was opened: #786. It links #770 and #705.
9. **Switching methods.** The operator's words: "Instead of a change button, I am thinking that
   both web and mobile should use the chips style of design to switch between different service
   providers." So both surfaces show a chip row of the rail's methods. The selected chip pays, and
   the last selected chip per rail is remembered on the device.

The #770 defaults in `.llm/plans/active/770-nwc-wallet/OPERATOR-REVIEW.md` still apply:

- The spending limit is left to the wallet.
- The default relay is `wss://relay.getalby.com/v1`, with an optional env override.
- Wallets without keysend are allowed, with a warning before submit.
- Store review acceptance of named third-party wallets is still the operator's to confirm.

## Issue

- https://github.com/podverse/podverse/issues/786 — this set. Commits reference #786, and also
  #770 for the NWC work.
- https://github.com/podverse/podverse/issues/770 — NWC on mobile, the first adapter
- https://github.com/podverse/podverse/issues/705 — superseded by #770

## Ticket reply

An operator deliverable for the last implementation step, not a product change. That step writes
`proposed-reply.md` in this set and repeats it in a fenced `text` block. Do not post it. Do not
recommend posting or closing until the change is merged into `develop`. Then recommend comments
and closes for #786 and #770, and the close of #705 as superseded. Write a few sentences for the people in
the thread, with no file names or plan names.

Related review note for #770 defaults: `.llm/plans/active/770-nwc-wallet/OPERATOR-REVIEW.md`.

### Review of the first planning pass

Recorded 2026-12-15. Every planner choice in `00-SUMMARY.md` under `## Decisions to review` stays. The store rows that were still unchosen are settled by this quote:

> Keep every planner choice in Decisions to review. The open store rows are now decided: the public message stays on the website and the phone as a signed MetaBoost registry note tied to a Podverse account and the payment is the gift, so do not call it a purchased service, do not hide it, and do not unset the switch for it; App Store submission describes a non-custodial connection where Podverse does not host the wallet or move the funds, and the enrollment type does not hide the feature; when Play turns the feature on, file the non-custodial software wallet declaration; the age sentence stays You must meet the age required where you live, with no number added, and counsel still approves the agreement before a store build sets the switch; store builds keep the Alby Hub button because it opens the hosted Alby page, while Connect a Wallet and paste stay generic.

- **R56 and R60.** The public message stays on the website and on the phone. It is a signed MetaBoost registry note tied to a Podverse account. The payment is the gift. Do not call the note a purchased service. Do not hide the message. Do not leave the feature switch unset because of the message. Plans 100, 110, and 130.
- **R58.** App Store submission describes a non-custodial connection. Podverse does not host the wallet and does not move the funds. The enrollment type does not hide the feature. Plan 130.
- **R61.** When Play turns the feature on, file the non-custodial software wallet declaration. Plan 130.
- **R64.** The age sentence stays "You must meet the age required where you live." No number is added. Counsel still approves the agreement before a store build sets the switch. Plan 130.
- **R87.** Store builds keep the Alby Hub button because it opens the hosted Alby page. Connect a Wallet and paste stay generic. Plan 130.
