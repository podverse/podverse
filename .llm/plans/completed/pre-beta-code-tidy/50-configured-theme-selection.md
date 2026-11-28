**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Configured theme selection

Web and management-web each implement the same theme-id rules and the same custom-theme option label. Move that decision logic into `@podverse/ui`. Each app keeps its own config read, cookie, and settings control.

## Rows

R13, R14, R15

## Runs after

none

## Files

- packages/ui/src/lib/uiTheme/configuredTheme.ts
- packages/ui/src/lib/uiTheme/configuredTheme.test.ts
- packages/ui/src/index.ts
- apps/management-web/src/utils/uiTheme.ts
- apps/web/src/utils/localSettings/uiTheme.ts
- apps/management-web/src/components/ManagementThemeSwitcher/ManagementThemeSwitcher.tsx
- apps/web/src/components/Settings/Panels/SettingsGeneral/SettingsThemeSelector.tsx

## Tests

Add `packages/ui/src/lib/uiTheme/configuredTheme.test.ts` before switching the app files. Cover the cases below. Leave these existing tests in place and do not change their assertions; they keep proving each app still passes its own config into the shared functions:

- `apps/management-web/src/utils/uiTheme.test.ts`
- `apps/web/src/utils/localSettings/uiTheme.test.ts`

No API integration test. No Playwright spec. The selectors, cookie name, and document attribute stay as they are, so a browser spec would not lock this move.

## Release scratchpad

none

## Issue

none

## What stays in each app

Do not merge `ManagementThemeSwitcher` and `SettingsThemeSelector`. They are not the same control.

- Management-web writes cookie `mgmt_ui_theme` (`UI_THEME_COOKIE` in `apps/management-web/src/utils/uiTheme.ts`) and sets `data-ui-theme` in `ManagementThemeSwitcher`. Leave that write path in the component.
- Web stores the theme through `useLocalSettings` / `setUITheme` in `SettingsThemeSelector`. Leave `info`, the early return when the value is unchanged, and the `validThemes.find` check in that component.
- Keep `getCurrentUITheme` and `setUIThemeOnDocument` in `apps/web/src/utils/localSettings/uiTheme.ts`. They keep calling the local `toUITheme`.
- Keep `export type UITheme = string` in both app files. Do not replace it with the built-in union `UITheme` from `@podverse/ui`. Custom theme ids are arbitrary strings.
- Keep `getCustomThemes` and `getCustomThemeById` in both app files. They only read that app's `getConfig().public.theme.customThemes`.
- Do not add a dependency from `@podverse/ui` to `@podverse/design-tokens`. `ALL_POSSIBLE_THEMES` stays defined in `packages/ui/src/lib/uiTheme/uiTheme.ts`. Import it from that sibling file inside `configuredTheme.ts` (extensionless relative import).
- Do not edit any other `apps/web` file. The two web paths above are the call sites of this extraction.

## Shared module

Create `packages/ui/src/lib/uiTheme/configuredTheme.ts`. Named exports only. No `as` assertions. `console.warn` is allowed by the repo lint rule.

```ts
export type ConfiguredThemeSelection = {
  validThemesConfig: string | undefined;
  defaultThemeConfig: string | undefined;
  customThemes: readonly RemoteThemeDefinition[];
};
```

`RemoteThemeDefinition` comes from `../customThemes/customThemes`.

`resolveConfiguredThemeIds(input)` returns `string[]`. Use this algorithm and these warning strings. Do not map built-in ids through `toLowerCase`. Those ids are already lowercase, and both app test suites expect the literal list.

1. `customThemeIds` is `input.customThemes.map((theme) => theme.id)`.
2. `const validThemesConfig = input.validThemesConfig?.trim()`.
3. Helper `withCustom(builtIn: readonly string[]): string[]` returns `[...new Set<string>([...builtIn, ...customThemeIds])]`. Built-in ids stay first. A later custom id that equals a built-in id is dropped.
4. When `validThemesConfig` is missing, empty, or its lowercased value is `all-available`, return `withCustom([...ALL_POSSIBLE_THEMES])`.
5. Otherwise split on commas, trim, lowercase, and drop empty tokens.
6. For each token, `ALL_POSSIBLE_THEMES.find((theme) => theme === token)`. On a match, push that built-in id. On a miss, and only when `typeof window !== 'undefined'`, `console.warn` this exact string, with the token and the joined built-in list interpolated:

`[Theme Config] Invalid theme "${token}" in NEXT_PUBLIC_SUPPORTED_THEMES. Valid themes are: ${ALL_POSSIBLE_THEMES.join(', ')}`

7. When nothing matched, and only when `typeof window !== 'undefined'`, `console.warn` this exact string:

`[Theme Config] No valid themes found in NEXT_PUBLIC_SUPPORTED_THEMES. Using all themes: ${ALL_POSSIBLE_THEMES.join(', ')}`

Then return `withCustom([...ALL_POSSIBLE_THEMES])`.
8. When at least one built-in matched, return `withCustom(matched)`.

`resolveConfiguredDefaultThemeId(input)` returns `string`:

1. `const validThemes = resolveConfiguredThemeIds(input)`.
2. `const defaultThemeConfig = input.defaultThemeConfig?.trim().toLowerCase()`.
3. When `defaultThemeConfig` is non-empty:
   - `builtInMatch` is `ALL_POSSIBLE_THEMES.find((theme) => theme === defaultThemeConfig)?.toLowerCase()`.
   - When `builtInMatch` is defined and `validThemes.includes(builtInMatch)`, return `builtInMatch`.
   - Else when `validThemes.includes(defaultThemeConfig)`, return `defaultThemeConfig`.
   - Else, when `typeof window !== 'undefined'`, `console.warn` this exact string:

`[Theme Config] Invalid default theme "${defaultThemeConfig}" in NEXT_PUBLIC_DEFAULT_THEME. Valid themes are: ${validThemes.join(', ')}. Using fallback.`

4. After that block, including after an invalid default, when `input.customThemes.at(0)` is defined, return that theme's `id`. An invalid default does not skip the first custom theme.
5. When `validThemes.includes('dark')`, return `'dark'`.
6. Return `validThemes[0] || 'dark'`.

`resolveConfiguredThemeId(value: string | null | undefined, input)` returns `string`:

1. `const validUIThemes = resolveConfiguredThemeIds(input)`.
2. `const defaultTheme = resolveConfiguredDefaultThemeId(input)`.
3. Do not cache the id list across those two calls. `resolveConfiguredDefaultThemeId` resolves ids again. An invalid supported-themes value therefore warns twice from this function, which is what `toUITheme` does today.
4. When `value` is missing or empty, return `defaultTheme`.
5. Lowercase `value` only. Find `validUIThemes.find((theme) => theme === themeLower)`. Return the match, or `defaultTheme` when there is none. Do not lowercase the ids already in `validUIThemes`.

`configuredThemeOptionLabel` arguments:

- `themeId: string`
- `locale: string`
- `builtInThemeIds: ReadonlySet<string>`
- `customTheme: RemoteThemeDefinition | undefined`
- `builtInLabel: (themeId: string) => string`

Return value, in this order. Use truthy checks, so an empty string label falls through:

1. When `builtInThemeIds.has(themeId)`, return `builtInLabel(themeId)`.
2. When `customTheme?.labels?.[locale]` is truthy, return it.
3. When `customTheme?.labels?.['en-US']` is truthy, return it.
4. Return `customTheme?.id ?? themeId`.

## Package tests

In `configuredTheme.test.ts`, assert return values only. Do not assert on `console.warn`. jsdom defines `window`, so the warn branches may print. Keep the `typeof window` checks anyway.

Id cases, using `cssVariables: { '--pv-color-brand-primary': '#123456' }` on every custom theme fixture:

- Blank `validThemesConfig` `''` and `undefined`, no custom themes: `['dark', 'light', 'dracula', 'violet', 'ember', 'dawn']`.
- `validThemesConfig` `'all-available'` and `'ALL-AVAILABLE'`: the same built-in list.
- `'dark,invalid,light'`: `['dark', 'light']`.
- `'dark'` plus custom id `brand-midnight`: `['dark', 'brand-midnight']`.
- Blank valid plus custom ids `brand-midnight` then `brand-daylight`: the six built-ins, then those two ids, in that order.
- Default `'invalid'` with valid `'dark,light'` and no custom themes: `'dark'`.
- Valid `'dark,light'`, default `'light'`: `resolveConfiguredThemeId('DARK', input)` is `'dark'`, `'not-a-theme'` is `'light'`, and a missing value is `'light'`.
- Default `'light'` with both custom themes loaded and blank valid: default id `'light'`; `'light'` stays `'light'`; `'unknown-theme'` is `'light'`.
- Default `'brand-daylight'` with both custom themes: `'brand-daylight'`.
- Blank default with both custom themes: `'brand-midnight'` for the default and for a missing `resolveConfiguredThemeId` value.
- Default `'violet'` with custom id `custom_verdigris_forge`: `'violet'`.
- Valid `'dark,light'`, default `'invalid'`, one custom theme `brand-midnight`: default id is `'brand-midnight'`.

Label cases:

- Built-in id `dark` calls `builtInLabel` and does not return a custom label, even when `customTheme` has labels.
- Custom id, locale `es`, labels for `es` and `en-US`: return the `es` label.
- Locale `fr` with only `en-US` set: return the `en-US` label.
- Locale label `''` and `en-US` set: return the `en-US` label.
- No labels: return the custom theme `id`.
- `customTheme` undefined: return `themeId`.

## Barrel

In `packages/ui/src/index.ts`, immediately after `export { ALL_POSSIBLE_THEMES } from './lib/uiTheme/uiTheme'`, export `configuredThemeOptionLabel`, `resolveConfiguredDefaultThemeId`, `resolveConfiguredThemeId`, and `resolveConfiguredThemeIds` from `./lib/uiTheme/configuredTheme`, and export the type `ConfiguredThemeSelection` on its own `export type` line. Do not move the surrounding exports.

## App wrappers

In both `apps/management-web/src/utils/uiTheme.ts` and `apps/web/src/utils/localSettings/uiTheme.ts`, add a private function that reads config once per call:

- `validThemesConfig`: `getConfig().public.theme.valid`
- `defaultThemeConfig`: `getConfig().public.theme.default`
- `customThemes`: `getCustomThemes()`

`getValidThemes` returns `resolveConfiguredThemeIds` of that object.

`getDefaultTheme` returns `resolveConfiguredDefaultThemeId` of that object.

`toUITheme` returns `resolveConfiguredThemeId` of the value and that object.

Delete web's private `getBuiltInValidThemes` and both copies of the inlined decision logic. Keep the public function names. Import the shared functions from `@podverse/ui` with a value import, and keep `import type` on a separate line.

## Selectors

In `ManagementThemeSwitcher`, keep the `optionLabel` override. When `optionLabel` is undefined, set `label` from `configuredThemeOptionLabel` with `themeId` `tr`, `locale` from `useLocale()`, `builtInThemeIds` the existing `builtInThemes` set, `customTheme` from `getCustomThemeById(tr)`, and `builtInLabel` `(themeId) => t(\`ui_theme.${themeId}\`)`. Do not change the cookie write, `toUITheme`, `FormDropdown` props, or the `useMemo` dependency list.

In `SettingsThemeSelector`, replace only the label IIFE. Call `configuredThemeOptionLabel` with `themeId` `theme`, `locale`, the existing `builtInThemes` set, `getCustomThemeById(theme)`, and `builtInLabel` `(themeId) => tSettings(\`ui_theme.${themeId}\`)`. Do not change `handleChange`, `info`, `id`, or `eyebrow`.
