# 25 — Harden the pasted connection field

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Issue

#794. Do not open, edit, or comment on a GitHub issue. Do not commit or push.

## Rows

R19, R20

## Runs after

24

## Problem

`apps/mobile/src/screens/v4v/NwcConnectScreen.tsx` lets the person paste a
`nostr+walletconnect://` link. The field is cleared after `connectWithUri`, but while it holds
the link the secret is visible on screen, in the app switcher snapshot, to keyboard learning, and
to autofill. The clipboard keeps it after a successful connect.

## Change

1. Field: `secureTextEntry`, `autoCorrect={false}`, `autoCapitalize="none"`,
   `autoComplete="off"`, `textContentType="none"`, `importantForAutofill="no"`,
   and `spellCheck={false}`. Leave `contextMenuHidden` unset so paste still works. Use the shared field
   component if it passes these through; extend it if it does not.
2. Clear the field when the screen loses focus, unmounts, or the app leaves the foreground.
3. After a pasted connection succeeds, read the clipboard with `expo-clipboard` (already a
   dependency). When it still equals the pasted text, set it to an empty string. Never log or
   keep the clipboard value; compare and drop it.
4. Never send the field value anywhere except `connectWithUri`. Errors from it use fixed text.

## Files

- `apps/mobile/src/screens/v4v/NwcConnectScreen.tsx`
- The shared text field component, only if step 1 needs a pass-through
- A screen test next to it

## Tests

- The field has the props above.
- The field is empty after focus loss and after a background event.
- After success, the clipboard is cleared when it matches and left alone when it does not.

## Release scratchpad

Append: "The pasted wallet connection is hidden while typing and removed from the clipboard
once it works."
