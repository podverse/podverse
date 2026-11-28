**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Global error translation hook

`apps/web/src/app/global-error.tsx` and `apps/management-web/src/app/global-error.tsx` load translations and read keys with the same state, the same effect, and the same two lookup functions. Move that wiring into `@podverse/ui`. Each page keeps its own locale JSON imports and the same `GlobalErrorBoundaryShell` props.

## Rows

R13, R14, R15

## Runs after

50

## Files

- packages/ui/src/hooks/useGlobalErrorTranslations.ts
- packages/ui/src/hooks/useGlobalErrorTranslations.test.tsx
- packages/ui/src/index.ts
- apps/web/src/app/global-error.tsx
- apps/management-web/src/app/global-error.tsx

## Tests

Add `packages/ui/src/hooks/useGlobalErrorTranslations.test.tsx` before editing the pages. Use `renderHook` and `act` from `@testing-library/react`, the same way `packages/ui/src/hooks/useAsyncPageLoading.test.tsx` does.

`packages/ui/src/lib/errorBoundary/loadGlobalErrorTranslations.test.ts` already covers the loader. Do not change it.

No API integration test. No Playwright spec. Both pages keep the same shell props, the same `showDetails` check, and the same JSON import paths.

## Release scratchpad

none

## Issue

none

## Hook

Create `packages/ui/src/hooks/useGlobalErrorTranslations.ts` with `'use client'` at the top, matching `useAsyncPageLoading`. Named export. No `as` assertions.

Arguments:

- `loadMessages: (locale: string) => Promise<unknown>`
- `loadFallback: () => Promise<unknown>`

Return `{ tErrors, tMisc }`, each `(key: string) => string`.

Initial state is exactly:

- `errors: DEFAULT_GLOBAL_ERROR_FALLBACK_ERRORS`
- `misc: DEFAULT_GLOBAL_ERROR_FALLBACK_MISC`

Both constants are imported from `../lib/errorBoundary/loadGlobalErrorTranslations`.

One `useEffect` with an empty dependency list calls `loadGlobalErrorTranslations` and then `setTranslations`. Pass the two loader arguments from the render that first ran the effect, plus those two default fallback constants. Do not put the loaders in the dependency list. Inline loaders in the pages are new function identities on every render, and the effect in both pages still runs once.

`tErrors` returns `translations.errors[key] ?? key`.

`tMisc` reads `translations.misc[key]` and returns it only when `typeof value === 'string'`. Otherwise it returns `key`.

Do not change `loadGlobalErrorTranslations`.

## Hook tests

- Before the loader resolves, `tErrors('global_title')` is `Application Error`, `tMisc('try_again')` is `Try Again`, and `tErrors('not_a_key')` is `not_a_key`.
- After `loadMessages` resolves a module whose `default.errors.global_title` is a non-English string and whose `default.misc.try_again` is a string, those two functions return the loaded strings.
- When the loaded `misc.try_again` value is an object, `tMisc('try_again')` returns `try_again`.
- Rerender the hook with new loader function identities. `loadMessages` was called once.

## Barrel

In `packages/ui/src/index.ts`, immediately after the `useAsyncPageLoading` value export, add `export { useGlobalErrorTranslations } from './hooks/useGlobalErrorTranslations'`. Do not edit the theme exports added beside `ALL_POSSIBLE_THEMES`.

## Pages

In both `global-error.tsx` files, delete the local `useState`, `useEffect`, `tErrors`, and `tMisc`. Call `useGlobalErrorTranslations` with the loaders that are already in that file:

- web and management-web both pass `(locale) => import(\`../../i18n/compiled/${locale}.json\`)` and `() => import('../../i18n/compiled/en-US.json')`.

Keep `'use client'`. Keep `GlobalErrorBoundaryShell` and every prop it already receives, including `showDetails={process.env.NODE_ENV === 'development'}`. Drop the `MiscTranslations` import when the page no longer names that type.

Do not edit `apps/web/src/app/error.tsx`, `apps/management-web/src/app/error.tsx`, or `apps/web/src/components/ErrorBoundary/ErrorBoundary.tsx`. Those use `next-intl` inside the tree. This hook is only for the global error page, which loads JSON itself.
