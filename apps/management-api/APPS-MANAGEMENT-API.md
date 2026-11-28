# @podverse/management-api

Admin API for the Podverse management system. It uses its own PostgreSQL database, separate from
the app database.

Local setup and run: [QUICKSTART](/docs/QUICKSTART.md).
Environment variables: [ENV.md](ENV.md).

## OpenAPI

- OpenAPI UI: `/api/v2/docs` (management session required)
- OpenAPI YAML: `/api/v2/docs.yaml` (management session required)

Those docs use the same session check as the other management routes, including on a local
server. Beta and production should also publish this API, and management web, only on a VPN. See
[Management network access](/docs/development/k8s/REMOTE-K8S-GITOPS.md#management-network-access).

Route modules live in `apps/management-api/src/routes/`. The OpenAPI page is the route list.
