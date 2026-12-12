# Type assertions: Podverse remaining packages

Uncomment only the block in `eslint.config.mjs` titled "Type assertions: Podverse remaining packages".

That block matches:

- `packages/playback-core/**/*.{ts,tsx}`
- `packages/management-api-requests/**/*.{ts,tsx}`
- `packages/billing/**/*.{ts,tsx}`
- `packages/directory-filter-engine/**/*.{ts,tsx}`
- `packages/directory-filter-index/**/*.{ts,tsx}`
- `packages/external-services-*/**/*.{ts,tsx}`
- `packages/helpers-browser/**/*.{ts,tsx}`
- `packages/helpers-validation/**/*.{ts,tsx}`
- `packages/http-request-core/**/*.{ts,tsx}`
- `packages/i18n-catalog/**/*.{ts,tsx}`
- `packages/integrations-web/**/*.{ts,tsx}`
- `packages/notifications/**/*.{ts,tsx}`
- `packages/extension-metrics-sdk/**/*.{ts,tsx}`
- `packages/observability/**/*.{ts,tsx}`
- `packages/runtime-config-sidecar/**/*.{ts,tsx}`
- `packages/v4v-*/**/*.{ts,tsx}`
- `packages/worker-commands/**/*.{ts,tsx}`

A source scan on Dec 12, 2026 found about 48 `as Type` hits in this area, including tests. Replace assertions with types, guards, or narrowing. Keep `as const`.

Delete that commented block once the rule is active and lint is clean for these files. Leave every other commented block in place.

Leave the shared guidance that still describes this rule. Delete that shared file only after Podverse and MetaBoost both have no commented block left for the same rule. That deletion is an org-shared change, not this pull request.

`as const` stays allowed. The Dec 12, 2026 counts are a source scan, not ESLint output. A few `export { Name as Other }` lines may be in a count.

## Verify

**Podverse Root**

```bash
npm run lint
```
