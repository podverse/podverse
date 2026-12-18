## Boosts agreement gate and player setup navigation

- Surfaces: api, web, mobile
- Change: Boosts on the phone and the website hides wallet setup until the listener accepts the current agreement. The Boosts screen explains the feature and the methods that surface offers, then asks the listener to read the agreement. The agreement is two collapsed sections, How it works and Terms and Conditions, with a required “I agree to these terms” checkbox. Cancel leaves without saving. I Agree saves Yes for the current version. Yes and No are gone. A later agreement version still lets a connected wallet be disconnected. From the full-player boost sheet, Set Up and Read the Boosts agreement close the overlay, pop the player, and open More Boosts. Back to Boost is gone. The agreement markdown is rewritten in every locale and the agreement version is 2026-12-18.
- Who notices: Listeners who open Boosts, accept the Boosts agreement, or tap Set Up from a boost.
- Operator steps: Set `VALUE_FOR_VALUE_AGREEMENT_VERSION` to `2026-12-18` in local API and web sidecar env files.
