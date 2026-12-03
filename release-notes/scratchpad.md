## MCP server image on the staging publish train

- Surfaces: mcp, ops
- Change: `apps/mcp` is the MCP server (`@podverse/mcp`, AGPL-3.0). Publish (staging) builds
  `ghcr.io/podverse/podverse/mcp` with the same version tag and floating tag as the other app
  images. Publish (main) promotes that image with the rest. HTTP mode listens on `MCP_HTTP_PORT`
  and serves `GET /health` when `MCP_TRANSPORT=http`. Tool calls run only when `MCP_RELEASE`
  matches the API meta release, and the tools come from that API's live `docs.yaml`.
- Who notices: operators publishing images. Alpha still pulls the previous registry until its
  image pin changes to a tag this workflow has published.
- Operator steps: after the first staging publish, point the alpha MCP deployment at
  `ghcr.io/podverse/podverse/mcp:<staging tag>`.

## Local MCP in the dev stack

- Surfaces: mcp
- Change: `make local_env_prepare` seeds `~/.config/podverse/local-env-overrides/mcp.env`
  from `dev/env-overrides/local/mcp.env.example` and adds a blank `MCP_AUTH_TOKEN` to
  `local-secrets.env` when that key is missing. `make local_env_setup` writes `apps/mcp/.env`
  for HTTP on port 3010, points it at the local API from `api.env`, copies `MCP_RELEASE` from
  `API_RELEASE`, and stores one bearer token in the home secrets file so every worktree uses it.
  `npm run dev:all`,
  `npm run dev:all:watch`, and `npm run dev:main:all` start that process.
- Who notices: local development. Restart the Dev terminal after setup.
- Operator steps: from the repo root, `make local_env_prepare` then `make local_env_setup`.
