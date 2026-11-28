**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Strike setup points at the shared tunnel and secret

`docs/billing/BILLING-STRIKE.md` is the short path for setting up Strike. Two blocks on that page repeat pages that already own the steps, and one paragraph repeats the sandbox grant rule. Shorten those three spots. Leave the Strike-only steps.

## Rows

R4, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

This plan acts on R4, R8, R10, R11, R31, R32. The other rows are satisfied by editing this file only, keeping every heading, and leaving `docs/proposals/` and `.cursor/` alone.

## Runs after

none

## Files

- docs/billing/BILLING-STRIKE.md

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

Edited in place. Path stays `docs/billing/BILLING-STRIKE.md`.

Headings that must stay, because this plan and later prompts link to them:

- `## 5. Kubernetes` → `#5-kubernetes`
- `## 6. Webhook subscription and the local tunnel` → `#6-webhook-subscription-and-the-local-tunnel`
- `## 7. Checkout channels` → `#7-checkout-channels`
- `## 8. Production` → `#8-production`
- `## 9. Refunds` → `#9-refunds`

## Do not edit

`README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `docs/operations/DOCS-OPERATIONS.md`, `.cursor/`, `docs/proposals/`, and every other file under `docs/billing/`.

## Section 5 — Kubernetes

Replace the secret table with a pointer. Keep the script, the parser-worker sentence, the flag sentence, and the SOPS sentence.

The section body becomes the pointer paragraph, the existing script, then the two sentences that already follow the table.

Paragraph 1: Run the Strike secret script from the monorepo root. The secret name, the keys it holds, and the pods that mount it are in [BILLING.md](BILLING.md#kubernetes).

Keep this command:

```bash
bash ./infra/k8s/scripts/secret-generators/create_billing_strike_secret.sh
```

Keep these sentences, which are already on the page:

The long-running parser workers do not mount this secret. Set `BILLING_STRIKE_ENABLED` to `true` on the API, workers, and management API together, and set `STRIKE_ENVIRONMENT` to `sandbox` or `production`. A secret without the flag does not register Strike.

Apply the encrypted file the script writes with your usual SOPS apply. The script prints the verify and apply commands when it finishes.

Drop the table whose only row is `podverse-billing-strike-opaque`. That row already lives in `docs/billing/BILLING.md` under `## Kubernetes`.

## Section 6 — Webhook subscription and the local tunnel

Keep the webhook URL, the `billing_strike_ensure_webhook` command, the log-line sentence, the "run again after the URL or secret changes" sentence, and the exit sentence.

Delete the tunnel create commands, the `~/.cloudflared/config.yml` YAML block, and the `cloudflared tunnel run podverse-local` command. Those already live in `docs/billing/BILLING-PAYPAL-SANDBOX.md` under `## Named tunnel` and `## Public base URL`.

After the webhook URL, the section says **Dev** must already be serving the API on `:3000`, then:

Use the named tunnel in [BILLING-PAYPAL-SANDBOX.md](BILLING-PAYPAL-SANDBOX.md) (`podverse-local`, **Billing Tunnel**). PayPal, Apple, and Google use that same hostname. Do not create a second tunnel.

Then the existing "With `BILLING_STRIKE_ENABLED` true..." paragraphs, unchanged, including the **Workers** tab label and this command:

```bash
npm run build -w apps/workers
npm run billing_strike_ensure_webhook -w apps/workers
```

Section 4 already points `billing-local.example.com` at the PayPal page. Leave section 4 as it is.

## Section 8 — Production

Keep the five numbered steps. Replace the closing paragraph about `BILLING_SANDBOX_GRANT_ALL` and `BILLING_SANDBOX_ALLOWED_ACCOUNT_IDS` with:

Sandbox purchases in production follow [Grant ledger](BILLING.md#grant-ledger).

The grant rule stays in `docs/billing/BILLING.md` under `## Grant ledger`. Do not copy it back onto this page.

## Leave the rest of the page

Sections 1, 2, 3, 4, 7, and 9 stay. Section 7 is the storefront policy (US only, Android off, the 422 message). Section 9 stays a short pointer at `BILLING-OPERATIONS.md#manual-membership-management`.
