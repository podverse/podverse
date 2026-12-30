# Podverse

Open source podcast app with Podcasting 2.0 support.

## Features

- **Value4Value / Lightning payments** - Support creators directly
- **Chapters, transcripts, soundbites** - Enhanced podcast experience
- **Cross-platform** - iOS, Android, F-Droid, Web
- **Self-hostable** - Run your own instance

## Quick Start

Local setup is [docs/QUICKSTART.md](docs/QUICKSTART.md): teardown, env, seed, the watch stack,
admin, and mobile.

Prerequisites are Docker and Node.js 24 (repo `.nvmrc`, via direnv or nvm). Normal app/dev
processes and root workspace dependencies run inside the worktree's Linux `org-sandbox` container
(`make sandbox_deps`, `make sandbox_dev_up`, `make sandbox_dev_ports`); do not install root
workspace `node_modules` on the macOS host. The macOS host is reserved for Docker/backing
services, the launcher, and the native mobile exception (Xcode/iOS Simulator/Android/Maestro/
BrowserStack plus standalone `apps/mobile` deps).

## Directory Structure

```
packages/           # Publishable npm packages (@podverse/*)
  helpers/          # Shared utilities, types, DTOs
  external-services/  # Third-party integrations
  orm/              # Database entities and services
  notifications/    # Push notification services
  parser/           # RSS/Podcast feed parsing
  mq/               # Message queue operations

apps/               # Deployable applications
  api/              # REST API (Express)
  web/              # Web app (Next.js)
  workers/          # Background job processors
  management-api/   # Admin API
  management-web/   # Admin dashboard

tools/              # Development tools
  qa/               # Test data generation
  web-perf/         # Performance testing (Bundle Analyzer, Lighthouse)

infra/              # Infrastructure
  config/           # Environment templates
  database/         # Migrations and seeds
  docker/           # Docker compose files
  pipelines/        # Jenkins pipelines

scripts/            # Utility scripts
docs/               # Documentation
logs/               # Log files (gitignored, see logs/LOGS.md)
.llm/               # LLM context and history
```

## Development

### Environment Configuration

Home overrides and generated env files:
[LOCAL-ENV-OVERRIDES.md](docs/development/env/LOCAL-ENV-OVERRIDES.md).

Each app's variable list stays in that app's `ENV.md`.

### Docker

Local image builds and checks: [docs/QUICKSTART.md](docs/QUICKSTART.md#docker-images).

## Deployment

- [PUBLISH.md](docs/operations/deploy/PUBLISH.md) — staging builds, main promotion, GHCR tags
- [PRODUCTION-RELEASE.md](docs/operations/deploy/PRODUCTION-RELEASE.md) — RTM operator runbook
- [ALPHA-DEPLOYMENT.md](docs/operations/deploy/ALPHA-DEPLOYMENT.md) — Docker Compose alpha host

## Performance Testing

[TOOLS-WEB-PERF.md](tools/web-perf/TOOLS-WEB-PERF.md)

## Documentation

- [Quick Start](docs/QUICKSTART.md) - Teardown, env, seed, watch stack, admin, and mobile
- [Architecture](docs/architecture/ARCHITECTURE.md) - System design and data flow
- [Sending a Lightning boost](docs/v4v/SENDING-BOOSTS.md) - Fund a wallet and connect it
- [V4V MetaBoost + LNURL](docs/v4v/bitcoin/lnd/V4V-METABOOST-LNURL.md) - Value-for-value
  boost flow and local setup
- [Contributing](docs/development/CONTRIBUTING.md) - Development workflow and PR guidelines
- [IDE Setup](docs/development/IDE-SETUP.md) - VS Code configuration and debugging
- [Internationalization](docs/localization/I18N.md) - Catalog layout, locales, and Weblate

## Translations

Podverse uses [Hosted Weblate](https://hosted.weblate.org/projects/podverse/) for translations.
Catalog files live in this repository under `packages/i18n-catalog/`.

## License

AGPL-3.0
