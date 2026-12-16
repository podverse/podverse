**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 42 — Value for Value agreement API

## Issue

[#786](https://github.com/podverse/podverse/issues/786). The commit subject includes `#786`. This plan is not the NWC work, so it does not cite #770.

## Rows

R18: this prompt stays Cursor Grok 4.7 · high. It follows the Taste Profile legal route, the listen-stats PATCH, and `publicClientConfig`.

R24: `VALUE_FOR_VALUE_AGREEMENT_VERSION` is required. The first value is `2026-12-14`. The website mirror is `NEXT_PUBLIC_VALUE_FOR_VALUE_AGREEMENT_VERSION` with the same value. The explanation does not display the id. Startup checks that the version is non-empty. It does not add a date-shape regex. Taste Profile has none.

R31: leave the #787 surface alone. Do not look for #787.

R33: this plan does not change when #787 lands.

R34, R51: the API refuses the MetaBoost calls it serves when the account is not allowed. Those calls are `POST /metaboost/mbrss-v1/mint-app-assertion` and `GET /metaboost/mbrss-v1/mint-app-assertion/rate-limit-status`. The refusal runs after auth and before the mint rate-limit consume, so a refusal does not burn the slot. The code is `value_for_value_agreement_required`. Site terms stay on these routes. Their code stays `terms_acceptance_required`.

R35: `GET /legal/value-for-value-agreement` returns the current draft. `PATCH /account-settings/value-for-value-agreement` records Yes or No. The body is `{ accepted: boolean }`. The stored version is `config.valueForValueAgreement.version`. The handler does not read a version from the body.

R36: the PATCH writes the three columns from plan 40. Yes and No leave every other account row in place.

R38: the routes are the GET and the PATCH above, plus the two MetaBoost refusals.

R40: these routes do not set `apiKeyAccess`. A key cannot read the agreement or record the choice. Mint stays closed to keys, as it is today.

R52: `PublicClientConfigInstance` gains `valueForValueAgreementVersion`. The public config response includes it. The website copies it onto `config.public.legal.valueForValueAgreement.version`.

## Runs after

40, 41, 43

Plan 40 adds the columns. Plan 41 adds the helper, the max length, and `VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE`. Plan 43 adds the four Markdown files this route serves.

## Files

Agreement content and routes:

- `apps/api/src/lib/legal/valueForValueAgreementContent.ts`
- `apps/api/src/controllers/legal/valueForValueAgreement.ts`
- `apps/api/src/routes/legal.ts`
- `apps/api/src/lib/legal/valueForValueAgreement.ts`
- `apps/api/src/middleware/requireValueForValueAgreement.ts`
- `apps/api/src/routes/metaboost.ts`
- `packages/orm/src/services/account/accountSettings/accountSettingsValueForValue.ts`
- `packages/orm/src/index.ts`
- `apps/api/src/controllers/account/accountSettings/accountSettingsValueForValue.ts`
- `apps/api/src/routes/accountSettings.ts`

Config and env:

- `apps/api/src/config/index.ts`
- `apps/api/src/lib/startup/validation.ts`
- `apps/api/ENV.md`
- `apps/api/.env.example`
- `dev/env-overrides/local/legal.env.example`
- `infra/k8s/base/api/source/api.env`
- `packages/helpers-config/src/podverseTestEnv.ts`
- `apps/web/src/config/index.ts`
- `apps/web/src/config/publicClientConfig.ts`
- `apps/web/src/config/publicClientConfig.test.ts`
- `apps/web/src/config/runtime-config.ts`
- `apps/web/sidecar/src/server.ts`
- `apps/web/sidecar/.env.example`
- `apps/web/playwright.e2e-server-env.ts`
- `infra/k8s/base/web/source/web-sidecar.env`
- `scripts/local-env/setup.sh`

Types, OpenAPI, and clients:

- `packages/helpers/src/dtos/legal/valueForValueAgreement.ts`
- `packages/helpers/src/dtos/index.ts`
- `packages/helpers/src/dtos/config/publicClientConfig.ts`
- `packages/helpers/src/dtos/account/accountSettings/accountSettings.ts`
- `packages/helpers/src/dtos/account/accountDataExport.ts`
- `packages/orm/src/services/account/accountDataExport.ts`
- `apps/api/src/controllers/publicClientConfig.ts`
- `apps/api/openapi.yml`
- `packages/helpers-requests/src/api/legal/valueForValueAgreement.ts`
- `packages/helpers-requests/src/api/accountSettings/accountSettings.ts`
- `packages/helpers-requests/src/api/_request.ts`

Tests:

- `apps/api/src/test/legal-value-for-value-agreement.test.ts`
- `apps/api/src/test/account-settings.test.ts`
- `apps/api/src/test/external-services-and-meta.test.ts`
- `apps/api/src/test/public-client-config.integration.test.ts`
- `apps/api/src/test/api-key-routes-denied.integration.test.ts`
- `apps/api/src/test/api-key-routes-settings-notifications-history.integration.test.ts`
- `apps/api/src/test/account-data-export-listening-data.integration.test.ts`

`apps/api/openapi.yml`, `packages/helpers-requests/src/api/_request.ts`, and `tools/web/seed-e2e.mjs` are large. This plan does not edit the seed. For OpenAPI and `_request.ts`, grep the anchor named below and edit that window. Do not read the whole file.

Leave the Dockerfile, workers env, alpha-sim seeds, QUICKSTART, generated `.env` files (`apps/api/.env`, `apps/web/sidecar/.env`, `dev/env-overrides/local/legal.env`), boost forms, catalogs, and `accessTier.ts` alone. Plan 40 owns the migration marker line in `api.env`. This plan adds the agreement version lines in that file and does not change the marker.

## Tests

API integration tests, named here and run by the implementer. No Playwright spec in this plan. Plan 45 covers the website gate.

`apps/api/src/test/legal-value-for-value-agreement.test.ts` copies `legal-taste-profile-agreement.test.ts`. The locale mock stays. The Markdown files are the real ones from plan 43.

- No token: 401.
- Locale `en-US`: 200, `version` is `2026-12-14`, Markdown contains `does not hold the payment`, and Markdown does not contain `{brand_name}`, `{contact_email}`, `<!--`, or a digit.
- Locale `es`: Markdown contains `no retiene el pago`.
- Locale `fr`: Markdown contains `ne détient pas le paiement`.
- Locale `el-GR`: Markdown contains `δεν κρατά την πληρωμή`.
- Locale `es-MX`: Markdown contains `no retiene el pago` (language prefix, then the Spanish file).

`apps/api/src/test/account-settings.test.ts` adds `AccountSettingsValueForValueService` to the `vi.mock('@podverse/orm')` return, beside `AccountSettingsListenStatsService`, with `update` on the new mock. The mock spreads the real module, so a missing override would call the real service. Then add a describe beside `PATCH /account-settings/listen-stats`:

- No token: 401.
- `{ accepted: true }` calls `AccountSettingsValueForValueService.update` with `accepted: true` and `agreement_version: '2026-12-14'`.
- `{ accepted: false }` calls it with `accepted: false` and the same version.
- The JSON `data` includes `value_for_value_accepted`, `value_for_value_agreement_version`, and `value_for_value_decided_at` as an ISO string when the mock returns a `Date`.

`apps/api/src/test/external-services-and-meta.test.ts`, in the Metaboost describe: `beforeEach` spies `AccountSettingsValueForValueService.prototype.isAllowed` to resolve `true`, and `afterEach` restores it. Existing 200 and 429 cases stay. Add:

- `isAllowed` resolves `false`: GET rate-limit-status returns 403 and `code` is `value_for_value_agreement_required`.
- For a user id this describe has not used for a successful POST (not `TEST_USER_ID` and not `MINT_OK_USER_ID`), `isAllowed` resolves `false` and POST mint returns 403, `code` is `value_for_value_agreement_required`, and the body has no `authorization`. Then `isAllowed` resolves `true` and a second POST returns 200 with `authorization`. The second POST shows the 403 did not consume the mint slot.

`public-client-config.integration.test.ts` expects `typeof instance.valueForValueAgreementVersion` to be `string`.

`api-key-routes-denied.integration.test.ts` adds, beside the listen-stats and taste-profile rows:

- `{ method: 'patch', path: '/account-settings/value-for-value-agreement', body: { accepted: true } }`
- `{ method: 'get', path: '/legal/value-for-value-agreement' }`

`api-key-routes-settings-notifications-history.integration.test.ts` adds a full-access key case beside the listen-stats case. PATCH the new path with `{ accepted: true }` and expect 403 with the same not-allowed body.

`account-data-export-listening-data.integration.test.ts`: beside the expect that `listen_stats_opted_out_at` is null, expect `value_for_value_accepted`, `value_for_value_agreement_version`, and `value_for_value_decided_at` to be null for that undecided account. Leave the opted-out timestamp case as it is, aside from the new fields staying present.

`apps/web/src/config/publicClientConfig.test.ts`: `fixtureConfig` gains `legal.valueForValueAgreement: { version: 'env-v4v' }` beside `tasteProfileAgreement`. `remoteConfig` gains `valueForValueAgreementVersion: 'api-v4v'` beside `tasteProfileAgreementVersion`. Remote null keeps `env-v4v`. A payload replaces it with `api-v4v`.

## Release scratchpad

Append this entry to `release-notes/scratchpad/feature-boost-payment-methods.md`. Create that file when it is not there. Leave `release-notes/scratchpad/README.md` alone. When the implementation prompt shares a phase with other prompts, put this entry in the final message instead of writing the file.

```markdown
## Value for Value agreement on the API

- Surfaces: api, web
- Change: A signed-in listener can read the Value for Value agreement and record Yes or No. MetaBoost app assertion and its rate-limit status refuse an account that has not accepted the current version. The public client config includes that version.
- Who notices: a signed-in listener using MetaBoost from the app
- Operator steps: none
```

## Env

Initial version id: `2026-12-14` on the API and on the website.

In `apps/api/src/config/index.ts`, add `valueForValueAgreement` beside `tasteProfileAgreement`:

```ts
valueForValueAgreement: {
  version: string;
  contentDir: string;
};
```

```ts
valueForValueAgreement: {
  version: process.env.VALUE_FOR_VALUE_AGREEMENT_VERSION!,
  contentDir: process.env.VALUE_FOR_VALUE_AGREEMENT_CONTENT_DIR ?? '',
},
```

The `?? ''` is the same optional-directory pattern as `tasteProfileAgreement.contentDir`. The version uses `!` after `validateRequired`.

In `validateEnv`, immediately before the `MANAGED_COPY_CONTENT_DIR` block:

- `validateRequired('VALUE_FOR_VALUE_AGREEMENT_VERSION', 'Legal')`
- `validateOptional('VALUE_FOR_VALUE_AGREEMENT_CONTENT_DIR', 'Legal')`

`apps/api/ENV.md`, beside the Taste Profile keys:

- `VALUE_FOR_VALUE_AGREEMENT_VERSION` (Required). Date-shaped id of the current Value for Value agreement. Example `2026-12-14`. A stored Yes is asked again when this changes. MetaBoost mint is allowed only when the stored Yes matches this value. The explanation does not display this id.
- `VALUE_FOR_VALUE_AGREEMENT_CONTENT_DIR` (Optional). Directory of localized `<locale>.md` files. Empty uses the Markdown bundled at `apps/api/legal/value-for-value-agreement`.

Node examples (`apps/api/.env.example`, `dev/env-overrides/local/legal.env.example`, `apps/web/sidecar/.env.example`) use double quotes for the version and an empty dir with no quotes:

```text
VALUE_FOR_VALUE_AGREEMENT_VERSION="2026-12-14"
VALUE_FOR_VALUE_AGREEMENT_CONTENT_DIR=
```

```text
NEXT_PUBLIC_VALUE_FOR_VALUE_AGREEMENT_VERSION="2026-12-14"
```

The website comment matches the Taste Profile mirror: GET `/config` is the value the website uses. This applies when that request fails.

K8s `source/*.env` values are unquoted:

```text
VALUE_FOR_VALUE_AGREEMENT_VERSION=2026-12-14
VALUE_FOR_VALUE_AGREEMENT_CONTENT_DIR=
```

```text
NEXT_PUBLIC_VALUE_FOR_VALUE_AGREEMENT_VERSION=2026-12-14
```

`packages/helpers-config/src/podverseTestEnv.ts` `apiTestEnvBase` gains `VALUE_FOR_VALUE_AGREEMENT_VERSION: '2026-12-14'` and `VALUE_FOR_VALUE_AGREEMENT_CONTENT_DIR: ''` beside the Taste Profile keys.

`apps/web/playwright.e2e-server-env.ts` gains `NEXT_PUBLIC_VALUE_FOR_VALUE_AGREEMENT_VERSION: '2026-12-14'` beside the Taste Profile key.

`apps/web/src/config/runtime-config.ts` adds `NEXT_PUBLIC_VALUE_FOR_VALUE_AGREEMENT_VERSION` to the union and to the required array, beside the Taste Profile key.

`apps/web/sidecar/src/server.ts` adds that key to `requiredKeys` and to the category map as `'Legal'`, beside the Taste Profile key.

`apps/web/src/config/index.ts` adds `legal.valueForValueAgreement.version` from `NEXT_PUBLIC_VALUE_FOR_VALUE_AGREEMENT_VERSION!`, beside `tasteProfileAgreement`.

In `scripts/local-env/setup.sh`, add `VALUE_FOR_VALUE_AGREEMENT_VERSION` and `VALUE_FOR_VALUE_AGREEMENT_CONTENT_DIR` to the legal.env loop that already applies `TASTE_PROFILE_AGREEMENT_VERSION` to `API_ENV_FILES`. Add a website block beside the Taste Profile one: when `VALUE_FOR_VALUE_AGREEMENT_VERSION` is non-empty, upsert `NEXT_PUBLIC_VALUE_FOR_VALUE_AGREEMENT_VERSION` on `WEB_ENV_FILES_APP_AND_SIDECAR`. Do not add an `apply_override` of this version onto `WORKERS_ENV_FILES`. The Taste Profile line that updates workers stays as it is.

Do not add these keys to workers env files, alpha-sim seeds, or QUICKSTART. Do not edit generated `.env` files. `setup.sh` writes those on the next local env setup.

## Markdown loader

`valueForValueAgreementContent.ts` follows `tasteProfileAgreementContent.ts`.

- Bundled directory: `apps/api/legal/value-for-value-agreement`, resolved the same way as the Taste Profile directory.
- Locale order: the requested locale, its language prefix, the default locale, then `en-US`. Throw `Value for Value agreement file is not available` when none of those files exist. The controller's existing error helper answers that.
- Copy `omitLinesWithPlaceholder` into this file. Do not export the private terms helper. When `config.terms.contactEmail` is empty, drop every line that includes `{contact_email}`. Then replace `{brand_name}` with `config.brandName` and `{contact_email}` with the trimmed contact email.
- Drop a line when its trimmed text is exactly `<!-- Draft pending legal review. Do not treat this text as approved. -->`. `parseCopyMarkdown` would otherwise show that line as a paragraph. Do this before the response is sent.

There is no `{retention_days}` token in these files.

## GET and PATCH

`GET /legal/value-for-value-agreement` follows `TasteProfileAgreementLegalController.get`. `ensureAuthenticated` with `{ skipMembershipStatus: true }`. Do not set `skipTermsAcceptance`. Load the account locale the same way, defaulting when the locale row is missing. Respond `{ version, markdown }` with `version` from `config.valueForValueAgreement.version`.

DTO:

```ts
export type DTOValueForValueAgreement = {
  version: string;
  markdown: string;
};
```

Export it from `packages/helpers/src/dtos/index.ts` beside the Taste Profile agreement export.

`AccountSettingsValueForValueService` follows the listen-stats service's transaction and `pessimistic_write` lock. `getDecision` returns the two decision fields, or null when the settings row is missing. `isAllowed` calls `isValueForValueAgreementAllowed` with `config` left to the caller (the service method takes `currentVersion`). `update`:

- throws `AccountSettings not found for account` when the row is missing
- sets `value_for_value_accepted`, `value_for_value_agreement_version` (the argument, for both Yes and No), and `value_for_value_decided_at` to `new Date()`
- does not import `ListeningDataDeletionService`
- does not write `listen_stats_*` or `allow_listen_stats`

Export the service from `packages/orm/src/index.ts` beside `accountSettingsListenStats.js`.

The PATCH controller follows `AccountSettingsListenStatsController.update`. Joi is `{ accepted: Joi.boolean().required() }`. Auth options are `{ skipMembershipStatus: true }` and do not set `skipTermsAcceptance`. Pass `agreement_version: config.valueForValueAgreement.version`. Response `data`:

```ts
{
  value_for_value_accepted: boolean;
  value_for_value_agreement_version: string;
  value_for_value_decided_at: string | null;
}
```

`decided_at` uses `toISOString()` when the date is non-null, matching listen-stats.

`reqLegalValueForValueAgreement` matches `reqLegalTasteProfileAgreement` with path `/legal/value-for-value-agreement`.

`reqAccountSettingsValueForValueAgreementUpdate` matches `reqAccountSettingsListenStatsUpdate`: PATCH `{ accepted }` to `/account-settings/value-for-value-agreement`, then `reqAuthMe`, and return that account. The class methods on `ApiRequestService` sit beside the listen-stats and taste-profile methods. Grep those names in `_request.ts` and add the import and the methods in that window.

`DTOAccountSettings` gains:

```ts
value_for_value_accepted: boolean | null;
value_for_value_agreement_version: string | null;
value_for_value_decided_at: string | null;
```

`/auth/me` returns the entity, so the new columns appear once they are on the entity. The DTO lists them. A stored snapshot that lacks the keys is still undecided at runtime. Plan 41 treats a missing `value_for_value_accepted` as null.

The data export DTO and `accountDataExport.ts` add the same three fields beside `listen_stats_opted_out_at`. Map a missing settings row with `?? null`. Convert `value_for_value_decided_at` with the same null check the listen-stats decided-at field uses.

## MetaBoost refusal

`assertValueForValueAgreementAllowed` in `apps/api/src/lib/legal/valueForValueAgreement.ts` loads `isAllowed` for `config.valueForValueAgreement.version`. When that is false it throws `ValueForValueAgreementRequiredError`. The error's `code` is `VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE` and its message is `Value for Value agreement acceptance is required.`

`requireValueForValueAgreement` calls `ensureAuthenticated` with `{ skipMembershipStatus: true }` and does not set `skipTermsAcceptance`. Inside the auth callback, call the assert, then `next()` only after it resolves. On `ValueForValueAgreementRequiredError`, respond 403:

```json
{
  "message": "Value for Value agreement acceptance is required.",
  "code": "value_for_value_agreement_required"
}
```

Any other error uses `handleGenericErrorResponse`. Do not call `next()` on that failure.

Route order in `metaboost.ts`:

- GET rate-limit-status: `requireValueForValueAgreement`, then the controller.
- POST mint: `requireValueForValueAgreement`, then `metaboostMintConsumeRateLimitMiddleware`, then the controller.

A missing token is 401 from `ensureAuthenticated`. Stale site terms are 403 `terms_acceptance_required` from that same helper, before the agreement callback. The agreement 403 is next. The mint consume runs only after the agreement allows. The POST handler still returns 503 when the signing keys are missing, for an account that is allowed.

`boostPaymentScope === 'app_only'` does not call these mint routes. This plan does not add a donate check.

## Public config and OpenAPI

`PublicClientConfigInstance` gains `valueForValueAgreementVersion: string` beside `tasteProfileAgreementVersion`. The controller sets it from `config.valueForValueAgreement.version`.

`applyPublicClientConfig` sets `legal.valueForValueAgreement.version` from `remote.instance.valueForValueAgreementVersion`, beside the Taste Profile assignment.

In `apps/api/openapi.yml`, grep `tasteProfileAgreementVersion` and add `valueForValueAgreementVersion` beside it in the required array, the properties, and each example. `additionalProperties` stays false. Example value `"2026-12-14"`. Description: date-shaped id of the current Value for Value agreement. The explanation does not display this id.

Grep `listen_stats_opted_out_at` and add the three Value for Value fields beside it on each schema that lists it. `value_for_value_accepted` is a nullable boolean. `value_for_value_agreement_version` is a nullable string, maxLength 64. `value_for_value_decided_at` is a nullable date-time.

Grep `apiGetLegalTasteProfileAgreement` and add `apiGetLegalValueForValueAgreement` for `GET /legal/value-for-value-agreement` with the same security and the `{ version, markdown }` response. Grep the listen-stats PATCH operation and add `apiPatchAccountSettingsValueForValueAgreement`. Description: records a Yes or No for the current Value for Value agreement. The stored version is the server's current id. Yes and No leave the account's other data in place. Include a request example `{ "accepted": true }` and the `data` response above.

On `apiPostMetaboostMbrssV1MintAppAssertion` and the rate-limit GET, add a sentence to the operation description: a signed-in account that has not accepted the current Value for Value agreement receives 403 with code `value_for_value_agreement_required`. Leave the shared 403 schema as it is so other 403s stay on their own codes.
