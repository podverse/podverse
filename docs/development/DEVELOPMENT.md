# Development Docs Index

Use this page as a quick map for development documentation.

## Core

- [CONTRIBUTING.md](./CONTRIBUTING.md)
- [IDE-SETUP.md](./IDE-SETUP.md)
- [QUICKSTART.md](/docs/QUICKSTART.md) — teardown, env, seed, watch stack, admin, mobile
- [API-CLIENT-BOUNDARIES.md](./API-CLIENT-BOUNDARIES.md)

## Coding agent sandbox

Coding agents run inside `org-sandbox` containers. See
[AGENT-SANDBOX.md](/org-shared/docs/AGENT-SANDBOX.md) and
[org-shared/sandbox/README.md](/org-shared/sandbox/README.md).

## White-label / rebranding

- [REBRANDING-CDN.md](./REBRANDING-CDN.md) — bundled asset checklist (filenames, dimensions), then CDN-hosted icons, manifest, and `NEXT_PUBLIC_*` env map

## Topic folders

- [k8s](./k8s/)
- [env](./env/)
- [mobile](./mobile/) — includes [chip-tap narrative](./mobile/MOBILE-CHIP-TAP.md), [iOS chip-switch and cover thumbnails](./mobile/MOBILE-IOS-CHIP-SWITCH.md), and [perf baselines](./mobile/MOBILE-PERF-BASELINES.md) (measured chip-switch and scroll numbers; read before running a capture)
- [PUBLISH.md](/docs/operations/deploy/PUBLISH.md) — staging builds, main promotion, GHCR tags
- [security](./security/)
- [tooling](./tooling/) — includes [Next build FD warnings](./tooling/DOCS-DEVELOPMENT-TOOLING-NEXT-BUILD-WARNINGS.md) (Node 24 + Turbopack)
- [llm](./llm/)
