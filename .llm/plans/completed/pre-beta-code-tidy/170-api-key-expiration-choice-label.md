**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# API key expiration choice label

The developer create screen and the expiration option screen each switch the same four choices to the same catalog keys. Move that switch into the module that already owns the choice list.

## Rows

R49, R50, R51

## Runs after

none

## Files

- apps/mobile/src/screens/more/accountApiKeyRows.ts
- apps/mobile/src/screens/more/accountApiKeyRows.test.ts
- apps/mobile/src/screens/more/MoreSettingsDeveloperCreateScreen.tsx
- apps/mobile/src/screens/more/MoreSettingsDeveloperExpirationScreen.tsx

## Tests

Add the cases below to `accountApiKeyRows.test.ts` in this same change, before deleting the screen copies. Import `expirationChoiceLabel` from `./accountApiKeyRows` on the existing value import in that test. Do not change the existing round-trip assertions for `expirationChoiceFromDays` and `expirationDaysFromChoice`.

With `translate` as `(key: string) => key`:

- `expirationChoiceLabel('30', translate)` is `settings.developer.expiration_30`
- `expirationChoiceLabel('90', translate)` is `settings.developer.expiration_90`
- `expirationChoiceLabel('365', translate)` is `settings.developer.expiration_365`
- `expirationChoiceLabel('none', translate)` is `settings.developer.no_expiration`

No API integration test. No Playwright spec. No Maestro flow. The option list and the create-screen value label stay on those screens.

## Release scratchpad

none

## Issue

none

## Change

Add `expirationChoiceLabel` to `accountApiKeyRows.ts` after `expirationDaysFromChoice`. Copy this switch. Do not reorder the cases.

```typescript
export const expirationChoiceLabel = (
  choice: ApiKeyExpirationChoice,
  translate: (key: string) => string
): string => {
  switch (choice) {
    case '30':
      return translate('settings.developer.expiration_30');
    case '90':
      return translate('settings.developer.expiration_90');
    case '365':
      return translate('settings.developer.expiration_365');
    case 'none':
      return translate('settings.developer.no_expiration');
  }
};
```

`ApiKeyExpirationChoice` is already in this file.

Delete the private `expirationChoiceLabel` in both screens. Keep calling it with `t` from `useTranslation`.

- `MoreSettingsDeveloperCreateScreen.tsx`: add `expirationChoiceLabel` to the value import from `./accountApiKeyRows` (the block that already imports `apiKeyCreateAccess`). Leave the `import type { ApiKeyExpirationChoice }` line as its own statement. The call is `valueLabel={expirationChoiceLabel(expiresIn, t)}`.
- `MoreSettingsDeveloperExpirationScreen.tsx`: add `expirationChoiceLabel` to the value import that already imports `API_KEY_EXPIRATION_CHOICES`. Leave the type import as its own statement. The call is `label: expirationChoiceLabel(choice, t)` inside the `API_KEY_EXPIRATION_CHOICES.map`.

Do not change choice order, testIDs, or which screen owns the default `90`.
