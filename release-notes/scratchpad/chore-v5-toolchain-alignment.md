## Node 26 floor and TypeScript script runner

- Surfaces: api, workers, web, management-web, management-api, mobile, mcp
- Change: `engines.node` is `>=26.0.0`. `@types/node` is 26 and `@types/supertest` is 7.
  `tsc` stays TypeScript 7 through `@typescript/native`, including in the mobile app.
  The package named `typescript` stays on TypeScript 6 for ESLint. i18n compile,
  env validation, and the QA faker script run with `tsx` instead of `ts-node`.
- Who notices: anyone installing the repo on Node 24; the install now refuses
- Operator steps: use Node 26 (`.nvmrc` and the Nix shell already do)
