# 21 — Wallet setup requires sign-in

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Issue

#794. Do not open, edit, or comment on a GitHub issue. Do not commit or push.

## Rows

R1, R6

## Runs after

20

## Settled

The operator requires sign-in before wallet setup. This reverses plan 80 of
`786-boost-payment-methods`, which left setup signed out. Do not leave a signed-out connect path.

## Change

1. `apps/mobile/src/v4v/valueForValueSetupView.ts`: signed out returns a sign-in view instead of
   `'wallets'`.
2. `apps/mobile/src/screens/v4v/NwcConnectScreen.tsx` and the Value for Value providers screen
   (`rg -l valueForValueSetupView apps/mobile/src/screens`): signed out, show the shared sign-in
   prompt used elsewhere in the app instead of connect, paste, Alby Hub, or disconnect. Follow
   `mobile-reusable-components` and `screen-reader-accessibility`.
3. Controller guard: `connect`, `connectWithUri`, `connectAlbyHub`, and `resume` in
   `apps/mobile/src/v4v/nwc/nwcController.ts` do nothing and return a fixed `sign_in_required`
   result when signed out. Read the signed-in state from the same source `AuthProvider` uses; do
   not add a second one.
4. The NWC callback deep link (`nwcCallbackPath.ts`, `navigation/index.tsx`) does not resume when
   signed out.
5. Maestro: `apps/mobile/e2e/v4v-nwc-connect.yaml` and `apps/mobile/e2e/v4v-providers.yaml` open
   these screens. Sign in first, and add a signed-out step that asserts the prompt. Read
   `mobile-feature-requires-e2e` and `mobile-maestro-timeouts`.

## Files

- `apps/mobile/src/v4v/valueForValueSetupView.ts` and its test
- `apps/mobile/src/screens/v4v/NwcConnectScreen.tsx`
- The providers screen found above
- `apps/mobile/src/v4v/nwc/nwcController.ts`
- `apps/mobile/src/navigation/index.tsx`
- `apps/mobile/e2e/v4v-nwc-connect.yaml`, `apps/mobile/e2e/v4v-providers.yaml`
- i18n strings, if the shared prompt needs a new one

## Tests

- Setup view: signed out gives the sign-in view.
- Controller: each connect path returns `sign_in_required` when signed out and stores nothing.
- Callback while signed out does not resume.

## Release scratchpad

Append: "Connecting a Lightning wallet on the phone now requires signing in."
