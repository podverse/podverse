# NPM Audit Allowlist

## Overview

Release and promote scripts call [scripts/lib/check-audit-gate.sh](/scripts/lib/check-audit-gate.sh),
which fails on **moderate and higher** npm audit findings unless an advisory ID allowlist is passed.

**Current state:** The allowlist is **empty** (strict). Root `package.json` keeps the
`minimatch` override, with a `$minimatch` companion pin, because `nodemon` and
`readdir-glob` still declare `minimatch@^10`, and pins `parse5` to `8.1.1` so
`transcriptator@1.1.5` uses the patched release. Read the versions in `package.json`.
This page records why those pins exist.

- `minimatch`: glob-parts amplification. `10.2.6` is still in the advisory range that
  `11.0.1` patched.
- `parse5`: `transcriptator@1.1.5` still declares `parse5@^7.3.0`; advisory `1253787` is
  fixed in `8.1.1`, which `jsdom` already uses.
- `joi` on `apps/api`, `apps/management-api`, and `packages/helpers-validation`:
  `email({ multiple: true })` split. Those are direct dependencies, not root `overrides`.

After an override change, refresh `package-lock.json` as
[LOCKFILE-LINUX.md](/docs/development/tooling/LOCKFILE-LINUX.md) describes.

### Mobile isolation

`apps/mobile` is **outside** the root npm workspace. It has its own [`apps/mobile/package-lock.json`](/apps/mobile/package-lock.json)
and [`apps/mobile/.npmrc`](/apps/mobile/.npmrc). Root `npm ci` / server publish audit never install or
audit Expo / React Native. Mobile shares marketing version `X.Y.Z` via `bump-version.sh` but has a
**separate store release track**. See
[DOCS-MOBILE-VERSIONING-RELEASE.md](/docs/proposals/mobile/initial-decisions/DOCS-MOBILE-VERSIONING-RELEASE.md)
and **mobile-expo-monorepo** skill.

`@expo/plist` still calls `DOMParser.parseFromString(xml)` without a mimeType, which throws
on xmldom **0.9.x**. `@expo/plist` declares `@xmldom/xmldom@^0.8.15`, so the mobile tree
resolves `0.8.15` for that call path without an override. `plist` may still nest `0.9.x`.

Mobile's remaining audit findings are in Expo CLI, Metro, prebuild, and development-client tooling;
they are not included in the shipped application bundle. The Expo SDK dependency set requires
coordinated SDK upgrades to replace those packages.

## Active allowlist

None. Call sites pass an empty string to `check-audit-gate.sh`.

`apps/mobile` is outside that gate. After `transcriptator@1.1.5`, its remaining `css-what@6.2.2`
comes from `react-native-svg` → `css-select@5`, which accepts `css-what` `^6.1.0` only. That
chain is not on the server publish surface.

## When to Add an Allowlist Entry

Use allowlisting only when:

- No safe upgrade path exists without regressions, **and**
- The finding is on the **server publish surface** (root lockfile — not `apps/mobile`), **and**
- The finding is documented here with chain, rationale, risk, and revisit triggers.

Pass comma-separated npm advisory `source` IDs as the first argument to `check-audit-gate.sh` in:

- [scripts/publish/bump-version.sh](/scripts/publish/bump-version.sh)
- [scripts/publish/sync-develop-to-staging.sh](/scripts/publish/sync-develop-to-staging.sh)
- [scripts/publish/sync-staging-to-main.sh](/scripts/publish/sync-staging-to-main.sh)
- [.github/workflows/publish-staging.yml](/.github/workflows/publish-staging.yml) (validate → Security audit)

Keep those call sites **in sync**. Do **not** use raw `npm audit --audit-level=moderate` in publish
CI — it ignores the allowlist and fails on documented transitive findings.

Also update [.agents/skills/npm-audit/SKILL.md](/.agents/skills/npm-audit/SKILL.md) examples.

## Previously Allowlisted (resolved)

These were allowlisted until overrides and dependency layout cleared `npm audit --omit=dev`:

| Advisory                      | Topic                      | Former chain (summary)                                                                                           |
| ----------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **1252497, 1252498, 1252499** | `css-what` before 8.1.0    | `transcriptator@1.1.4` → `node-html-parser` → `css-select` → `css-what@6.2.2`; cleared by `transcriptator@1.1.5` |
| **1117015**                   | `postcss` XSS (`</style>`) | `next` nested `postcss@8.4.31`; cleared via root `postcss@8.5.23` + `$postcss`                                   |
| **1113977**                   | `uuid` \< 14.0.0 (High)    | firebase-admin / Google Cloud stack → older `uuid`                                                               |
| **1116970**                   | `@tootallnate/once` (High) | Old proxy-agent chain (lifted via `http-proxy-agent` override on teeny-request)                                  |
| **1113715**                   | `ajv` ReDoS (`$data`)      | Was under `expo-dev-launcher`; resolved by moving mobile off the root lockfile                                   |

The `teeny-request` pin of `http-proxy-agent` 7.0.2 is gone. `teeny-request` is not in the
lockfile, and `@apimatic/proxy` still resolves `http-proxy-agent` 7.0.2. Renovate stays below
8 because 8 and later are ESM-only.

## Override history

Read [NPM override history](/org-shared/docs/NPM-OVERRIDE-HISTORY.md) before adding,
removing, or restoring an override. Record every override decision there with the
repository, dependency chain, advisory or failure, verification performed, unverified
checks, and the condition to revisit. Keep current pins in this file; keep past decisions,
removals, and reversions in the shared history.

## References

- npm docs: [Dependency overrides](https://docs.npmjs.com/cli/v10/configuring-npm/package-json#overrides)
- npm docs: [Optional dependencies](https://docs.npmjs.com/cli/v10/using-npm/configuring-npm/package-json#optionaldependencies)
- Mobile vs server publish:
  [DOCS-MOBILE-VERSIONING-RELEASE.md](/docs/proposals/mobile/initial-decisions/DOCS-MOBILE-VERSIONING-RELEASE.md)
