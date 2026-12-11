# Transcriptator css-what hold

The publish gate currently allows three moderate `css-what` advisories so alpha and staging can move. This file is the reminder to remove that allowance. The choice of how is later.

## Issue

No open Podverse issue covers this. File one when the option below is chosen.

## What is allowed today

npm sources `1252497`, `1252498`, and `1252499`. Each is moderate (CVSS 5.3). The fixed `css-what` release is 8.1.0.

| npm source | GitHub advisory | What it is |
| --- | --- | --- |
| 1252497 | GHSA-9j36-46c5-8qff | Serializing a deeply nested selector tree exhausts the call stack |
| 1252498 | GHSA-2xp8-p559-r942 | Parsing a deeply nested selector overflows the call stack |
| 1252499 | GHSA-4x64-245j-54h4 | A selector can escape its scope and be written back out |

Chain: `transcriptator@1.1.4` → `node-html-parser@6.1.13` → `css-select@5.2.2` → `css-what@6.2.2`.

`css-select` 5 accepts `css-what` `^6.1.0` only, so a lockfile bump cannot reach 8.1.0. Transcript HTML is read by tag name (`cite`, `time`, `p`). That path does not pass transcript text as a CSS selector.

The IDs are passed from `scripts/publish/bump-version.sh`, `scripts/publish/sync-develop-to-staging.sh`, `scripts/publish/sync-staging-to-main.sh`, and `.github/workflows/publish-staging.yml`. The write-up is `docs/development/security/NPM-AUDIT-ALLOWLIST.md`.

`apps/mobile` has its own lockfile. The root gate does not scan it. When this hold is cleared, check that tree in the same change.

## Remove the allowance before production

[12 — Production launch](/docs/proposals/v4-to-v5-migration/12-production-launch-and-grace-period.md) step 6: the allowlist is empty before launch. These three IDs are gone from the publish scripts, the staging workflow, and `NPM-AUDIT-ALLOWLIST.md`.

## Options

Decide later. Either one is enough.

1. **Upstream release.** Steven publishes a Transcriptator version that no longer depends on `node-html-parser`, `css-select`, or `css-what`. Podverse takes that version. Then delete the three IDs.

2. **Our own package.** Fork Transcriptator, replace the HTML walk with a small reader for `cite`, `time`, and `p`, and publish that package. Point Podverse at it until upstream catches up, or keep it. Then delete the three IDs.

Do not force `css-what` 8 onto `css-select` 5 with an override.
