## Lightning invoice amount check

- Surfaces: web, mobile
- Change: Before a Lightning Address invoice is paid, the app reads the BOLT11 invoice and pays it only when the amount is the amount the listener chose and the invoice has not expired. A mismatch, an expiry, or an unreadable invoice fails that recipient and does not pay it.
- Who notices: a listener whose Lightning Address host returns an invoice for a different amount, or an invoice that has already expired. That recipient fails instead of the wallet being handed a different amount.
- Operator steps: none

## Boost requires a signed-in account

- Surfaces: web, mobile
- Change: A listener can boost with any signed-in account, including a lapsed one. Submit while signed out shows "Log in to use this feature." and does not pay. The website donate page stays payable without an account. The boost form still opens while signed out, and the name and message stay locked until sign-in.
- Who notices: a listener who tries to boost without an account
- Operator steps: none

## Value for Value agreement text

- Surfaces: web, mobile
- Change: The agreement explains that a Value for Value payment is a voluntary gift, that the app does not hold it, and who receives it. The text is a draft until counsel reviews it.
- Who notices: a listener who reads the agreement
- Operator steps: none

## Payment method copy

- Surfaces: web, mobile
- Change: Boost, Value for Value settings, and wallet connect show connection status, setup actions, and wallet errors in English, Spanish, French, and Greek.
- Who notices: a listener sending a boost or connecting a wallet
- Operator steps: none

## Value for Value agreement on the account

- Surfaces: api
- Change: Each account can record a Yes or No for the Value for Value agreement, including which version they answered and when. Existing accounts stay unanswered until they choose.
- Who notices: nobody until the agreement screens ship
- Operator steps: none

## Value for Value agreement on the API

- Surfaces: api, web
- Change: A signed-in listener can read the Value for Value agreement and record Yes or No. MetaBoost app assertion and its rate-limit status refuse an account that has not accepted the current version. The public client config includes that version.
- Who notices: a signed-in listener using MetaBoost from the app
- Operator steps: none

## Value for Value agreement after sign-in on mobile

- Surfaces: mobile
- Change: After site terms and Taste Profile, a listener who already accepted an older Value for Value agreement sees the current one and answers Yes or No before the app continues. A listener who has never answered, or who answered No, continues into the app and accepts when they enable the feature or submit a boost.
- Who notices: a listener on mobile whose earlier Yes is out of date
- Operator steps: none

## Value for Value agreement after sign-in on the website

- Surfaces: web
- Change: After the disclaimer, site terms, and Taste Profile, a signed-in listener whose earlier Yes is out of date sees the current Value for Value agreement and answers before the site continues. A listener who has never answered, or who answered No, is not stopped on this screen.
- Who notices: a signed-in listener on the website whose earlier Yes is out of date
- Operator steps: none

## Nostr Wallet Connect

- Surfaces: web, mobile
- Change: A listener can connect a Lightning wallet with Nostr Wallet Connect on the phone and on the website. The connection stays on the device and is cleared on sign-out. The wallet sets the spending limit.
- Who notices: listeners who boost, on builds where Value for Value is shown
- Operator steps: none

## NWC Lightning payment

- Surfaces: web, mobile
- Change: A connected NWC wallet pays a boost on the existing Lightning path. Lightning Address recipients are paid with the invoice the amount check already accepted. Node recipients are paid with keysend, including the boost record. A wallet that cannot keysend still pays Lightning Address recipients, and node recipients fail. The wallet's own spending limit applies.
- Who notices: a listener who boosts with NWC.
- Operator steps: none

## Alby OAuth removal

- Surfaces: mobile
- Change: The phone no longer connects to Alby with OAuth. The four EXPO_PUBLIC_ALBY values are unused. A phone that still has Alby tokens from an earlier build drops them on launch and shows the wallet as not connected.
- Who notices: listeners who had connected Alby on a v5 build
- Operator steps: Do not set an Alby OAuth client id. Value for Value still shows only when EXPO_PUBLIC_MOBILE_V4V_ENABLED is 1.

## Value for Value settings on the website

- Surfaces: web
- Change: Settings links to a Value for Value page that lists WebLN and Nostr Wallet Connect, shows whether each is connected, and connects or disconnects them on this browser. A listener who has not answered the current agreement sees that agreement before the wallet list. The boost form's Set up control opens this page and can return to the form.
- Who notices: listeners who open Value for Value settings, or who set up a wallet from the boost form, on the website
- Operator steps: none

## Value for Value setup on the phone

- Surfaces: mobile
- Change: More → Value for Value lists Nostr Wallet Connect and shows whether it is connected. Set Up and Reconnect open the connect screen, where Alby Hub is a shortcut and disconnect lives. A signed-in listener who has not accepted the current agreement sees that agreement before the wallet list. The boost form can open this screen and return with the amount and message kept. Builds that leave the Value for Value switch unset, including free-software Android, keep the More row hidden. The phone does not offer a donation to Podverse.
- Who notices: listeners on phone builds where Value for Value is shown
- Operator steps: none

## Website boost form

- Surfaces: web
- Change: The boost form lists WebLN and Nostr Wallet Connect on Lightning, shows whether the selected method is connected, and opens Value for Value settings from Set Up. A signed-out listener is asked to log in before a creator boost is paid. A signed-in listener accepts the current Value for Value agreement before that payment. The amount and the message stay in place through setup.
- Who notices: listeners who open Boost on the website
- Operator steps: none

## Mobile boost sheet

- Surfaces: mobile
- Change: The boost sheet lists the payment methods for the selected rail and shows whether the selected one is connected. Set Up and Reconnect open More, then Value for Value, and return with the amount, name, and message kept. A signed-out Submit asks the listener to log in. A signed-in listener who has not accepted the current agreement answers it on the sheet before a payment. The phone has no WebLN method and does not offer a donation to Podverse. A non-production build that skips payment says so on the sheet.
- Who notices: a listener who opens the boost sheet on a phone build where Value for Value is shown
- Operator steps: none

## Wallet identity on connect

- Surfaces: mobile
- Change: Connecting a wallet now shows which wallet answered, and refuses the connection when two wallets answer at once.
- Who notices: a listener connecting a Lightning wallet on the phone
- Operator steps: none

## Payment proof

- Surfaces: web, mobile
- Change: A boost counts as paid only when the wallet returns proof of payment.
- Who notices: a listener whose wallet returns a payment the app cannot check
- Operator steps: none

## Wallet cleared on sign-out and sign-in

- Surfaces: mobile
- Change: Signing out or signing in as a different person removes the connected wallet from the phone.
- Who notices: a listener who signs out, or who signs in on a phone that already had a wallet connected
- Operator steps: none

## Wallet setup requires sign-in

- Surfaces: mobile
- Change: Connecting a Lightning wallet on the phone now requires signing in.
- Who notices: a listener who opens wallet setup while signed out
- Operator steps: none

## Android wallet backup exclusion

- Surfaces: mobile
- Change: On Android, the wallet connection is no longer included in phone backups or transfers.
- Who notices: a listener who backs up or transfers an Android phone
- Operator steps: Needs a native rebuild.

## Fresh install clears the wallet

- Surfaces: mobile
- Change: Deleting and reinstalling the app on iPhone removes the connected wallet.
- Who notices: a listener who deletes and reinstalls the app on iPhone
- Operator steps: none

## Pasted wallet connection

- Surfaces: mobile
- Change: The pasted wallet connection is hidden while typing and removed from the clipboard once it works.
- Who notices: a listener who pastes a wallet connection on the phone
- Operator steps: none

## Website Content-Security-Policy

- Surfaces: web
- Change: The website now sends a Content-Security-Policy. It blocks framing and object embeds. It does not block injected scripts, because a strict script-src would stop WebLN.
- Who notices: a browser loading the website
- Operator steps: none

## Wallet monthly limit request

- Surfaces: mobile
- Change: Connecting a wallet now asks for a 50,000 sat monthly limit, which you can change in your wallet.
- Who notices: a listener connecting a Lightning wallet on the phone
- Operator steps: none

## Large boost confirmation

- Surfaces: mobile
- Change: Boosts of 10,000 sats or more ask you to confirm on the phone.
- Who notices: a listener who sends a Lightning boost of 10,000 sats or more on the phone
- Operator steps: none
