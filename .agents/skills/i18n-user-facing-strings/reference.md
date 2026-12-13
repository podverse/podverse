# User-facing strings must use i18n

Every string a user (or assistive technology) can see or hear in a **user-facing app
surface** must resolve through the i18n catalog — not a hardcoded single-locale literal in
component/source files.

## Surfaces

| Surface               | Runtime                     | Typical API                 |
| --------------------- | --------------------------- | --------------------------- |
| `apps/web`            | next-intl                   | `useTranslations()` / `t()` |
| `apps/management-web` | next-intl                   | `useTranslations()` / `t()` |
| `apps/mobile`         | i18next + expo-localization | `useTranslation()` / `t()`  |

## Do

- Localize labels, titles, placeholders, empty states, loading text, toast/error/success copy,
  navigation titles/tab labels, `aria-label` / `accessibilityLabel`, and button text via `t()`.
- Write English chrome in **title case** and sentences in **sentence case** — see
  **ui-copy-casing** for which strings qualify, the words that stay lowercase, and the proper
  nouns that keep their capitals.
- Prefer **existing** keys in `packages/i18n-catalog/{shared,consumer}/originals/en-US.json` so
  web and mobile stay consistent. Add **new shared** strings to `shared` or `consumer`; add
  **mobile-only** chrome (tabs, permissions, store copy) to `mobile/originals/en-US.json`.
  Add matching keys in `es`, `fr`, and `el-GR` originals in the same layer. Do **not** edit
  `overrides/` (operator only).
- Login-required body copy uses the generic `authentication.login_required` sentence on web and
  mobile — see **generic-login-required-copy**.
- Keep `@podverse/ui` string-free: apps pass already-localized strings as props (see
  **`shared-ui-i18n`**).
- When adding keys, follow **`i18n-management`** and **`i18n-catalog-layers`** (layers, compile,
  brand interpolation `{brand_name}` / `{brand_domain}`). Agents write all locale originals;
  operators own `overrides/`.

## Reason-mapped copy (no fallbacks)

When a dialog, notice, banner, or similar message component chooses copy from a typed reason or
status union (`AccessDenialReason`, expiry status, …):

- Map with an **exhaustive `switch`** — one case per union member. TypeScript must fail if a
  reason is added and the switch is not updated.
- Do **not** use a nested ternary whose last branch is a default `t(...)`. That last branch is a
  silent fallback (e.g. `null` after dismiss becoming “Membership Expired”).
- Do **not** treat “hidden” or `null` as a reason that maps to copy. Hide with `visible`; keep the
  last explicit reason so a fade-out cannot swap the message.
- Missing-data placeholders (`title ?? t('media.podcast.podcast')`) and operator/dev errors are
  not this rule.

Canonical mobile gate map: `apps/mobile/src/membership/membershipGateCopy.ts`.

## Do not

- Do not ship hardcoded English (or any one locale) for product UI in app screens or shared UI
  defaults.
- Do not put next-intl rich tags (`<link>`, etc.) in keys that mobile must render — plain
  strings only for RN-shared keys.
- Do not edit `apps/*/i18n/compiled/` or catalog `compiled/` by hand.

## Exempt

- `__DEV__` / debug-only panels and intentionally temporary `...Placeholder` scaffold text
  until the real screen ships (then convert).
- Internal developer errors (`throw new Error('...')` for misuse) and non-UI env/validation
  messages aimed at operators.
- API **structural** error messages that stay American English by product policy (see AGENTS /
  API docs) — not end-user UI copy.

## Review checklist

- New/edited user-visible string in `apps/{web,management-web,mobile}/src` → catalog key + `t()`.
- Cross-app copy → reuse or extend `shared` / `consumer`, not a duplicate mobile-only key.
- Mobile-only chrome → `mobile/` overlay; no key-path collision with `consumer` / `shared`.
