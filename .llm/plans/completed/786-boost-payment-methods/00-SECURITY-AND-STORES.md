# Security and store review

Input for the planning run, written 2026-12-14. Area plans turn the **Required** items into work.
The store rules were checked against the published pages on this date. Re-read them before
submitting a build.

## Security

### Required

1. **Check the invoice before paying it.**
   - `sendLnaddressPayment` (`packages/v4v-btc-ln/src/payments.ts`) passes the Lightning Address
     server's invoice (`invoice.pr`) straight to `provider.payInvoice`. It never decodes the
     invoice.
   - A browser wallet usually asks the listener to confirm, so the risk was small. NWC pays with no
     prompt, up to the connection's budget. A bad or compromised Lightning Address host could
     return an invoice for more than the listener chose.
   - Decode the BOLT11 invoice in the shared package. Refuse to pay unless its amount equals the
     requested msat and it has not expired. Use a pure-JavaScript decoder that both apps can import.
     Fail that recipient the same way as other failures.
2. **The NWC secret is spending authority.**
   - Mobile: Secure Store with a this-device-only, after-unlock keychain class. No iCloud or
     Android backup.
   - Website: browser storage, as decided. Any script running on the page can read it, so the
     website's Content Security Policy and third-party scripts are part of this change's review.
     The planner records what the site loads today.
   - Never send it to our API. Never write it to logs, observability, the mobile error log
     (`sync_event_log`), analytics, crash reports, or MetaBoost.
   - A unit test proves that the error and log paths redact a `nostr+walletconnect://` string.
3. **Clear on every session end.** On mobile, clearing goes through `clearSession`. On the
   website, it runs on logout and on session expiry. The data must be gone before the next account
   can act (**mobile-account-scoped-data**).
4. **Strict connection-string parsing.**
   - The scheme must be `nostr+walletconnect`.
   - The wallet public key must be 64-character hex, and the secret must be 64-character hex.
   - Relays must be `wss://`. Allow `ws://` only on a non-production build.
   - Reject anything else, and never echo the secret into the UI or an error.
5. **Wallet-approval flow.**
   - The secret never leaves the device. The link carries only the app's public key.
   - Accept the wallet's info event only when it is signed by the wallet key and `p`-tagged to this
     app's key.
   - The deep-link callback carries nothing secret. A forged callback can only make the app wait,
     then time out.
6. **Encryption.** Use NIP-44 when the wallet's info event lists it, and NIP-04 otherwise. The
   planner confirms what `@getalby/sdk` does.
7. **No unattended payments.**
   - Every payment starts from a Submit tap and has an in-flight guard (**input-rate-control**).
   - No streaming and no automatic boosts.
   - The total is visible before Submit.
8. **Payments happen on the client.** The server cannot stop a wallet payment. The login and
   agreement checks are client gates on both surfaces. The API also refuses MetaBoost-related calls
   it serves when the account has not accepted the current agreement. The planner lists which calls
   those are.

### Recommended (operator decides; see questions)

- A per-boost maximum set by the app, separate from the wallet budget.
- On the website, where storage is weaker, ask the listener to set a budget in the wallet.

## Store compliance

### Apple App Store (guidelines page dated 2026-10-16)

- **3.2.1(vii), monetary gifts without in-app purchase.** All three conditions must hold:
  1. The gift is completely optional.
  2. 100% of the funds go to the receiver.
  3. The gift is not connected to receiving digital content or services.

  Creator boosts meet the first two. `boostPaymentScope` `creator_only` never adds a Podverse
  recipient, and the splits are the creator's own value block. The third is the risk: a boost can
  carry a public MetaBoost message, and mbrss-v1 can set a minimum amount for a message. A
  reviewer could read the message as a service the payment buys. Question 7.
- **3.1.1.** "Tip the developer" must use in-app purchase. The phone app must never offer a
  donation to Podverse itself. The website's `/donate` page (`app_only`) stays off mobile.
  Cryptocurrency must never unlock a feature, so a boost must never grant membership, badges, or
  anything else.
- **3.1.5(i), wallets.** Allowed only from developers enrolled as an organization. NWC holds no
  funds, but Apple may still treat a wallet connection as wallet functionality. Question 8.
- **Review notes.** The submission explains:
  - The app is non-custodial and holds no funds.
  - Payments go directly from the listener's own wallet to recipients the podcaster chose.
  - 100% goes to those recipients, and nothing is unlocked.
  - Value for Value is opt-in behind sign-in and an agreement.
  - A test wallet for the reviewer: an NWC faucet string, entered in the review notes and never
    committed.

### Google Play (Payments policy; crypto wallet policy updated October 2026)

- **Tips to creators** need no Play billing when 100% goes to the creator and nothing is granted:
  no content, service, stickers, or badges. This is the same condition as Apple's, with the same
  MetaBoost message question.
- **Financial features declaration.** The October 2026 crypto exchange and software wallet policy
  has a "non-custodial software wallet" option. Question 9.
- **Data safety form and Apple privacy labels.** The planner lists what boosts send off the device:
  - The sender name and message, to MetaBoost.
  - The payment, to Lightning recipients.
  - Nothing to Podverse's API about the payment.

  The operator updates both forms.
- **Free-software Android.** Value for Value stays off. Nothing changes there.

### Precedent

Fountain 1.4.0 and Castamatic 12.5 ship NWC on both stores (see #770). That is precedent, not a
guarantee. Insight Timer was approved for 12 months and then told to move tips to in-app purchase.

## Agreement text

- The agent drafts plain-language Markdown, bundled with the API like the Taste Profile agreement.
- It is marked **draft pending legal review**. An agent cannot make text legally acceptable. The
  operator's counsel approves it before a store build turns Value for Value on.
- Topics the draft covers:
  - Podverse is non-custodial and never holds funds.
  - Payments are voluntary gifts, they are irreversible, and they unlock nothing.
  - 100% goes to the recipients in the creator's feed.
  - Splits and recipients are the creator's.
  - Third-party wallets and relays are not Podverse's. The listener's wallet terms apply.
  - Boost messages are public and are sent to a third-party MetaBoost server.
  - The listener keeps the connection secret safe. Revoke it in the wallet. Sign-out clears it on
    that device.
  - Taxes and legality in the listener's jurisdiction are the listener's responsibility.
  - The eligibility age (question 5).
  - No refunds from Podverse.
  - Contact.
