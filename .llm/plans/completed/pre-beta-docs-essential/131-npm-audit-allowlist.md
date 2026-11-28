**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/development/security/NPM-AUDIT-ALLOWLIST.md`

## Tests

none

## Release scratchpad

none

## Issue

none

## Moves

none. Same path. Inbound links stay. Call-site comments in `scripts/publish/sync-staging-to-main.sh`, `.github/workflows/publish-staging.yml`, and `.cursor/skills/npm-audit/SKILL.md` name this file. Do not edit them.

## Leave these owned files alone

- `docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-BUILD-ORDER.md`
- `docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-IMPORT-SPECIFIERS.md`
- `docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-NEXT-BUILD-WARNINGS.md`
- `docs/development/tooling/LOCKFILE-LINUX.md`
- `docs/development/tooling/CURSOR-NIX-WITH-ENV.md`
- `docs/development/OPENAPI-PR-CHECKLIST.md`
- `docs/development/API-CLIENT-BOUNDARIES.md`

Do not edit `docs/development/DEVELOPMENT.md`, `README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `.cursor/`, `docs/proposals/`, or `package.json`.

## What is wrong with the page

The page is the short path for the publish audit gate. Keep that job.

The Overview version table copies root `package.json` and is already behind it: the page says `postcss` `8.5.23`, `sharp` `0.35.3`, and `minimatch` `11.0.8`. Root `package.json` has `postcss` `8.5.33`, `sharp` `0.35.5`, and `minimatch` `11.0.9`. The table also lists `joi` under "Override (via root dep + `$`)", and `joi` is not a root override. It is a direct dependency of `apps/api`, `apps/management-api`, and `packages/helpers-validation` at `^18.3.2`.

The lockfile paragraph tells the reader to delete `package-lock.json` and run `npm install` on the host. [LOCKFILE-LINUX.md](/docs/development/tooling/LOCKFILE-LINUX.md) is the short path for refreshing the lockfile, and that script does not rewrite host `node_modules`.

The sentence "The React Navigation `nanoid` resolution is patched independently at `3.3.18`" does not match `apps/mobile/package.json`. Mobile `overrides` are `expo`, `react-native`, and `@xmldom/xmldom` `0.8.10` only.

## Edits

Keep every section from `## Remaining root audit finding` through `## References`, including the braces advisory, the empty allowlist, the call-site list, the Previously Allowlisted table (those version numbers are history of how an advisory was cleared), and the reference links. Do not rewrap those sections.

Replace everything above `## Remaining root audit finding` with:

````markdown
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

After an override change, refresh `package-lock.json` as
[LOCKFILE-LINUX.md](/docs/development/tooling/LOCKFILE-LINUX.md) describes.

### Mobile isolation

`apps/mobile` is **outside** the root npm workspace. It has its own [`apps/mobile/package-lock.json`](/apps/mobile/package-lock.json)
and [`apps/mobile/.npmrc`](/apps/mobile/.npmrc). Root `npm ci` / server publish audit never install or
audit Expo / React Native. Mobile shares marketing version `X.Y.Z` via `bump-version.sh` but has a
**separate store release track**. See
[DOCS-MOBILE-VERSIONING-RELEASE.md](/docs/proposals/mobile/initial-decisions/DOCS-MOBILE-VERSIONING-RELEASE.md)
and **mobile-expo-monorepo** skill.

Mobile pins **`@xmldom/xmldom@0.8.10`** in its own overrides: older
`@expo/plist` call paths can invoke `DOMParser.parseFromString(xml)` without a mimeType, which throws
on xmldom **0.9.x** (`mimeType "undefined" is not valid`) and breaks `expo run:ios --device` usbmux
listing.

Mobile's remaining audit findings are in Expo CLI, Metro, prebuild, and development-client tooling;
they are not included in the shipped application bundle. The Expo SDK dependency set requires
coordinated SDK upgrades to replace those packages.

The root **`ip-address`** override is kept because **express-rate-limit** declares a dependency on
`^10.2.0`. The override pins the hoisted package to a release that includes the SSRF classification
fixes, the cross-family subnet check, and the bounded address-parse diagnostic.
````

Do not add pins the current page does not already discuss (`esbuild`, `axios`, `@google-cloud/storage`). Do not put version numbers back into the Overview list. Do not edit `.cursor/skills/npm-audit/SKILL.md`. Its example still says `postcss@8.5.23` / `sharp@0.35.3`. That skill is agent guidance, and this set does not rewrite it. The URL of this page is unchanged, so no skill edit is required.
