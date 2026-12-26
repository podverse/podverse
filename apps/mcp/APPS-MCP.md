# @podverse/mcp

MCP server that exposes Podverse API operations as tools and proxies each tool call to the API.

A tool call runs only when `MCP_RELEASE` equals the `release` field from `GET /api/v2/meta` and
`loadOpenApiSpec` has loaded the live spec for that call. The live spec URL is the configured API
base plus `/docs.yaml`. `MCP_RELEASE` is not the package version. `serverVersion` is the `version`
in `package.json`. The value is in `loadConfig` (`src/config.ts`) and [ENV.md](ENV.md). When the
releases differ, that meta call fails, or the live spec fails to load, the process stays up and
the call returns:
`Podverse MCP is waiting for MCP_RELEASE to match the API release and for the live spec to load. This tool was not called.`
The tool is not called. A committed or baked OpenAPI file cannot make that call succeed. There is
no `apps/mcp/openapi.yml`. `OPENAPI_URL` and `OPENAPI_FILE_PATH` are stored and are not read by a
tool call.

A bad config check exits 78. The process collects every invalid value and reports them together.
Any other startup failure exits 1.

Monorepo rules: [AGENTS.md](/AGENTS.md).

Agent guide: [AGENTS.md](AGENTS.md). Boundaries for fetch, logging, and imports:
[mcp-app-boundaries](/.cursor/rules/mcp-app-boundaries.mdc).

Build and run from the monorepo root:

```bash
npm run build -w @podverse/mcp
npm run start -w @podverse/mcp
```

`start` runs `node --env-file=.env dist/index.js`. Transport and upstream settings come from
`loadConfig` in `src/config.ts`. The variable list is [ENV.md](ENV.md).

Host dev listens on port 3010 and starts with `npm run dev:mcp`, `npm run dev:all`,
`npm run dev:all:watch`, and `npm run dev:main:all`. The local container is
`make local_test_mcp` and publishes `127.0.0.1:3040`.

The npm package name is `@podverse/mcp`. The MCP server name in `createMcpServer` is
`podverse-mcp-bridge`.

## Alpha exposure

`mcp-alpha.podcastdj.com` follows the Podverse alpha web/API exposure: it is intentional public
via the `podcastdj` Cloudflare Tunnel while alpha web/API are public. `POST /mcp` requires
`Authorization: Bearer` with `MCP_AUTH_TOKEN`; `GET /health` is public. If alpha web/API move to
Tailscale-only, move MCP with them. See the canonical [network exposure record](https://github.com/mitchdowney/k.podcastdj.com/blob/main/docs/k8s/NETWORK-EXPOSURE.md).
