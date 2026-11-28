**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Quickstart stays the local-setup page

`docs/QUICKSTART.md` is already the short path for teardown, env generation, seed, the watch stack, workers, mobile, day-to-day restart, and troubleshooting. Keep that walkthrough. Remove the parts that repeat another task page.

Do not run tests. Do not edit any path that is not listed under Files. Do not edit `docs/billing/`, `README.md`, or `docs/development/env/LOCAL-ENV-OVERRIDES.md`.

## Rows

R1, R2, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, R20, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

222

Plan 222 adds the app `ENV.md` links on the env page. This plan points `### Customizing Configuration` at that page. The other edits in this plan do not depend on plan 222, but they share this file, so they run here.

## Files

- docs/QUICKSTART.md

## Tests

none

Documentation only. No product behavior change, so there is no unit, API, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none. The page stays at `docs/QUICKSTART.md`. Do not delete it. Keep the heading `## Sandbox checkout` (`#sandbox-checkout`). `docs/billing/BILLING-PAYPAL-SANDBOX-CHECKOUT.md` links that anchor.

## Leave

Leave these parts as they are. They are the setup task:

- The opening paragraphs, `## Terminals`, `## Prerequisites`, and `### Fresh clone (first machine only)`
- `## 1. Teardown` through `## 8. Install and launch the mobile app`
- `## Sandbox checkout` except the two subsections named below
- `### Apply overrides and map products`
- `## Optional podcast data`
- `## Day-to-day (already set up)`, including the **Billing Tunnel** row `cloudflared tunnel run podverse-local`
- `## Verification Checklist`, `## Stopping and restarting`, and `## Troubleshooting`
- `## Extensions (Prometheus / OTLP)`
- `## Docker Images` except `### Docker Image Optimization`
- `## Environment Configuration` except `### Customizing Configuration`
- `## Next Steps`, except the one bullet added below

Do not retarget the links to `MOBILE-CHIP-TAP.md`, `MOBILE-IOS-CHIP-SWITCH.md`, or `MOBILE-PERF-BASELINES.md`. This page does not link those files.

## Tunnel

`docs/billing/BILLING-PAYPAL-SANDBOX.md` `## Named tunnel` (`#named-tunnel`) already has the one-time `cloudflared tunnel create` commands, the ingress file, and `cloudflared tunnel run podverse-local`. Apple and Google use that same hostname.

Replace the whole `### Tunnel (once per machine)` subsection. Keep the heading.

```markdown
### Tunnel (once per machine)

The one-time `cloudflared` commands, the ingress file, and `cloudflared tunnel run podverse-local` are [Named tunnel](/docs/billing/BILLING-PAYPAL-SANDBOX.md#named-tunnel). Apple and Google use that same hostname. Skip those commands when that tunnel already exists.
```

Do not copy the YAML ingress block onto this page.

## While a checkout test is running

In `### While a checkout test is running`, remove the bash block that runs `cloudflared tunnel run podverse-local`. Keep the StoreKit paragraph, the Apple and Google links, the web checkout sentence, the PayPal checkout link, and the seed-table link.

Replace the **Billing Tunnel** lead-in that introduced that bash block with:

```markdown
**Billing Tunnel** (leave running): [Named tunnel](/docs/billing/BILLING-PAYPAL-SANDBOX.md#named-tunnel). **Dev** must already be serving `:3000`.
```

Do not change the day-to-day table. That row is the restart command, not the one-time tunnel setup.

## Docker image optimization

Delete the whole `### Docker Image Optimization` subsection (the multi-stage paragraph and the size sentence). Keep `### Building Docker Images`, `### Testing Docker Images`, and `### Verifying Docker Builds`. `README.md` links `#docker-images`. Do not rename `## Docker Images`.

## Architecture diagram

Delete the whole `## Architecture Overview` section, including the box drawing. `## Next Steps` already links `architecture/ARCHITECTURE.md`. Do not add a second architecture write-up.

## Customizing configuration

Replace the body of `### Customizing Configuration` (the sentence and the three `ENV.md` bullets). Keep the heading.

```markdown
### Customizing Configuration

Home overrides, and links to each app's variable list: [LOCAL-ENV-OVERRIDES.md](development/env/LOCAL-ENV-OVERRIDES.md).
```

Do not copy variable names. Do not edit any `ENV.md`.

## Embed

`docs/features/EMBED-PLAYER.md` is the page for embed routes and for seeding `/embed`. The operator entry pages do not link it. Add this bullet at the end of `## Next Steps`. Do not copy the `make local_seed_embed_*` commands onto this page.

```markdown
- [EMBED-PLAYER.md](features/EMBED-PLAYER.md) — embed routes and seeding `/embed`
```
