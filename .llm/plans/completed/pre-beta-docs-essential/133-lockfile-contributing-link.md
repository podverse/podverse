**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/development/tooling/LOCKFILE-LINUX.md`

## Tests

none

## Release scratchpad

none

## Issue

none

## Moves

none. Same path.

## Leave these owned files alone

- `docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-BUILD-ORDER.md`
- `docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-IMPORT-SPECIFIERS.md`
- `docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-NEXT-BUILD-WARNINGS.md`
- `docs/development/tooling/CURSOR-NIX-WITH-ENV.md`
- `docs/development/security/NPM-AUDIT-ALLOWLIST.md`
- `docs/development/OPENAPI-PR-CHECKLIST.md`
- `docs/development/API-CLIENT-BOUNDARIES.md`

Do not edit `docs/development/CONTRIBUTING.md`. Area V owns it. This plan only repairs the link that points at it.

## What to change

`docs/development/tooling/LOCKFILE-LINUX.md` is the short path for refreshing `package-lock.json` under Linux. Leave the procedure, the troubleshooting, and the AGENTS.md link as they are. Do not rewrap the long paragraphs.

In `## See also`, the Contributing link is broken. From this file, `CONTRIBUTING.md` resolves to `docs/development/tooling/CONTRIBUTING.md`, and that file does not exist. The page is `docs/development/CONTRIBUTING.md`.

Replace:

```markdown
- [Contributing](CONTRIBUTING.md) – General workflow and PR guidelines
```

with:

```markdown
- [Contributing](../CONTRIBUTING.md) – General workflow and PR guidelines
```

Same-subtree relative link, under `docs/`. Change nothing else in the file.
