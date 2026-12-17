## Value for Value switch

- Surfaces: web, mobile
- Change: One home switch, `VALUE_FOR_VALUE_ENABLED` in `value-for-value.env`, turns Boost, Boosts, and Value for Value on or off together for the website and the phone. `1` shows them. Empty hides the Boost button, the Boosts chip, the boost sheet, the Value for Value settings page, and the agreement prompt. The phone still reads `EXPO_PUBLIC_MOBILE_V4V_ENABLED` at bundle time. Lightning app-value keys, the local skip-payment flag, and the wallet relay URL moved into that same file. MetaBoost signing and app-value keys stay in `metaboost.env`.
- Who notices: A website or phone build with the switch off no longer shows boost controls on shows that can receive boosts. A build with the switch on still shows them only when the show qualifies.
- Operator steps: After deploy, set `NEXT_PUBLIC_VALUE_FOR_VALUE_ENABLED=1` on the web sidecar where Boost should show. Set `EXPO_PUBLIC_MOBILE_V4V_ENABLED=1` on the EAS preview environment, then make a new beta build, where the phone should show it. Local setup copies `VALUE_FOR_VALUE_ENABLED` into both.
