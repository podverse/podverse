# Type assertions: Podverse web app, e2e, and config

Uncomment only the block in `eslint.config.mjs` titled "Type assertions: Podverse web app, e2e, and config".

That block matches:

- `apps/web/src/app/**/*.{ts,tsx}`
- `apps/web/src/test/**/*.{ts,tsx}`
- `apps/web/src/config/**/*.{ts,tsx}`
- `apps/web/e2e/**/*.{ts,tsx}`
- `apps/web/scripts/**/*.{ts,tsx}`

A source scan on Dec 12, 2026 found about 42 `as Type` hits in this area, including tests. Replace assertions with types, guards, or narrowing. Keep `as const`.

Delete that commented block once the rule is active and lint is clean for these files. Leave every other commented block in place.

Leave the shared guidance that still describes this rule. Delete that shared file only after Podverse and MetaBoost both have no commented block left for the same rule. That deletion is an org-shared change, not this pull request.

`as const` stays allowed. The Dec 12, 2026 counts are a source scan, not ESLint output. A few `export { Name as Other }` lines may be in a count.

## Verify

**Podverse Root**

```bash
npm run lint
```
