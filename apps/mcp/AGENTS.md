# AI guide — `apps/mcp`

Monorepo-wide rules: [AGENTS.md](/AGENTS.md).

Contributor guide: [APPS-MCP.md](/apps/mcp/APPS-MCP.md).

Boundaries that differ from the other Node apps:
[mcp-app-boundaries](/.cursor/rules/mcp-app-boundaries.mdc). That rule wins where this file and a
monorepo rule disagree.

## Role

Workspace package `@podverse/mcp`. The MCP server name in `createMcpServer` (`src/server.ts`) is
`podverse-mcp-bridge`.

`src/index.ts` starts the process. It calls `validateStartupRequirements` (`src/lib/startup/validation.ts`)
and does not load a spec before stdio or HTTP starts. A failed config check exits 78. Any other
startup failure exits 1. `loadLiveRegistry` (`src/server.ts`) runs the release check.
`loadOpenApiSpec` (`src/openapi.ts`) loads the live spec. `generateToolRegistry` (`src/toolgen.ts`)
turns that spec into tools. `executeApiCall` (`src/request.ts`) proxies a tool call to the Podverse
API.

Runtime dependencies are `@modelcontextprotocol/sdk` and `@apidevtools/swagger-parser`. This app
has no `@podverse/*` dependency.

## Transports

`loadConfig` selects `stdio` or `http`. An unset `MCP_TRANSPORT` is stdio.

Stdio uses `StdioServerTransport` (`startStdioServer` in `src/stdio.ts`). Logs go to stderr.

HTTP uses `startHttpServer` in `src/http.ts`:

- `GET` and `HEAD` `/health` return 200 and `{ status, tools, uptime }`. `HEAD` sends no body.
- `POST` `/mcp` and `POST` `/mcp/` run the MCP handler.
- `OPTIONS` returns 204.
- Any other path returns 404. Any other method on `/mcp` returns 405 with `Allow: POST`.
- `MCP_AUTH_TOKEN` gates `/mcp` with a timing-safe Bearer compare. An empty token leaves `/mcp`
  open.
- `transportOptions` sets `sessionIdGenerator: undefined`. `handleMcpRequest` creates one
  transport and one server per request and closes both in `finally`.
- DNS-rebinding protection in `transportOptions` follows the configured allowed hosts and origins.
- The listener is Node's `http` module.

Host dev listens on port 3010. `npm run dev:all`, `npm run dev:all:watch`, and
`npm run dev:main:all` start that process. The local container publishes host port 3040.

## Spec and tools

- A tool call runs only when `MCP_RELEASE` equals the `release` string from `GET /api/v2/meta` and
  `loadOpenApiSpec` loaded the live spec for that call. The live spec URL is
  `config.apiBaseUrl + "/docs.yaml"`. `loadLiveRegistry` in `src/server.ts` fetches `/meta`
  with global `fetch`. `loadOpenApiSpec` fetches an `http://` or `https://` source with
  that same `fetch` and the configured request timeout, then SwaggerParser parses the
  body. On a mismatch `loadLiveRegistry` does not call `loadOpenApiSpec`.
- `MCP_RELEASE` is not the key `API_RELEASE` and it is not package version `5.6.0`.
  `serverVersion` stays the `version` in `package.json`. The value and how local env sets it are
  in `loadConfig` (`src/config.ts`) and [ENV.md](ENV.md).
- When the releases differ, the meta call fails, or the live-spec fetch fails, the process stays
  up. The call tool returns
  `Podverse MCP is waiting for MCP_RELEASE to match the API release and for the live spec to load. This tool was not called.`
  with `isError: true`, and it does not call `executeApiCall`. List tools returns `{ tools: [] }`
  and does not return that sentence. `/health` still returns 200 and does not fetch. The release
  gate does not exit the process. A committed or baked OpenAPI file cannot make the call succeed.
  There is no `apps/mcp/openapi.yml`.
- `OPENAPI_URL` and `OPENAPI_FILE_PATH` are stored by `loadConfig`. Tool calls do not read them.
  A relative `OPENAPI_FILE_PATH` resolves from the process working directory. When the key is
  unset, that path is `openapi.yml` in the working directory.
- `generateToolRegistry` sets `inputSchema.type` to the string literal `"object"`.
- Tool names come from `operationId`, sanitized to `[a-zA-Z0-9_-]`, capped at 64 characters.
- `loadOpenApiSpec` runs `repairMissingRefs` before `SwaggerParser.dereference`, and logs the
  repair count with `console.error`. The release gate calls it with the docs.yaml URL and
  the configured request timeout.
- `selectUpstreamAuth` attaches a credential only when the operation's OpenAPI `security` includes
  that mode.
- `ALLOWED_TAGS` and `ALLOWED_METHODS` filter the tool list. An empty list leaves that dimension
  unfiltered.

## Build

`tsconfig.json` extends `../../tsconfig.base.json` with NodeNext, `outDir` `./dist`, and `rootDir`
`./src`. It has no `paths` entry. There is no `tsc-alias`.

In-app imports stay relative `.js` specifiers. `import type` is its own statement.

From the monorepo root:

```bash
npm run build -w @podverse/mcp
npm run dev -w @podverse/mcp
npm run start -w @podverse/mcp
npm run test -w @podverse/mcp
```

`build` is `tsc`. `dev` compiles, then runs `node --env-file=.env dist/index.js`. `start` is that
node command without a compile. `test` builds, then runs `node --test test/*.test.mjs`.

A dependency change edits `apps/mcp/package.json`, then
`./scripts/development/update-lockfile-linux.sh` from the repo root. That script refreshes the
root `package-lock.json`.

Environment keys: `loadConfig` in `src/config.ts` and [ENV.md](ENV.md).
