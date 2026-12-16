# 30 — Remove NWC config from the website

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

## Issue

#794. Do not open, edit, or comment on a GitHub issue. Do not commit or push.

## Rows

R21

## Runs after

25

## Problem

The website no longer offers NWC, but its config still reads `NEXT_PUBLIC_NWC_RELAY_URL` and its
docs describe an NWC approval link and pasted strings. Leftover config invites the next change to
put NWC back on the website.

## Change

Remove the variable and the `nwcRelayUrl` runtime field from every website file below. Keep the
mobile copies (`apps/mobile/.env.example`, `apps/mobile/src/config/env.ts`,
`apps/mobile/fdroid/build.env.example`); the phone uses them.

- `apps/web/src/config/index.ts` (`parseNwcRelayOverride`, `nwcRelayUrl`); remove the parser
  import if nothing else uses it
- `apps/web/src/config/runtime-config.ts`
- `apps/web/sidecar/src/server.ts`
- `apps/web/sidecar/.env.example`
- `infra/k8s/base/web/source/web-sidecar.env` (read `infra-k8s` first)
- `apps/web/ENV.md` (about line 210): drop the NWC text; say the website pays only through WebLN
- `tools/web-perf/lighthouse/.env.web.example`
- `tools/web-perf/bundle-analyzer/src/env-config.ts`

Then `rg -n "NWC_RELAY|nwcRelay" apps/web infra tools` must find nothing.

Also remove the NWC keys from `apps/web/src/constants/localStorage.ts` once plan 31's lint rule
covers them. Keep `clearStoredNwcBrowserSecrets` and its callers: it only removes keys and costs
nothing, and it protects any browser that ran a pre-release build. Move the three key strings into
that file as private constants.

## Files

Listed above, plus the website config tests (`rg -l nwcRelay apps/web --glob '*.test.*'`).

## Tests

Update the config and runtime-config tests that named the field. Do not run the suite. Plan 99
runs the gate.

## Release scratchpad

None.
