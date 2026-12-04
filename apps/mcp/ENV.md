# `apps/mcp` environment

`loadConfig` in `src/config.ts` reads these keys. Invalid values are collected and thrown together.
`validateStartupRequirements` logs that list and exits 78. Missing keys keep the defaults below.
`make local_env_setup` writes `apps/mcp/.env` for host dev. npm `dev` and `start` pass that file
with `--env-file=.env`.

Host dev listens on port 3010. The cluster pod and the local container listen on 3000. Compose
publishes the container on `127.0.0.1:3040`.

## General

| Key             | Default        | Role                                                                                                                                           |
| --------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `MCP_TRANSPORT` | `stdio`        | `stdio` or `http`                                                                                                                              |
| `MCP_RELEASE`   | none, required | Compared with `release` from `GET /api/v2/meta`. Not `API_RELEASE` and not the package version. Host setup copies `API_RELEASE` into this key. |

## Upstream API

| Key                           | Default                                        | Role                                                                                                                                   |
| ----------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `PODVERSE_API_BASE_URL`       | `http://localhost:3000/api/v2`                 | Base for `/meta` and `/docs.yaml`. A trailing slash is removed.                                                                        |
| `PODVERSE_API_TIMEOUT_MS`     | `30000`                                        | Timeout for those fetches and for proxied tool calls. A non-positive value uses the default.                                           |
| `PODVERSE_MAX_RESPONSE_BYTES` | `1000000`                                      | Response cap for a proxied call. A non-positive value uses the default.                                                                |
| `OPENAPI_URL`                 | empty                                          | Stored. Tool calls do not read it.                                                                                                     |
| `OPENAPI_FILE_PATH`           | `openapi.yml` in the process working directory | Stored. A relative path resolves from the working directory. An `http` or `https` value is kept as written. Tool calls do not read it. |

## Upstream auth

| Key                     | Default | Role                                                                                         |
| ----------------------- | ------- | -------------------------------------------------------------------------------------------- |
| `PODVERSE_AUTH_MODE`    | `auto`  | `auto`, `apiKey`, `bearer`, or `none`                                                        |
| `PODVERSE_API_KEY`      | empty   | Used when the mode is `apiKey`, and by `auto` when this key is set                           |
| `PODVERSE_BEARER_TOKEN` | empty   | Used when the mode is `bearer`. `auto` treats a value that starts with `pvk_` as an API key. |

`auto` with both keys empty is `none`. `none` sends no upstream credential. `selectUpstreamAuth`
still sends a credential only when the operation's OpenAPI `security` lists that mode.

## HTTP

| Key                   | Default                   | Role                                                                               |
| --------------------- | ------------------------- | ---------------------------------------------------------------------------------- |
| `MCP_HTTP_HOST`       | `0.0.0.0`                 | Bind address when transport is `http`                                              |
| `MCP_HTTP_PORT`       | `3000`                    | Bind port when transport is `http`. Host setup writes `3010`.                      |
| `MCP_AUTH_TOKEN`      | empty                     | Bearer token for `POST /mcp`. Empty leaves that route open.                        |
| `MCP_ALLOWED_ORIGINS` | `*` when the key is unset | Comma-separated origins. An empty value disables CORS.                             |
| `MCP_ALLOWED_HOSTS`   | empty                     | Comma-separated hosts for DNS-rebinding protection. Empty disables that allowlist. |

## Tools

| Key                   | Default | Role                                                             |
| --------------------- | ------- | ---------------------------------------------------------------- |
| `MCP_TOOLS_PAGE_SIZE` | `128`   | Page size for list-tools. A non-positive value uses the default. |
| `ALLOWED_METHODS`     | empty   | Comma-separated HTTP methods. Empty leaves methods unfiltered.   |
| `ALLOWED_TAGS`        | empty   | Comma-separated OpenAPI tags. Empty leaves tags unfiltered.      |

Cluster ConfigMap keys live in `infra/k8s/base/mcp/source/mcp.env`. `MCP_AUTH_TOKEN` for that
Deployment is `podverse-mcp-opaque`, created by
`infra/k8s/scripts/secret-generators/create_mcp_secret.sh`.
