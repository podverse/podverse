**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/operations/database/LINEAR-MIGRATIONS.md` (replace the `## Operating model` section only)

## Tests

none

## Release scratchpad

none

## Issue

none

`00-REQUEST.md` says this set does not get an issue. No product bug to file. Two app files share the `0023_` prefix (`0023_person.sql` and `0023_playlist_tag.sql`). `scripts/database/validate-linear-migrations.sh` orders by full filename and rejects a prefix only when it sorts before the previous one, so equal prefixes apply. Leave that as it is.

## Task

`DB-MIGRATIONS.md` is the short path for creating, validating, and running migrations, including first deploy and the manual migrate CronJobs. `LINEAR-MIGRATIONS.md` is the short path for the `0004` / `0005` baseline contract, the pre-release squash, and greenfield SQL. Keep both files. Keep both paths.

The `## Operating model` section of `LINEAR-MIGRATIONS.md` (the three bullets under that heading, through the end of the file) restates the first-run section of `DB-MIGRATIONS.md`, including the sentence that this model has no existing-database onboarding flow. Replace that section with a pointer plus the one fact the runbook does not state: a later run skips a file whose checksum is already in `linear_migration_history`.

Edit only `LINEAR-MIGRATIONS.md`, and only that section. Leave every heading above `## Operating model` unchanged, including canonical directories, generated baselines, pre-release squash, wiping databases, history metadata, seeding, and greenfield-only SQL. Those sections are the short path for those tasks.

Leave these files unchanged:

- `docs/operations/database/DB-MIGRATIONS.md`
- `docs/operations/database/DB-USERS.md` (already the short path for the eight roles and the bootstrap grant split)
- `docs/operations/database/MANAGEMENT-DATABASE-CONSOLE.md`
- `docs/operations/database/MANAGEMENT-DATABASE-CONSOLE-ROLLOUT.md` (plan 20 owns that pair)

Leave `docs/operations/DOCS-OPERATIONS.md`, `README.md`, `AGENTS.md`, `.cursor/`, and `docs/proposals/` unchanged.

## Replacement

Replace from the `## Operating model` heading through the end of the file with:

```markdown
## Operating model

First deploy, the PostSync bootstrap job, and the manual migrate CronJobs are in
[DB-MIGRATIONS.md](DB-MIGRATIONS.md). A later deploy runs those migrate jobs again. A file whose
checksum is already in `linear_migration_history` is skipped.
```

The link stays a same-directory relative link. `DB-MIGRATIONS.md` already links to `LINEAR-MIGRATIONS.md` for the `0004` / `0005` baselines. Leave those links as they are.

Wrap the new prose to 100 characters per `.cursor/rules/markdown-formatting.mdc`. Change nothing else in the file: no rewrap of the squash section, no new headings, no moved procedures.

## Path change for later prompts

none. `docs/operations/database/LINEAR-MIGRATIONS.md` and `docs/operations/database/DB-MIGRATIONS.md` keep their paths. Inbound links in `AGENTS.md`, `.cursor/skills/orm/SKILL.md`, `.cursor/skills/linear-sql-greenfield-only/SKILL.md`, `.cursor/skills/k8s/SKILL.md`, `.cursor/rules/linear-baseline-0004.mdc`, and `scripts/database/generate-linear-baseline.sh` stay valid.
