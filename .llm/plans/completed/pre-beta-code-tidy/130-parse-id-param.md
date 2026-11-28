**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R37, R38, R39

## Runs after

none

## Files

- apps/management-api/src/lib/params.ts
- apps/management-api/src/lib/params.test.ts
- apps/management-api/src/routes/users.ts
- apps/management-api/src/routes/feeds.ts
- apps/management-api/src/routes/feedRemoteStubs.ts
- apps/management-api/src/routes/feedMergeReview.ts
- apps/management-api/src/routes/database.ts
- apps/management-api/src/routes/stats.ts
- apps/management-api/src/routes/admins.ts

## Tests

Add `apps/management-api/src/lib/params.test.ts` in this same change, before editing the route files. It imports `parseIdParam` from `./params.js` and locks the results below. No database. No change to existing assertions.

These tests already cover the routes and stay as they are:

- `apps/management-api/src/routes/users.integration.test.ts`
- `apps/management-api/src/routes/feeds.integration.test.ts`
- `apps/management-api/src/routes/feeds-remote-stubs.integration.test.ts`
- `apps/management-api/src/routes/feeds-merges.integration.test.ts`
- `apps/management-api/src/routes/database.integration.test.ts`
- `apps/management-api/src/routes/stats.integration.test.ts` — `GET /stats/:entityType/:id` expects 400 for `channel/notanumber`
- `apps/management-api/src/routes/admins.integration.test.ts` — `POST /:id/force-logout` with `abc` expects 400 and `{ message: 'Invalid id' }`. That route keeps `parseAdminIdParam`.
- `apps/management-api/src/routes/statsFlaggedListeners.integration.test.ts` — its `Invalid id` case stays on the local `parsePositiveId` in `statsFlaggedListeners.ts`

No Playwright spec and no Maestro flow. No OpenAPI edit. Routes, statuses, and response bodies stay as they are.

## Release scratchpad

none

## Issue

none

## What this change is

Four management-api route files each define the same `parseIdParam`. `users.ts` and `feeds.ts` use global `isNaN`. `feedRemoteStubs.ts` and `feedMergeReview.ts` use `Number.isNaN`. For the number `parseInt` returns, those two checks agree. Put one function on the existing param helper and call it from those four files and from the string parses that already match it.

`getParam` and `getParamRequired` in this file stay as they are. They delegate to `@podverse/helpers-backend`. That package function keeps the first array element. `parseIdParam` returns null for every array. Do not point one at the other. Do not add `parseIdParam` to a package.

## Function

Add this named export to `apps/management-api/src/lib/params.ts`. Keep `getParam` and `getParamRequired` above it, including their comments.

```typescript
export const parseIdParam = (raw: string | string[] | undefined): number | null => {
  if (!raw || Array.isArray(raw)) {
    return null;
  }
  const parsed = parseInt(raw, 10);
  return Number.isNaN(parsed) ? null : parsed;
};
```

`!raw` is how the four copies treat `undefined` and `''`. A non-empty string is parsed with radix 10. Zero, negatives, a leading `+`, and a leading space that `parseInt` accepts all stay. A trailing non-digit that `parseInt` stops on stays (`'12abc'` is `12`, `'1.9'` is `1`, `'0x10'` is `0`). Do not trim, do not require a safe integer, and do not reject `<= 0` inside this function. Call sites that already reject `<= 0` keep that check.

## Characterization

`params.test.ts` expects:

- `undefined`, `''`, `'   '`, `'abc'` are null
- `[]` and `['12']` are null
- `'0'` is `0`
- `'-3'` is `-3`
- `'+12'` is `12`
- `'12'` is `12`
- `'12abc'` is `12`
- `' 12'` is `12`
- `'1.9'` is `1`
- `'0x10'` is `0`

## Call sites that delete their local function

Delete the local `parseIdParam` and import `{ parseIdParam }` from `@management-api/lib/params.js`. Place that import in the existing `@management-api` import group. Leave every call and every status body as written.

- `users.ts` — the local function sits above `getSetPasswordTtlMs`. Eight calls pass `req.params.id` and return 400 `{ message: 'Invalid id' }` when the result is null: `GET /:id`, `PATCH /:id`, `DELETE /:id`, `POST /:id/password`, `POST /:id/force-logout`, `GET /:id/invite-link`, `POST /:id/invite-link`, `DELETE /:id/invite-link`. The only edit in this file is that import and the deleted function. Leave `GET /` page and limit parsing, `grantInitialMembership`, `isUnchangedMembershipExpiry`, and every response body.
- `feeds.ts` — `PATCH /:id/policy-state` keeps `feedId === null || feedId <= 0` and `{ message: 'Invalid id' }`. Leave the lookup parses of `podcast_index_id` and `feed_id` (`parseInt(String(...), 10)` and their own 400 messages).
- `feedRemoteStubs.ts` — `parsePositiveId` still calls `parseIdParam`, still returns 400 `{ message: 'Invalid id' }` when the id is null or `<= 0`, and still takes `(raw, res)`.
- `feedMergeReview.ts` — `handleReviewPost` and `GET /merges/:id` keep `id === null || id <= 0` and `{ message: 'Invalid id' }`.

## Call sites that already hold a string from `getParamRequired`

These pass that string into `parseIdParam`. Keep the `getParamRequired(req, 'id')` line. Do not pass `req.params.id` here. `getParamRequired` already collapsed an array to its first string, and that collapse stays.

- `database.ts` — `GET /:table/:id`, `PATCH /:table/:id`, and `DELETE /:table/:id`. Replace `parseInt(idParam, 10)` plus `isNaN(id)` with `parseIdParam(idParam)` plus `id === null`. Keep 400 `{ message: 'Invalid id' }`. Do not add a `<= 0` check. Zero and negatives still pass.
- `stats.ts` — `GET /:entityType/:id`. Replace `parseInt(idParam, 10)` with `parseIdParam(idParam)`. Keep `id === null || id <= 0` and 400 `{ message: 'Invalid id' }`.
- `admins.ts` — `GET /:id`, `PATCH /:id`, and `DELETE /:id` only. Same replacement as database: null check, no new `<= 0` check, same 400 body. `parseAdminIdParam` and every call of it stay, including `POST /:id/force-logout`, `POST /:id/second-factor/clear`, and the invite-link routes.

`database.ts` and `admins.ts` already import `getParamRequired` from `@management-api/lib/params.js`. Add `parseIdParam` to that import. `stats.ts` already imports `getParamRequired` from the same module. Add `parseIdParam` there too.

## Leave these parsers

Do not edit these files for this change:

- `apps/management-api/src/routes/statsFlaggedListeners.ts` — `parsePositiveId` allows only a digit string that does not start with `0`, then requires a safe integer.
- `apps/management-api/src/routes/billing.ts` — `parsePositiveInt` is a billing route.
- `apps/management-api/src/routes/product/pricing.ts` — billing price ids.
- `apps/management-api/src/routes/storage.ts` — `parseListMaxKeys` accepts a number or a parsed string for a query limit.
- `apps/api/src/controllers/helpers/pagination.ts` and the API Joi page schemas. Management list page and limit rules are not one contract: `users.ts` `GET /` coerces a bad page to 1, several feed schemas use Joi `min(1)` `max(100)` `default(25)`, `database.ts` uses `pageSize`, and `billing.ts` allows a limit up to 200. `totalPages` is `Math.ceil` on the user list and `Math.max(1, Math.ceil(...))` on feeds, remote stubs, merge review, and notification campaigns.
- `apps/api/src/lib/params.ts`. It is the same Express adapter as the management file, and both already call `getParam` from `@podverse/helpers-backend`. Leave both adapters.
