**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

# 13 — Root layout starts its API calls together

## Issue

[#534](https://github.com/podverse/podverse/issues/534). Search open issues again before the first
product edit (**plan-github-issue**); #534 covers this plan.

## Rows

R21, R27, R4, R13, R16, R18, R23

## Runs after

none

## Files

apps/web/src/app/layout.tsx
release-notes/scratchpad.md

## Why

`RootLayout` runs on every full page load (first visit, reload, link opened in a new tab). On
client navigation the root layout is not rendered again, so this plan speeds full loads and plans
10–12 speed navigation. Today the layout awaits, one after another: the runtime config, the public
client config (`getConfigResolved`), `/auth/me` (`getSSRAuthState`), the queue summary
(`reqQueueResourcesGetAllByAccountAbridged`, signed in only), then all categories
(`reqCategoryGetAll`). Measured on alpha, `/about` took 234 ms with the cookie and 90 ms without.

The calls do not depend on each other's answers, with one exception: the queue summary is used only
when the terms gate is not up, and the gate needs the account and the configured terms version.
The queue call itself needs only the token, so it can start with the others and its answer be
dropped when the gate is up.

## The change

Restructure the top of `RootLayout` (search `export default async function RootLayout`). Keep
`getSSRAuthState` and `getSSRJwtFromCookies` from `../utils/auth/ssrAuth`; read only `account` and
`sessionEndedNotice` from the state, which exist both before and after plan 10 (plan 10 makes
`getSSRAuthState` a per-request `cache()`, so this call and the page's session check share one
`/auth/me`).

```typescript
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const ssrLocalSettings = getParsedLocalSettings(cookieStore);
  const ssrUITheme = toUITheme(ssrLocalSettings.uit);

  const jwt = await getSSRJwtFromCookies();
  const ssrApiRequestService = getSSRApiRequestService(jwt);

  const [runtimeConfig, config, authState, categoriesResponse, queueSummary] = await Promise.all([
    resolveWebRuntimeConfigForRequest(),
    getConfigResolved(),
    getSSRAuthState(),
    ssrApiRequestService.reqCategoryGetAll(),
    jwt ? loadQueueSummary(ssrApiRequestService) : null,
  ]);
  const { account: ssrLoggedInAccount, sessionEndedNotice } = authState;
  const customThemeCssText = getCustomThemeCssText(runtimeConfig);
  // …ssrShouldLogout and ssrAccountIdText exactly as today…
  setSSRAccountForLocale(ssrLoggedInAccount);
  const locale = await useLocaleDetect(ssrLoggedInAccount);

  const termsAcceptanceRequired = isTermsAcceptanceRequired(
    ssrLoggedInAccount,
    config.public.legal.terms.version
  );
  const ssrQueueResourcesAbridgedIndex = termsAcceptanceRequired ? null : queueSummary;
  const categories = categoriesResponse.data;
  const messages = await loadCompiledMessages(locale);
  // …JSX unchanged…
}
```

Add a module-level helper in `layout.tsx` beside `loadCompiledMessages`:

```typescript
async function loadQueueSummary(
  ssrApiRequestService: ReturnType<typeof getSSRApiRequestService>
): Promise<QueueResourcesAbridgedIndex | null> {
  try {
    const response = await ssrApiRequestService.reqQueueResourcesGetAllByAccountAbridged();
    return generateQueueResourceAbridgedIndex(response);
  } catch {
    return null;
  }
}
```

Notes for the implementer:

- `ssrQueueResourcesAbridgedIndex` keeps today's condition: used when the request carries a token
  and the terms gate is not up. The only difference is timing. When the gate is up, the call now
  runs and its answer is dropped. That costs one extra read for an account with terms pending,
  which is rare and changes nothing on screen.
- When the session has ended (`jwt` present, `account` null), the queue call fails and returns
  `null`, as it does today. The API's session-ended notice is read-only, so this call does not use
  up the reason `/auth/me` reports. `ssrShouldLogout` still renders `AuthSessionChecker` with
  `sessionEndedNotice` exactly as today.
- `getSSRAuthState`, `getConfigResolved`, and `loadQueueSummary` catch their own failures and do not
  reject. A rejection from `reqCategoryGetAll` or `resolveWebRuntimeConfigForRequest` still fails
  the layout, as it does today.
- Keep `setSSRAccountForLocale` before `useLocaleDetect`, as today.
- Keep `generateMetadata`, the JSX, and every prop passed to `Providers` and `AuthSessionChecker`
  unchanged.
- Remove the `// do nothing` catch from the old inline block (the helper owns it now). Write no
  comments that describe the old order (**comments-future-forward**).

### Categories

Categories stay a per-request call; no revalidate window or in-memory cache. Once they run beside
`/auth/me`, they are off the signed-in critical path (the account call is the longer one), and a
cache would delay category edits by its window on every web pod. The operator can revisit this
at the decision review.

## What must not change (R16, R23)

- Queue markers on first paint (the queue summary stays server-rendered, R21).
- Notification bell, membership gates, locale, theme, and categories in the chrome.
- The terms gate and the session-ended notice and logout.
- No `loading.tsx`, no skeletons (R20).

## Tests

- No new tests: no visible change, and the layout's outputs are covered end to end.
- Existing E2E that covers the layout outputs (no edits): `smoke.spec.ts`, `navbar-chrome.spec.ts`,
  `web-session-ended-notice.spec.ts`, `web-session-renewal.spec.ts`,
  `terms-version-acceptance.spec.ts`, `media-player-podcast-resume.spec.ts` (queue restored on
  load), `queues-history-layout.spec.ts`, `media-list-chips.spec.ts` (categories).

## Release scratchpad

```markdown
## Web full page loads start their account, queue, and category calls together

- Surfaces: web
- Change: the root layout requests the site config, the signed-in account, the queue summary, and
  the category list at the same time instead of one after another. The queue summary is still
  rendered on the server and still dropped while the terms screen is up.
- Who notices: signed-in listeners on a first load or reload; nothing on screen changes.
- Operator steps: none
```
