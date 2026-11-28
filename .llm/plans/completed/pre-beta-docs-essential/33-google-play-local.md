**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Google Play local docs: one upload section, one reconcile name, one product heading

`docs/billing/BILLING-GOOGLE-PLAY-SANDBOX.md` is the short path for Play Console setup. `docs/billing/BILLING-GOOGLE-PLAY-DEVICE.md` is the short path for buying on a USB phone. Shorten the upload section that repeats the mobile release commands, correct the reconcile command and the Expo SDK line, and fix the device page's pointer at a heading that is not on the sandbox page.

## Rows

R4, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

This plan acts on R4, R8, R10, R11, R12, R13, R14, R31. The other rows are satisfied by editing these two files only and leaving `docs/proposals/` and `.cursor/` alone.

## Runs after

none

The new link targets `docs/operations/mobile/MOBILE-RELEASE-RUNBOOK.md`, which area D owns and this plan does not edit. The heading this plan links is `### Release commands (**Mobile** tab)` (`#release-commands-mobile-tab`). If that heading is still there when this plan runs, use it. If area D has already renamed the heading, link the heading that still introduces `make mobile_eas_android_build` and `make mobile_eas_android_submit`.

## Files

- docs/billing/BILLING-GOOGLE-PLAY-SANDBOX.md
- docs/billing/BILLING-GOOGLE-PLAY-DEVICE.md

## Tests

none

Documentation only. No API, web, management-web, or mobile behavior change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue. The wrong command name is a docs correction. The worker command in code is `billingReconcile` (`packages/worker-commands/src/registry.ts`). `apps/mobile/package.json` has `"expo": "^58.0.0"` and `"expo-iap": "^5.0.0"`. `apps/mobile/APPS-MOBILE.md` under `## Membership billing` already says expo-iap 5.x on Expo SDK 58.

## Moves

none

Both paths stay:

- `docs/billing/BILLING-GOOGLE-PLAY-SANDBOX.md`
- `docs/billing/BILLING-GOOGLE-PLAY-DEVICE.md`

Headings that must stay, because `apps/mobile/APPS-MOBILE.md` links `#app-on-a-testing-track` and this plan links `#map-processor-products`:

- `## App on a testing track` → `#app-on-a-testing-track`
- `## Map processor products` → `#map-processor-products`
- `## Voided purchases` → `#voided-purchases`

## Do not edit

`README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `docs/operations/DOCS-OPERATIONS.md`, `docs/operations/mobile/`, `apps/mobile/APPS-MOBILE.md`, `.cursor/`, `docs/proposals/`, and every other file under `docs/billing/`.

## App on a testing track

Keep the opening paragraph: upload `com.podverse.app.next` to an internal testing track at least once, license testers must opt in, "item not available" means check package name, signing certificate, and `versionCode`, and Play rejects bundles built with Billing Library 7 or older.

In that same paragraph, replace `builds on Expo SDK 57 with expo-iap 5.x` with: the current app's `expo-iap` 5.x meets the requirement. Change the link from `../../apps/mobile/APPS-MOBILE.md#membership-billing` to `/apps/mobile/APPS-MOBILE.md#membership-billing`. Same heading. Repo-root path.

Delete the `make mobile_eas_android_list`, `download`, `build`, and `submit` command block and the bullets that explain `BUILD_ID`, shared commit hashes, `.artifacts/mobile-builds/`, the `beta` and `beta-rollout` profiles, and the eas-cli default rollout. Those commands live in `docs/operations/mobile/MOBILE-RELEASE-RUNBOOK.md` under `### Release commands (**Mobile** tab)`.

Put this in their place:

Build and submit the internal-track binary from the **Mobile** tab. The command list is [Release commands](/docs/operations/mobile/MOBILE-RELEASE-RUNBOOK.md#release-commands-mobile-tab).

Keep these Play Console facts, because `apps/mobile/APPS-MOBILE.md` sends the reader here for the upload steps:

- Upload path: **Test and release** → **Testing** → **Internal testing** → **Create new release** → **App bundles**, then **Next** → **Save and publish**.
- `make mobile_eas_android_submit` sends the newest finished `beta` build to that track and asks before uploading. `BUILD_ID=<id>` selects another build.
- By default the upload is a draft. Testers get nothing until someone rolls it out in Play Console (**Internal testing** → **Edit release** → **Next** → **Save and publish**).
- `ROLLOUT=1` publishes to the track and asks for the versionCode. Play rejects it with "Only releases with status draft may be created on draft app" until the app has had one release rolled out.
- Use a dedicated publisher service account, not the billing service account the API uses. In Play Console → **Users and permissions**, give it only **Release apps to testing tracks** for this app.
- On the first submit, eas-cli asks for that account's JSON key path and offers to store the key on EAS. Later submits reuse it.

## Voided purchases

Replace the two mechanism bullets with:

A refund or chargeback is applied by the Google webhook and by `billingReconcile`, which reads Google's voided-purchase list. The steps are [Reconcile](BILLING-OPERATIONS.md#reconcile).

Keep the last sentence: in Play Console, **Order management** is where a tester refund is issued.

Delete the name `billingReconcileSubscriptions`. Do not describe the 48-hour window or the skip rules here. Those stay in `docs/billing/BILLING-OPERATIONS.md` under `## Reconcile`.

## Device page pointer

In `docs/billing/BILLING-GOOGLE-PLAY-DEVICE.md`, under `## Before the phone`, the first sentence says to finish the sandbox guide through **Seed processor products**. There is no such heading.

Replace that phrase with a link to [Map processor products](BILLING-GOOGLE-PLAY-SANDBOX.md#map-processor-products).

Leave the rest of the device page. The Google account, license tester, internal-testing opt-in, USB, Metro `mobile:dev:device`, and the purchase steps are the short path for that task.

## Leave the rest of the sandbox page

Shared webhook URL, service account, Pub/Sub, prepaid base plans, Play Console access, device and emulator, real-time developer notifications, license testers, map processor products, and local env stay. The pointer at `BILLING-PAYPAL-SANDBOX.md` stays. The pointer at `BILLING.md#kubernetes` stays. The pointer at `BILLING-GOOGLE-PLAY-DEVICE.md` stays.
