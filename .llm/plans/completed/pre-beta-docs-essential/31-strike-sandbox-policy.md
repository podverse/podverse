**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Strike sandbox walkthrough drops the repeated storefront policy

`docs/billing/BILLING-STRIKE-SANDBOX.md` is the short path for the three Strike purchase walkthroughs. The App Store link section and the closing section repeat the storefront policy that `docs/billing/BILLING-STRIKE.md` section 7 already states. Keep the steps. Point at that section for the policy.

## Rows

R4, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

This plan acts on R4, R8, R10, R11, R31. The other rows are satisfied by editing this file only and leaving `docs/proposals/` and `.cursor/` alone.

## Runs after

none

`docs/billing/BILLING-STRIKE.md` section 7 is the policy this page will cite. Plan 30 edits other sections of that file and does not change section 7 or the heading `#7-checkout-channels`. This page can be edited at the same time.

## Files

- docs/billing/BILLING-STRIKE-SANDBOX.md

## Tests

none

Documentation only. No API, web, management-web, or mobile behavior change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none

Edited in place. Path stays `docs/billing/BILLING-STRIKE-SANDBOX.md`.

Headings that must stay:

- `## 3. Mobile, App Store link` → `#3-mobile-app-store-link`
- `## What the sandbox does not prove` → `#what-the-sandbox-does-not-prove`

## Do not edit

`README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `docs/operations/DOCS-OPERATIONS.md`, `.cursor/`, `docs/proposals/`, and every other file under `docs/billing/`.

## Section 3 — Mobile, App Store link

Keep these steps, in this order:

- Use normal store billing (`EXPO_PUBLIC_MOBILE_BILLING="store"`, **Mobile Metro** restarted). The store sheet is available.
- Enable Strike `ios` with allowlist `US` only. Leave `android` off. The Play link is not part of this test.
- `web` must already be on. The button opens the website, and the invoice is created there.
- On `"iPhone 17 Pro"`, open Membership and tap **Pay with Bitcoin on the Web**. The app opens web checkout. The invoice is the website's. The app does not show the invoice panel.

After the allowlist sentence, add:

Why the allowlist is US only, and why `android` stays off, is in [Checkout channels](BILLING-STRIKE.md#7-checkout-channels).

Delete the "Checked 2026-10-11" paragraph, the App Review Guidelines link, and the EU payment-options link. That policy stays on `docs/billing/BILLING-STRIKE.md` section 7.

## What the sandbox does not prove

Replace the section body with:

A sandbox payment does not prove App Review will accept the US link, an EU external-purchase entitlement, Play billing choice, or a production settlement. The storefront limits are in [Checkout channels](BILLING-STRIKE.md#7-checkout-channels). Production uses a production key, `STRIKE_ENVIRONMENT=production`, and a new webhook subscription, as in [Production](BILLING-STRIKE.md#8-production).

Delete the repeated Android billing-choice link. The production pointer stays `#8-production`.

## Leave the rest of the page

The intro, section 1 (Web), and section 2 (Mobile, in-app) stay, including the product-mapping command, the `foss` channel, `EXPO_PUBLIC_MOBILE_BILLING="unavailable"`, and the named device commands (`"iPhone 17 Pro"`, `Pixel_6_Pro_API_33`). Those are the walkthrough. The one-sentence local sandbox grant note in the intro stays. It tells the reader which env file this pass uses.
