## API images serve their OpenAPI spec

- Surfaces: api, management-api, mcp
- Change: the API and management API Docker images now include `openapi.yml`. Before this,
  `GET /api/v2/docs.yaml` (and the management API equivalent) returned 500
  `Failed to load OpenAPI spec` in container deployments, and `/docs` showed an empty Swagger page.
  The MCP server builds its tools from that spec, so against a containerized API `tools/list` was
  empty. It now lists the API operations (#541).
- Who notices: MCP clients connected to a deployed API; anyone opening the API docs on a deployment
- Operator steps: deploy the new api and management-api images. No env or migration change.
