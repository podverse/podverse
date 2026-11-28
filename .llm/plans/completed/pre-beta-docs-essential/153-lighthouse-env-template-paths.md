**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Lighthouse env catalog: committed template paths

Keep `tools/web-perf/lighthouse/docker/env/ENV.md`. It is the short page for the three Lighthouse Docker env files in that directory. Do not add a variable list. Do not delete the page.

`## Source of Truth` points the message-queue and key-value files at `infra/config/local/mq.env` and `infra/config/local/keyvaldb.env`. `infra/config/local/` is gitignored, so those paths are not in a clone. The committed templates are `infra/config/env-templates/mq.env.example` and `infra/config/env-templates/keyvaldb.env.example`. The database line already names `infra/config/env-templates/db.env.example`. Point the other two lines at the same template directory.

## Rows

R2, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- tools/web-perf/lighthouse/docker/env/ENV.md

## Tests

none

## Release scratchpad

none

## Issue

none

## Moves

none. The page stays at `tools/web-perf/lighthouse/docker/env/ENV.md`.

## Edit

In `## Source of Truth`, replace these two lines only:

```markdown
- Message queue: `infra/config/local/mq.env`
- Key-value DB: `infra/config/local/keyvaldb.env`
```

with:

```markdown
- Message queue: `infra/config/env-templates/mq.env.example`
- Key-value DB: `infra/config/env-templates/keyvaldb.env.example`
```

Leave the database line, the intro, and `## Notes`.

## Leave unchanged

Do not edit the three `.env` files in that directory. Do not edit `tools/web-perf/lighthouse/TOOLS-WEB-PERF-LIGHTHOUSE.md` (area U). Do not edit `.cursor/skills/lighthouse-docker-sync/SKILL.md`. Do not edit `docs/development/env/LOCAL-ENV-OVERRIDES.md`.

Do not open a GitHub issue. Do not change product code.
