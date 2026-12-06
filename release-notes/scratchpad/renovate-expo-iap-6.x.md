## Mobile store purchases use expo-iap 6.7.2

- Surfaces: mobile
- Change: `expo-iap` moves from 5.8.2 to 6.7.2. Apple checkout still buys a
  non-renewing in-app product, and Play checkout still buys the prepaid subscription
  offer. Store errors now use the OpenIAP codes. A cancelled purchase
  (`user-cancelled`) stays cancelled. Pending, Ask to Buy (`deferred-payment`), and a
  second tap while a purchase is already running (`purchase-in-progress`) stay
  waiting. The first purchase continues.
- Who notices: store-billing builds after the next iOS and Android native build.
  Cancelling a purchase, or tapping buy again while one is in progress, no longer
  shows as a failed purchase.
- Operator steps: ship an iOS build and an Android build of this branch before merge.
  The JS unit gate does not compile the native store module.
