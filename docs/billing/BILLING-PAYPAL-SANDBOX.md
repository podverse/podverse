# PayPal sandbox

Local processor webhooks need a public HTTPS URL that forwards to the API on
`http://localhost:3000`. PayPal, Strike, Apple, and Google all use the same base URL.

## Named tunnel

The **Billing Tunnel** terminal tab is in `org-shared/.vscode/terminals.json`. **Dev** must
already be serving the API on `:3000`.

The operator keeps the named `podverse-local` tunnel and the `billing-local.podcastdj.com` DNS
record for rare sandbox vendor-webhook testing. It is **not** part of the k3s cluster or its
`podcastdj` Cloudflare Tunnel, and it returns HTTP 530 when the connector is stopped. Start the
connector only for an active test window and stop it immediately when testing ends; never point it
at alpha/production data or a cluster origin. See the canonical [network exposure record](https://github.com/mitchdowney/k.podcastdj.com/blob/main/docs/k8s/NETWORK-EXPOSURE.md).

One-time setup, from **Root**, after `cloudflared tunnel login` on the Cloudflare account
that owns the DNS zone:

```bash
cloudflared tunnel create podverse-local
cloudflared tunnel route dns podverse-local billing-local.example.com
```

`~/.cloudflared/config.yml` routes that hostname to the local API. The credentials file is
the JSON `cloudflared tunnel create` writes next to it (`~/.cloudflared/<tunnel-uuid>.json`).
Do not commit that JSON.

```yaml
tunnel: podverse-local
credentials-file: ~/.cloudflared/<tunnel-uuid>.json

ingress:
  - hostname: billing-local.example.com
    service: http://localhost:3000
  - service: http_status:404
```

`billing-local.example.com` stands in for a hostname on a DNS zone you control.
`cloudflared` needs the absolute path of the credentials file in `credentials-file`.

Start it in **Billing Tunnel** only while a processor delivers test webhooks, then stop it when
the test window ends:

```bash
cloudflared tunnel run podverse-local
```

## Public base URL

`BILLING_WEBHOOK_PUBLIC_BASE_URL` is `https://billing-local.example.com` with no trailing
slash. It is stored in the home override `~/.config/podverse/local-env-overrides/billing.env`
(see [LOCAL-ENV-OVERRIDES.md](/docs/development/env/LOCAL-ENV-OVERRIDES.md)). A named tunnel
keeps that URL across restarts. A quick tunnel
(`cloudflared tunnel --url http://localhost:3000`) prints a new URL each run and is not saved.

Webhook URLs:

- `https://billing-local.example.com/api/v2/billing/webhooks/paypal`
- `https://billing-local.example.com/api/v2/billing/webhooks/apple`
- `https://billing-local.example.com/api/v2/billing/webhooks/google`
- `https://billing-local.example.com/api/v2/billing/webhooks/strike`

## Sandbox app webhook

Developer Dashboard → **Apps & Credentials** → **Sandbox** → open the REST app (the existing
**Podverse LLC** sandbox app). Webhooks are on that app page, under **Sandbox Webhooks**. The
sidebar item **Event Logs → Webhook Events** is the delivery log, not where you add a webhook.

**Add Webhook** creates another listener. Leave an older webhook that points at the v4 API in
place. An app allows 10 webhook URLs. Copy the **Webhook ID** from the new row into the home
override `PAYPAL_WEBHOOK_ID` in `~/.config/podverse/local-env-overrides/paypal.env`. The id on
an older row belongs to that older URL.

Tick individual event rows. The group checkbox selects every event in that group.

| Dashboard label           | Event the adapter reads     |
| ------------------------- | --------------------------- |
| Payment capture completed | `PAYMENT.CAPTURE.COMPLETED` |
| Payment capture refunded  | `PAYMENT.CAPTURE.REFUNDED`  |
| Payment capture reversed  | `PAYMENT.CAPTURE.REVERSED`  |

Leave Payment capture declined, denied, and pending unchecked. Those are not membership events.
Renewing PayPal billing plans already in the sandbox are unused and need no setup.

## Orders

Premium uses PayPal Orders v2 (`POST /api/v2/billing/paypal/orders`, then capture). Podverse names
the month and year product ids in code (`podverse_premium_one_time_monthly` and
`podverse_premium_one_time_annual`). There is no PayPal plan id to copy into env.
Prices match the local membership defaults (`MEMBERSHIP_PREMIUM_COST_MONTHLY` 3 and
`MEMBERSHIP_PREMIUM_COST_ANNUALLY` 30). A second purchase stacks on time the account already holds.

## Checkout test

Buying on local web and confirming the grant is
[BILLING-PAYPAL-SANDBOX-CHECKOUT.md](BILLING-PAYPAL-SANDBOX-CHECKOUT.md). That page also
covers `make e2e_test_web_paypal_sandbox`, which only completes a PayPal order.

## Local env

Home overrides (empty in the repo examples; real values only under `~/.config/podverse/`):

| File                              | Keys                                                                                                                                                                    |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `local-env-overrides/paypal.env`  | `BILLING_PAYPAL_ENABLED` (empty until you are ready to sell), `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_ENVIRONMENT` (`sandbox` locally), `PAYPAL_WEBHOOK_ID` |
| `local-env-overrides/billing.env` | `BILLING_WEBHOOK_PUBLIC_BASE_URL`, `BILLING_SANDBOX_ALLOWED_ACCOUNT_IDS`                                                                                                |

To run PayPal locally, set `BILLING_PAYPAL_ENABLED="true"` in
`~/.config/podverse/local-env-overrides/paypal.env`, then rerun setup from **Root**.
`make local_env_setup` copies `PAYPAL_CLIENT_ID` to the web sidecar as
`NEXT_PUBLIC_PAYPAL_CLIENT_ID` only while that flag is `true`. Otherwise that sidecar key is
cleared. The client secret never goes in the sidecar.

```bash
make local_env_prepare
make local_env_link
make local_env_setup
```

Where to copy each PayPal value: Developer Dashboard → **Apps & Credentials** → **Sandbox** →
the app page. **Client ID** is on the app. **Secret** is **Secret key 1** → **Show**. **Webhook
ID** is the id of the webhook row whose URL is the PayPal URL above.

## Related

- [BILLING-PAYPAL-SANDBOX-CHECKOUT.md](BILLING-PAYPAL-SANDBOX-CHECKOUT.md)
- [BILLING.md](BILLING.md)
- [BILLING-OPERATIONS.md](BILLING-OPERATIONS.md)
