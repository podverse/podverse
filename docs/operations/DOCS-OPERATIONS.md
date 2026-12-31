# Operations documentation

Operator and platform runbooks for Podverse deployments, data stores, and platform capabilities.

## Database

| Doc                                                                       | Purpose                                            |
| ------------------------------------------------------------------------- | -------------------------------------------------- |
| [DB-MIGRATIONS.md](database/DB-MIGRATIONS.md)                             | Forward-only SQL migrations and ops jobs           |
| [LINEAR-MIGRATIONS.md](database/LINEAR-MIGRATIONS.md)                     | Linear migration contract, `0004`/`0005` baselines |
| [DB-USERS.md](database/DB-USERS.md)                                       | Postgres roles and bootstrap grants                |
| [MANAGEMENT-DATABASE-CONSOLE.md](database/MANAGEMENT-DATABASE-CONSOLE.md) | Management-web database console                    |

## Platform capabilities

| Doc                                                                 | Purpose                                                               |
| ------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [DOCS-OPERATIONS-PLATFORM.md](platform/DOCS-OPERATIONS-PLATFORM.md) | Platform capabilities index (Observability, Integrations, Extensions) |

### Observability

| Doc                                                          | Purpose                                                              |
| ------------------------------------------------------------ | -------------------------------------------------------------------- |
| [TRACING.md](observability/TRACING.md)                       | Always-on tracing and optional OTLP export                           |
| [podverse/bots](https://github.com/podverse/bots)            | Job behavior for triage and user testing. No runtime state.          |
| [AGENT-ALERT-TRIAGE.md](observability/AGENT-ALERT-TRIAGE.md) | Podverse alpha site for alert triage. Job behavior is podverse/bots. |
| [alpha-sim-users.md](alpha-sim-users.md)                     | Alpha listener accounts, seed job, and daily runner                  |
| [alpha-sim-bot-update.md](alpha-sim-bot-update.md)           | How to replace the alpha listener runner files                       |

### Integrations

| Doc                                                     | Purpose                                      |
| ------------------------------------------------------- | -------------------------------------------- |
| [INTEGRATIONS-WEB.md](integrations/INTEGRATIONS-WEB.md) | Built-in web integrations (Cloudflare first) |

### Extensions

| Doc                                                                           | Purpose                                      |
| ----------------------------------------------------------------------------- | -------------------------------------------- |
| [EXTENSIONS-SIDECAR.md](extensions/EXTENSIONS-SIDECAR.md)                     | Extension sidecars (Prometheus, metrics SDK) |
| [PROMETHEUS-METRICS-ENDPOINTS.md](extensions/PROMETHEUS-METRICS-ENDPOINTS.md) | Scrape paths, ports, Prometheus jobs         |

## Deploy and release

| Doc                                                                   | Purpose                                   |
| --------------------------------------------------------------------- | ----------------------------------------- |
| [ALPHA-DEPLOYMENT.md](deploy/ALPHA-DEPLOYMENT.md)                     | Docker Compose alpha host                 |
| [Alpha deploy (operator-only)](../../org-shared/docs/ALPHA-DEPLOY.md) | Podverse/MetaBoost cluster alpha deploy   |
| [PUBLISH.md](deploy/PUBLISH.md)                                       | Staging builds, main promotion, GHCR tags |
| [PRODUCTION-RELEASE.md](deploy/PRODUCTION-RELEASE.md)                 | RTM operator runbook                      |
| [SECRETS.md](deploy/SECRETS.md)                                       | Repository and deployment secrets         |

## Branding

| Doc                                                         | Purpose                                          |
| ----------------------------------------------------------- | ------------------------------------------------ |
| [REMOTE-CUSTOM-THEMES.md](branding/REMOTE-CUSTOM-THEMES.md) | Remote JSON theme packs for web/management-web   |
| [REBRANDING-CDN.md](/docs/development/REBRANDING-CDN.md)    | Logos, favicons, manifest colors via runtime env |

## Related

- [Remote Kubernetes (GitOps)](/docs/development/k8s/REMOTE-K8S-GITOPS.md)
- [INFRA-K8S.md](/infra/k8s/INFRA-K8S.md)
- [Kubernetes sizing profiles](/infra/k8s/profiles/INFRA-K8S-PROFILES.md)
