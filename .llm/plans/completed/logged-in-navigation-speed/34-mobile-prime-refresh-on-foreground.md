**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# 34 — Mobile: start a due token refresh when the app returns to the foreground

## Issue

#534 — https://github.com/podverse/podverse/issues/534

## Rows

R31, R5, R13, R16, R23

## Runs after

30 (both edit doc comments in `apps/mobile/src/auth/authRequestWithRefresh.ts`)

## Why

Plans 30–32 and 35 take viewer-independent reads off the refresh gate. Reads that vary by viewer
(Browse podcasts, albums, artists, episodes, tracks, people; channel episode and season lists)
must keep it, because an expired bearer reads as anonymous on the API. Those still wait for the
refresh when the token is due.

The most common way to get a due token is resuming the app after more than about 15 minutes (the
access token lives 900 seconds). Today `primeAccessTokenRefresh` starts the refresh without
waiting, but only once, at hydrate (`AuthProvider` `hydrateFromSecureStorage`, about line 255).
On resume nothing starts it until the first gated request, so the user's first tap pays the whole
round trip. Starting it on the return to the foreground lets that round trip overlap with the time
the user takes to tap; the tap's request then joins the refresh already in flight
(`refreshAccessTokenSingleFlight`) or finds a fresh token.

This adds no refreshes: a due token on resume is refreshed by the first gated call anyway, and the
foreground sync (`SyncProvider`, `requestSync('app-foreground')`) makes gated calls on every
resume. It only moves the refresh earlier.

## Changes

### `apps/mobile/src/auth/AuthProvider.tsx`

- Import `AppState` from `'react-native'` and `shouldRequestForegroundSync` from
  `'../sync/foregroundAppSync'` (a pure module with no imports, so no import cycle). Reuse it
  rather than writing a second background-to-active check: iOS reports `inactive` for Control
  Center and alerts, and those must not count as a resume.
- Add a ref holding the current deps, assigned every render, beside the other refs:

```ts
/** The foreground listener reads the current pair without re-subscribing on every refresh. */
const primeDepsRef = useRef({ accessToken, clearSession, refreshToken, setTokens, status });
primeDepsRef.current = { accessToken, clearSession, refreshToken, setTokens, status };
```

- Add one effect after the hydrate effect:

```ts
useEffect(() => {
  let previousState: string = AppState.currentState;
  const subscription = AppState.addEventListener('change', (nextState) => {
    const previous = previousState;
    previousState = nextState;
    if (!shouldRequestForegroundSync(previous, nextState)) {
      return;
    }
    const { accessToken, clearSession, refreshToken, setTokens, status } = primeDepsRef.current;
    if (status !== 'authenticated' || refreshToken === null) {
      return;
    }
    primeAccessTokenRefresh({ accessToken, clearSession, refreshToken, setTokens });
  });
  return () => {
    subscription.remove();
  };
}, []);
```

- `primeAccessTokenRefresh` already returns early under Offline Mode and with an empty refresh
  token, swallows `AccessTokenRefreshUnavailableError` and HTTP errors, and does nothing when the
  token is still fresh (`ensureFreshAccessToken` only refreshes inside the skew window). Do not
  duplicate those checks.
- Update the doc comment on `primeAccessTokenRefresh` in
  `apps/mobile/src/auth/authRequestWithRefresh.ts`: replace "Start a refresh when the hydrated
  access token is already due, without awaiting it." with "Start a refresh when the access token
  is already due (at hydrate, and when the app returns from the background), without awaiting it."

## Must stay true

- A refresh that the server refuses still ends the session through the existing paths in
  `ensureFreshAccessToken` / `refreshAccessTokenSingleFlight` (session-ended handling, R23).
- Sign-out during a foreground refresh: the session generation guard in
  `refreshAccessTokenSingleFlight` already drops the late tokens.
- A network failure on resume leaves the session intact (existing behavior of the prime).
- Signed-out, Offline Mode, and a still-fresh token: no request.

## Files

apps/mobile/src/auth/AuthProvider.tsx
apps/mobile/src/auth/authRequestWithRefresh.ts
apps/mobile/src/auth/authRequestWithRefresh.test.ts

## Tests

`primeAccessTokenRefresh` has no unit test today, and the foreground path now depends on its
guards. Add a `describe('primeAccessTokenRefresh', …)` block to
`apps/mobile/src/auth/authRequestWithRefresh.test.ts`, reusing that file's mocks
(`isOfflineModeEnabled`, `createMobileApiRequestService`, `serveRefreshWith`,
`accessTokenExpiringIn`, and the `advanceAuthSessionGeneration()` reset in `beforeEach`):

- starts one refresh and saves the new pair when the access token expires inside the skew window;
- sends nothing when the access token is still fresh;
- sends nothing under Offline Mode;
- sends nothing without a refresh token;
- a refresh that fails with a network error neither clears the session nor throws.

Await the in-flight refresh in each case through a later `requestWithMobileAuthRefresh` call or by
flushing promises, following how the existing single-flight cases wait.

The AppState wiring itself is not unit-tested (no component renderer in the mobile unit tier);
`shouldRequestForegroundSync` already has `apps/mobile/src/sync/foregroundAppSync.test.ts`.

## Release scratchpad

```markdown
## Mobile refreshes a due sign-in token as soon as the app resumes

- Surfaces: mobile
- Change: When a signed-in app comes back from the background with an access token that has
  expired or is about to, the refresh starts right away instead of on the first tap, so the first
  screen the listener opens usually has a fresh token ready. No extra refreshes: a token that is
  still valid sends nothing, and Offline Mode and signed-out sessions send nothing.
- Who notices: signed-in listeners returning to the app after more than about 15 minutes
- Operator steps: none
```
