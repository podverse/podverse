# Apple App Store sandbox

Apple billing uses App Store Connect products, App Store Server Notifications V2,
and App Store Server API keys.

## Shared webhook base URL

Use the same public base URL as PayPal:
[BILLING-PAYPAL-SANDBOX.md](./BILLING-PAYPAL-SANDBOX.md).

- Apple webhook URL: `<base>/api/v2/billing/webhooks/apple`
- Keep version **V2** selected in App Store Connect

## Create and capture App Store values

Save the app and key values in the home override
`~/.config/podverse/local-env-overrides/billing-apple.env`. Product ids are passed to
`billingProcessorProductAdd`. They are not env vars.

### App and key values

1. Open App Store Connect, then **Apps** -> **Podverse Next** -> **App Information**
2. Copy **Apple ID** to `APPLE_IAP_APP_APPLE_ID`
3. Open **Users and Access** -> **Integrations** -> **In-App Purchase**
4. Copy **Issuer ID** to `APPLE_IAP_ISSUER_ID`
5. Create or reuse a key, then copy its **Key ID** to `APPLE_IAP_KEY_ID`
6. Download the key (`.p8`) once, move it to
   `~/.config/podverse/secrets/`, and set `APPLE_IAP_PRIVATE_KEY_PATH` to
   that file path

Set these static values in `billing-apple.env`:

- `APPLE_IAP_BUNDLE_ID="com.podverse.app.next"`
- `APPLE_IAP_ENVIRONMENT="sandbox"` (empty stays sandbox; set `production` for the production App Store)

### Product IDs

Recommended product IDs:

- `com.podverse.app.next.premium.nonrenewing.monthly`
- `com.podverse.app.next.premium.nonrenewing.annual`

Create them on **Podverse Next**, not the old Podverse app:

1. **Apps** -> **Podverse Next** -> sidebar **Monetization** -> **Subscriptions**
2. Scroll to **Non-Renewing Subscriptions** and click **Manage**. Do not click **Create** under
   Subscription Groups; that starts an auto-renewable group.
3. Click **+**, enter a Reference Name and the Product ID, then click **Create**
4. On the product page, fill **Availability** (all countries), **Price Schedule**,
   **Display Name and Description** (English (U.S.)), and the **Review Information**
   screenshot, then click **Save**. Do not click **Add for Review**.

A product with any of those sections empty may not load in sandbox. Saved changes can take up
to an hour to appear in sandbox. Product ids cannot be changed or reused after creation, even on
another app in the team. Renewing products already in App Store Connect are unused and need no
setup.

Those two ids are the non-renewing products in
`apps/mobile/storekit/PodverseMembership.storekit`. That file is the simulator catalog only;
App Store Connect never reads it. Checkout does not offer a cadence until its row exists.

Map each id with `billingProcessorProductAdd`, or in management web under **Billing** ->
**Processor Products** (processor `apple`, the product id as **External ID**, **Base Plan**
empty, and the matching **Cadence**). The command only inserts a missing row. It does not
change one management already saved. Until both rows exist, iOS checkout shows "This plan is
not available."

From **Root**, with local Postgres up:

```bash
npm run build -w apps/workers
npm run billing_processor_product_add -w apps/workers -- --processor apple --cadence monthly --product-id com.podverse.app.next.premium.nonrenewing.monthly
npm run billing_processor_product_add -w apps/workers -- --processor apple --cadence annual --product-id com.podverse.app.next.premium.nonrenewing.annual
```

On a cluster, the same flags go to `npm run billing:setup:k8s`. See
[Mapping products without management](BILLING-OPERATIONS.md#mapping-products-without-management).

## Register sandbox ASN URL

1. App Store Connect -> **Podverse Next** -> **App Information**
2. Open **App Store Server Notifications**
3. Set **Sandbox Server URL** to `<base>/api/v2/billing/webhooks/apple`
4. Ensure **Version 2** is selected
5. Save

## Production sandbox allowlist behavior

Sandbox grants follow [Grant ledger](BILLING.md#grant-ledger). Leave
`BILLING_SANDBOX_ALLOWED_ACCOUNT_IDS` empty locally. Outside production every sandbox
purchase counts.

## Sandbox testers

Sandbox Apple Accounts sign in on the device. Podverse does not store their
passwords.

1. App Store Connect → **Users and Access** → **Sandbox** → **Test Accounts**
2. Add a tester. Use an email that is not already an Apple Account.
3. On a physical iPhone, sign in as that Sandbox Apple Account when the
   purchase sheet asks, or under **Settings** → **Developer** → **Sandbox Apple
   Account**.

Sandbox purchases cannot be completed in the iOS Simulator. Apple supports the
sandbox only on a physical device. In the simulator, use StoreKit Testing below.

## Two ways to test a purchase

| Where           | Store                     | API setting                       | Apple credentials     |
| --------------- | ------------------------- | --------------------------------- | --------------------- |
| iOS Simulator   | StoreKit Testing in Xcode | `APPLE_IAP_ENVIRONMENT="xcode"`   | Bundle id only        |
| Physical iPhone | App Store sandbox         | `APPLE_IAP_ENVIRONMENT="sandbox"` | Issuer, key id, `.p8` |

Both paths need the two product rows, so the API can map a purchase to its cadence. Add them
with the commands in [Product IDs](#product-ids). `make local_env_setup` does not map products.

## StoreKit Testing (simulator)

`apps/mobile/storekit/PodverseMembership.storekit` is the local store catalog.
Checkout sells the non-renewing month and year in that file. The file is attached
only when Xcode runs the scheme. Open `apps/mobile/ios/PodverseNext.xcworkspace`,
leave **Mobile Metro** running, set **Run** → **Options** → **StoreKit Configuration**
to that file, and press **Run**. A launch from **Mobile iOS** does not attach it.
Do not copy the file into the generated `apps/mobile/ios` project.

These transactions are not on Apple's servers, so the App Store Server API has
no record of them. With `APPLE_IAP_ENVIRONMENT="xcode"`, the API instead reads
the signed transaction the app posts with the purchase, and the purchase grants
membership. Set in `billing-apple.env`:

```bash
BILLING_APPLE_IAP_ENABLED="true"
APPLE_IAP_BUNDLE_ID="com.podverse.app.next"
APPLE_IAP_ENVIRONMENT="xcode"
```

The issuer id, key id, and `.p8` path may stay empty. Rerun
`make local_env_setup` and restart **Dev** after a change.

Xcode signs these transactions with a local certificate, so the API cannot prove
the app did not write one itself. The API, workers, and management API refuse to
start with `xcode` when `NODE_ENV` is `production`.

Limits of this mode:

- Xcode sends no App Store Server Notifications, so renewals, refunds, and
  cancellations made in Xcode's **Transaction Manager** do not reach the API
  that way. The app posts a renewed transaction StoreKit hands it, and restores
  current purchases each time the membership checkout opens.
- `billingReconcile` finds no record for these purchases and leaves
  them as they are.

## App Store sandbox (physical iPhone)

A sandbox purchase uses the App Store Connect products, a Sandbox Apple Account,
the App Store Server API keys, and `APPLE_IAP_ENVIRONMENT="sandbox"`. Set
**StoreKit Configuration** to **None**, or install with **Mobile iOS**, which
never attaches the file. With the phone on USB, `npm run mobile:ios -- --device`
opens the device list ([APPS-MOBILE.md](/apps/mobile/APPS-MOBILE.md)). The phone
cannot reach `localhost` on the Mac, so point
`EXPO_PUBLIC_MOBILE_API_BASE_URL_IOS` in `apps/mobile/.env` at the Mac's LAN
address before starting **Mobile Metro**.

## Local env

To run Apple In-App Purchase locally, set `BILLING_APPLE_IAP_ENABLED="true"` in
`~/.config/podverse/local-env-overrides/billing-apple.env`, then rerun setup from **Root**:

```bash
make local_env_prepare
make local_env_link
make local_env_setup
```

`APPLE_IAP_BUNDLE_ID` is `com.podverse.app.next`. `APPLE_IAP_ENVIRONMENT` is
`xcode` for simulator testing and `sandbox` for a physical iPhone. The `.p8` path points at a file under
`~/.config/podverse/secrets/`. On Kubernetes the same file is a SOPS secret
mounted at `/var/secrets/apple-iap/AuthKey.p8`
([BILLING.md](BILLING.md#kubernetes)).

## Related

- [BILLING.md](BILLING.md)
- [BILLING-PAYPAL-SANDBOX.md](BILLING-PAYPAL-SANDBOX.md) (shared tunnel)
- [BILLING-OPERATIONS.md](BILLING-OPERATIONS.md)
