**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Management-web env catalog: fix two paths

Keep `apps/management-web/ENV.md`. It is the variable catalog for management-web, including the runtime-config lifecycle. Do not shorten that lifecycle or the variable list. Do not rename headings.

`## Adding New Environment Variables` names two paths that are not in the repo: `apps/management-web/sidecar/server.js` and a directory `env/`. The sidecar source is `apps/management-web/sidecar/src/server.ts` (the same path `## Important Notes` already cites). The catalog files for a new variable on this page are the sidecar example and the sidecar Kubernetes env. That matches `apps/web/ENV.md` step 4. Do not also name `management-web.env`; variables documented on this page are sidecar values.

The sentence in the lifecycle section about bundled `sidecar/dist/server.js` is the build output. Leave it.

## Rows

R2, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- apps/management-web/ENV.md

## Tests

none

## Release scratchpad

none

## Issue

none

## Moves

none. The page stays at `apps/management-web/ENV.md`.

## Edit

In step 2 of `## Adding New Environment Variables`, replace:

```markdown
   - Add the key to `apps/management-web/sidecar/server.js`
```

with:

```markdown
   - Add the key to `apps/management-web/sidecar/src/server.ts`
```

Replace step 4's only sub-bullet:

```markdown
   - Add the variable to all environment-specific files in `env/`
```

with:

```markdown
   - Add the variable to `apps/management-web/sidecar/.env.example` and
     `infra/k8s/base/management-web/source/management-web-sidecar.env`
```

## Leave unchanged

Do not edit any other file. Do not edit `apps/web/ENV.md`. Do not edit `docs/development/env/LOCAL-ENV-OVERRIDES.md`. The `brand.env.example` link on this page resolves. Leave it.

Do not open a GitHub issue. Do not change product code.
