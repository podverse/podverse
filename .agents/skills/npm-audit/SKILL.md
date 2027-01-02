---
name: npm-audit
description: Use when deciding an npm audit finding.
version: 1.0.0
---

# Handling NPM Audit Vulnerabilities

## When to Use This Skill

Use this skill when:

- `npm audit --omit=dev --audit-level=moderate` is failing in the release gate (`scripts/publish/bump-version.sh`)
- You need to investigate why an npm override is not resolving a transitive dependency
- You need to decide between fixing a vulnerability vs. allowlisting it
- A PR proposes changes to `package.json` overrides or audit allowlists

## ⚠️ CRITICAL: Allowlist Consistency Across All Release Scripts

Advisory IDs are passed as the **first argument** to `scripts/lib/check-audit-gate.sh`. An empty string
means **strict** mode (no advisories allowed).

**Keep all call sites in sync** when adding or removing IDs:

- `scripts/publish/bump-version.sh`
- `scripts/publish/sync-develop-to-staging.sh`
- `scripts/publish/sync-staging-to-main.sh`
- `.github/workflows/publish-staging.yml` (validate → Security audit)

Do **not** use raw `npm audit --omit=dev --audit-level=moderate` in publish CI; that bypasses the
allowlist. Always call `scripts/lib/check-audit-gate.sh` with the same ID list.

**Mobile isolation:** `apps/mobile` is outside the root workspace lockfile (own
`apps/mobile/package-lock.json`). Root audit never sees Expo/RN. Do **not** re-add mobile to root
`workspaces` to "fix" mobile advisories for server publish. See
`docs/development/security/NPM-AUDIT-ALLOWLIST.md` and `DOCS-MOBILE-VERSIONING-RELEASE.md`.

Document rationale in `docs/development/security/NPM-AUDIT-ALLOWLIST.md` whenever the allowlist is
non-empty.

## Investigation Process

Run root workspace `npm` commands below inside the Linux `org-sandbox` container (org-shared
`org-agent-sandbox`); do not install root workspace `node_modules` on the macOS host. The
standalone `apps/mobile` install is the only macOS-host exception.

### Step 1: Understand the Vulnerability

```bash
npm audit --omit=dev --json > temp/audit-report.json
node --input-type=module -e "
  import fs from 'fs';
  const audit = JSON.parse(fs.readFileSync('temp/audit-report.json', 'utf8'));
  for (const [pkg, data] of Object.entries(audit.vulnerabilities || {})) {
    if (Array.isArray(data.via)) {
      for (const adv of data.via) {
        if (typeof adv === 'object') {
          console.log(\`\${pkg}: \${adv.severity} - \${adv.title} (Advisory \${adv.source})\`);
          console.log(\`  URL: \${adv.url}\`);
          console.log(\`  Via: \${data.via}\`);
        }
      }
    }
  }
"
```

This shows:

- Affected package name
- Severity level
- Advisory ID (source)
- Direct URL to vulnerability details
- **Via:** The chain of how this vulnerability reaches your code

### Step 2: Trace the Dependency Chain

For each vulnerability, understand the full path:

```bash
npm ls <vulnerable-package> --all
```

Example output for uuid@9.0.1:

```
podverse@5.4.12
└── (transitive)
    └── firebase-admin@13.8.0
        └── @google-cloud/storage@7.19.0
            └── teeny-request@9.0.0
                └── uuid@9.0.1 (vulnerable)
```

### Step 3: Determine Root Cause

**Root cause types:**

1. **Direct dependency outdated**

   - Package in your `package.json` is not at latest
   - **Fix:** `npm upgrade <package>`

2. **Transitive dependency in resolvable chain**

   - Intermediate package has a recent version that upgrades the vulnerable dep
   - **Fix:** Upgrade the intermediate package, then re-audit
   - **Example:** firebase-admin@14.x might pull @google-cloud/storage@8.x which uses teeny-request@11.x

3. **Transitive dependency in constrained chain** (most common)

   - Latest version of intermediate packages still pin the vulnerable dep
   - **Fix:** Evaluate if npm overrides can force a newer version
   - **Check:**
     ```bash
     # In package.json, try an override like:
     "overrides": {
       "uuid": "14.0.0",
       "teeny-request": {
         "uuid": "14.0.0"
       }
     }
     ```
   - **Then:** `npm install` inside Linux `org-sandbox` and re-audit

4. **Nested optional dependency bug** (hardest case)
   - npm's resolver installs optional dependencies into their own node_modules folder
   - Overrides don't cascade into these nested folders in certain cases
   - **Symptom:** `package-lock.json` shows `node_modules/teeny-request/node_modules/uuid@9.0.1` even though you have `"uuid": "14.0.0"` in overrides
   - **Fix:** Either upgrade the parent package OR allowlist the advisory

### Step 4: Decide Fix vs. Allowlist

**Fix if:**

- Direct dependency upgrade resolves it
- A recent major version of an intermediate package resolves it

- npm overrides can successfully force the resolution (verify in `package-lock.json`)
- The vulnerability is directly exploitable in Podverse's usage

**Allowlist if:**

- Latest mainstream versions of all upstream packages still carry the vulnerability
- Fixing requires downgrading other critical packages (causes regressions)
- The vulnerability is transitive-only and low-risk in Podverse's deployment model
- A clear path exists to remove the allowlist when upstream packages release fixes

### Step 5: Document the Rationale

If allowlisting, always document **why** in `docs/development/security/NPM-AUDIT-ALLOWLIST.md`:

```markdown
### Advisory XXXXX: <vulnerability name>

**Affected chain:** pkg1 → pkg2 → pkg3 → vulnerable-pkg

**Why it's allowlisted:**
- Latest pkg3@X.Y still pins vulnerable-pkg@<14
- Downgrading pkg1 causes regressions (list them)
- Replacing pkg1 would require major refactor (explain scope)

**Risk level:** Transitive-only; not directly exploitable because [reason].

### When to revisit:
- When pkg1 releases X+1.0.0 with upgraded dependencies
- When pkg3 releases Y+1.0.0 that drops the vulnerable dep
```

Then pass the same comma-separated IDs from **each** publish script that invokes `check-audit-gate.sh`,
for example:

```bash
"$SCRIPT_DIR/../lib/check-audit-gate.sh" "" "release"
```

### Step 6: Record override history and revisit criteria

Keep current pins and allowlist rationale in `docs/development/security/NPM-AUDIT-ALLOWLIST.md`.
Record every override added, removed, restored, or kept after a failed trial in
`org-shared/docs/NPM-OVERRIDE-HISTORY.md` with the repository, dependency chain, advisory
or failure, verification performed, unverified checks, and the condition to revisit. Keep
old entries after a pin is removed so the next sweep does not repeat a failed removal.

## Common Patterns

### Pattern: Nested next installs ignore flat overrides

**Symptom:** Root override pins `postcss@8.5.23` / `sharp@0.35.3`, but
`node_modules/next/node_modules/{postcss,sharp}` stay at Next's older pins after a normal
`npm install`.

**Fix:** Declare the patched versions as **root `dependencies`**, reference them with `$postcss` /
`$sharp` in `overrides` (including under `"next": { ... }`), then **regenerate the lockfile** inside
the Linux `org-sandbox` container (`make sandbox_exec CMD="rm -f package-lock.json && npm install"`).
`./scripts/development/update-lockfile-linux.sh` is retained only for release/sync/bump scripts
that call it internally, not normal dependency changes. Incremental installs often leave nested
paths stale.

### Pattern: npm audit fix --force Causes Regressions

**Symptom:** Running `npm audit fix --force` downgrades critical packages like firebase-admin@10.1.0.

**Why:** `--force` prioritizes clearing vulnerabilities over semver compatibility.

**Solution:** **Never use `--force` in monorepos.** Instead, carefully upgrade intermediate packages one at a time and check side effects.

## Checklist Before Committing

- [ ] Investigation documented: vulnerability chain traced and root cause identified
- [ ] Attempted a fix: either package upgrade or npm override tested in package-lock.json
- [ ] Verified no regression: `npm run build:packages && npm run build` succeeds
- [ ] If allowlisting: documented rationale in `docs/development/security/NPM-AUDIT-ALLOWLIST.md`
- [ ] If allowlisting: passed the same advisory IDs to all publish scripts **and**
      `publish-staging.yml` that call `check-audit-gate.sh`
- [ ] If overrides changed: updated `org-shared/docs/NPM-OVERRIDE-HISTORY.md` with the
      decision, verification, open checks, and revisit trigger

## See Also

- `docs/development/security/NPM-AUDIT-ALLOWLIST.md` — Allowlist policy and current pins
- [org-shared NPM override history](/org-shared/docs/NPM-OVERRIDE-HISTORY.md) — Shared override
  decisions and revisit triggers
- `scripts/lib/check-audit-gate.sh` — Shared moderate+ audit gate
- `scripts/publish/bump-version.sh` — Release audit invocation
