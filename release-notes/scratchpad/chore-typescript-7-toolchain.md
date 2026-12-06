## TypeScript 7 compiles, TypeScript 6 stays available to eslint

- Surfaces: repo toolchain
- Change: `tsc` is TypeScript 7.0.2 through the `@typescript/native` package. An override
  keeps that package on 7.0.2, because typescript-eslint's optional peer otherwise pulls a
  7.1 nightly. The package named `typescript` is `@typescript/typescript6` so
  typescript-eslint can still load a compiler API. TypeScript 7 loads no `@types` packages
  unless they are listed, so the shared config lists `node`, the web configs list `node`,
  and the API configs also list `express` so the Request augmentation still merges.
  `apps/mobile` stays on TypeScript 6.0.3. `@types/node` stays on 24. TypeScript 7
  removed `baseUrl`, so those configs drop it and path aliases such as `@orm/*` point at
  `./src/*`.
- Who notices: anyone running a type-check, lint, or package build. The editor still
  uses `node_modules/typescript` (TypeScript 6) until TypeScript 7.1 ships an API.
- Operator steps: none for a running deployment
