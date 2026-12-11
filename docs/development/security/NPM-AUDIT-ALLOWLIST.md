# NPM Audit Allowlist

## Overview

Release and promote scripts call [scripts/lib/check-audit-gate.sh](/scripts/lib/check-audit-gate.sh),
which fails on **moderate and higher** npm audit findings unless an advisory ID allowlist is passed.

**Current state:** The allowlist is **empty** (strict). Root `package.json` holds the patched
pins: direct `dependencies` plus `overrides` that `$`-reference them, so nested installs
(including `next` optional dependencies) resolve to those releases. Read the versions in
`package.json`. This page records why the pins exist.

- `postcss`, including the nested `next` copy: PostCSS XSS / `sourceMappingURL`
- `sharp`, including the nested `next` copy: libvips via nested Next `sharp`
- `uuid`: direct UUID use. The Firebase / Google Cloud chain is under Previously Allowlisted.
- `fast-xml-parser`: DOCTYPE entity expansion
- `brace-expansion`: unbounded expansion
- `follow-redirects`: cross-realm `sensitiveHeaders`
- `glob`, including the nested `rimraf` copy: AbortSignal walk continues after cancel
- `minimatch`: glob-parts amplification
- `joi` on `apps/api`, `apps/management-api`, and `packages/helpers-validation`:
  `email({ multiple: true })` split. Those are direct dependencies, not root `overrides`.
- `websocket-driver`: fragmented-frame memory exhaustion via `faye-websocket`

After an override change, refresh `package-lock.json` as
[LOCKFILE-LINUX.md](/docs/development/tooling/LOCKFILE-LINUX.md) describes.

### Mobile isolation

`apps/mobile` is **outside** the root npm workspace. It has its own [`apps/mobile/package-lock.json`](/apps/mobile/package-lock.json)
and [`apps/mobile/.npmrc`](/apps/mobile/.npmrc). Root `npm ci` / server publish audit never install or
audit Expo / React Native. Mobile shares marketing version `X.Y.Z` via `bump-version.sh` but has a
**separate store release track**. See
[DOCS-MOBILE-VERSIONING-RELEASE.md](/docs/proposals/mobile/initial-decisions/DOCS-MOBILE-VERSIONING-RELEASE.md)
and **mobile-expo-monorepo** skill.

Mobile pins **`@xmldom/xmldom@0.8.15`** in its own overrides: older
`@expo/plist` call paths can invoke `DOMParser.parseFromString(xml)` without a mimeType, which throws
on xmldom **0.9.x** (`mimeType "undefined" is not valid`) and breaks `expo run:ios --device` usbmux
listing.

Mobile's remaining audit findings are in Expo CLI, Metro, prebuild, and development-client tooling;
they are not included in the shipped application bundle. The Expo SDK dependency set requires
coordinated SDK upgrades to replace those packages.

The root **`ip-address`** override is kept because **express-rate-limit** declares a dependency on
`^10.2.0`. The override pins the hoisted package to a release that includes the SSRF classification
fixes, the cross-family subnet check, and the bounded address-parse diagnostic.

The root **`websocket-driver`** override pins the package `faye-websocket` installs for
**`@firebase/database`**. `faye-websocket@0.11.4` accepts `websocket-driver@>=0.5.1`, which resolved
to `0.8.0`. Releases before `0.8.2` are in the high memory-exhaustion advisories. `0.8.3` includes
those fixes and the later `maxLength` caps.

### Remaining root audit finding

`npm audit --omit=dev` reports `css-what` 6.2.2. Those three advisories are the active allowlist
below. A full `npm audit` (devDependencies included) still reports `cross-spawn` `7.0.0` to
`7.0.6` ([GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), advisory
**1250823**) through `eslint` and `execa`. That advisory is command injection when spawning
batch files on Windows. The publish gate omits devDependencies, so this does not block staging
or main promotion.

## Active allowlist

`1252497,1252498,1252499`

Call sites pass that list to `check-audit-gate.sh`. Remove it before production launch
([v4-to-v5 production launch](/docs/proposals/v4-to-v5-migration/12-production-launch-and-grace-period.md)).
The later choice is in
[.llm/plans/active/transcriptator-css-what.md](/.llm/plans/active/transcriptator-css-what.md).

### Advisories 1252497, 1252498, 1252499: `css-what` before 8.1.0

**Affected chain:** `transcriptator@1.1.4` → `node-html-parser@6.1.13` → `css-select@5.2.2` →
`css-what@6.2.2`

| npm source  | GitHub advisory                                                          | What it is                                                        |
| ----------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| **1252497** | [GHSA-9j36-46c5-8qff](https://github.com/advisories/GHSA-9j36-46c5-8qff) | Serializing a deeply nested selector tree exhausts the call stack |
| **1252498** | [GHSA-2xp8-p559-r942](https://github.com/advisories/GHSA-2xp8-p559-r942) | Parsing a deeply nested selector overflows the call stack         |
| **1252499** | [GHSA-4x64-245j-54h4](https://github.com/advisories/GHSA-4x64-245j-54h4) | A selector can escape its scope and be written back out           |

npm rates each one moderate (CVSS 5.3). The fixed release is `css-what` 8.1.0. `css-select` 5,
which `node-html-parser` still depends on, accepts `css-what` `^6.1.0` only.

**Why it's allowlisted:** Transcript HTML is read by tag name (`cite`, `time`, `p`). That path
does not pass transcript text as a CSS selector. No in-range lockfile bump reaches 8.1.0.
Forcing `css-what` 8 under `css-select` 5 is an override this hold does not add.

**Risk level:** The selector parser is installed because it is a dependency. Podverse transcript
parsing does not call it with listener-supplied selectors.

**When to revisit:** Before production launch, the allowlist is empty. Sooner, when
Transcriptator publishes a release that drops this chain, or when Podverse forks that library
and publishes its own. Either way, delete these three IDs from every call site and from this
section. `apps/mobile` has its own lockfile; check that tree in the same change.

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

Also update [.cursor/skills/npm-audit/SKILL.md](/.cursor/skills/npm-audit/SKILL.md) examples.

## Previously Allowlisted (resolved)

These were allowlisted until overrides and dependency layout cleared `npm audit --omit=dev`:

| Advisory    | Topic                      | Former chain (summary)                                                          |
| ----------- | -------------------------- | ------------------------------------------------------------------------------- |
| **1117015** | `postcss` XSS (`</style>`) | `next` nested `postcss@8.4.31`; cleared via root `postcss@8.5.23` + `$postcss`  |
| **1113977** | `uuid` \< 14.0.0 (High)    | firebase-admin / Google Cloud stack → older `uuid`                              |
| **1116970** | `@tootallnate/once` (High) | Old proxy-agent chain (lifted via `http-proxy-agent` override on teeny-request) |
| **1113715** | `ajv` ReDoS (`$data`)      | Was under `expo-dev-launcher`; resolved by moving mobile off the root lockfile  |

The `teeny-request` pin of `http-proxy-agent` 7.0.2 is gone. `teeny-request` is not in the
lockfile, and `@apimatic/proxy` still resolves `http-proxy-agent` 7.0.2. Renovate stays below
8 because 8 and later are ESM-only.

## References

- npm docs: [Dependency overrides](https://docs.npmjs.com/cli/v10/configuring-npm/package-json#overrides)
- npm docs: [Optional dependencies](https://docs.npmjs.com/cli/v10/using-npm/configuring-npm/package-json#optionaldependencies)
- Mobile vs server publish:
  [DOCS-MOBILE-VERSIONING-RELEASE.md](/docs/proposals/mobile/initial-decisions/DOCS-MOBILE-VERSIONING-RELEASE.md)
