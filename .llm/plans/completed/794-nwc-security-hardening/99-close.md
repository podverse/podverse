# 99 — Gate and archive

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Gate waiver

The operator waived this gate on the feature branch. `AGENTS.md` stays over the 4096-byte always-on budget, matching `develop`. Tests run on `develop` after the operator reviews this branch and merges it.

## Issue

#794. Do not open, edit, or comment on a GitHub issue. Do not commit or push.

## Rows

R27

## Runs after

50

## Change

1. Re-check the security bar in `00-SUMMARY.md` against the working tree, not against earlier
   final messages:
   - `rg -n "nostr\+wallet|podverse\.nwc\.|NWCClient|createNwcController|NWC_RELAY" apps/web`
     finds only `clearStoredNwcBrowserSecrets.ts`.
   - `rg -n "nwc|walletconnect" apps/api/src apps/workers packages/v4v-metaboost/src -i` finds no
     secret handling.
   - In `AuthProvider.tsx`, the wallet clear comes before the token clear, runs on startup with no
     token, and runs on sign-in.
   - `apps/mobile/app.config.ts` lists `expo-secure-store` with `configureAndroidBackup: true`.
   - The website build output has no `walletconnect` or `NWCClient`.
   - `nwcConnectBudget` and `largeBoostConfirmation` are not imported from `packages/v4v-helpers`.
   - If plan 32 left the enforcing CSP unshipped, the final message says which stop failed.
   Report any miss and fix it under the plan that owns it.
2. Append every missing entry to `release-notes/scratchpad/feature-boost-payment-methods.md`.
   Do not edit `release-notes/scratchpad/README.md` or `release-notes/scratchpad.md`.
   Read the final messages in `.artifacts/plan-runner/794-nwc-security-hardening/`. Append each
   Release notes entry that is real text, in prompt order. When a final message has no entry,
   append that plan's release scratchpad. These plans have none: 10, 13, 22, 30, 31, 50.
   Skip plan 32's entry when that plan left the enforcing policy unshipped.
3. Run the gate from the repo root and fix until it passes:

   ```bash
   npm run lint:build:fix
   npm run lint
   npm run type-check
   npm run build
   npm run test:unit
   npm --prefix apps/mobile run test
   ```

4. Move the set: `mv .llm/plans/active/794-nwc-security-hardening .llm/plans/completed/`
5. Do not commit or push. Do not run `gh`. Do not run API integration, web E2E, or Maestro.

## Final message

Say which operator decisions were taken or skipped. Then the operator verification, in two
fenced bash blocks that parse in fish (no heredoc, no `VAR=value` prefix, no `[[ ]]`, no
leave-running server):

Podverse Root tab:

```bash
make e2e_test_web_report_spec SPEC=e2e/settings-value-for-value.spec.ts,e2e/boost-payment-methods.spec.ts,e2e/boost-signed-out-form.spec.ts,e2e/boost-eligibility.spec.ts
open .artifacts/e2e-reports/latest/index.html
```

Podverse Mobile Maestro tab. These flows are API-backed: Podverse Mobile E2E Metro, Podverse
Mobile E2E API, and Podverse Mobile E2E iOS or Android must be up, and Podverse Mobile Metro
stopped. See `apps/mobile/e2e/HOW-TO-RUN.md`. Plan 23 needs a native rebuild first.

```bash
npm run mobile:e2e:test -- v4v-nwc-connect,v4v-providers,boost-send
open .artifacts/mobile-e2e-reports/latest/failures.json
```

Add any new web spec or Maestro flow the plans created to those lists.

## Release scratchpad

None.
