**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Faker doc links

The pages under `tools/qa/docs/faker/` stay. They are the generator spec, and the repo still edits them when the schema changes (stats pages removed 2026-10-24; `has_podcast_index_value` removed from the channel pages 2026-11-23). `00-index.md` is the file list. Do not delete, merge, move, or shorten any page. Do not retarget `podverse-qa` or `podverse-orm` strings except the two documentation paths named below. Do not create `.cursor/rules/faker-migrations.mdc`. Do not edit `tools/qa/TOOLS-QA.md`, `tools/qa/src/`, or any file outside this directory.

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- tools/qa/docs/faker/01-architecture.md
- tools/qa/docs/faker/08-llm-skills.md

## Issue

none

## Tests

none

## Release scratchpad

none

## Path ledger

No file is moved, merged, or deleted.

Links that name a page which is not in the tree, and the pages the edited text will name:

- `tools/qa/docs/faker/02-media-server.md` → `02a-media-server-core.md` through `02e-media-rss-chapters-transcripts.md`
- `tools/qa/docs/faker/04-account-generators.md` → `04a-account-core.md` through `04e-account-devices-purchases.md`
- `tools/qa/docs/faker/05-feed-channel-generators.md` → `05a-feed-core.md` through `05e-channel-value-podroll.md`
- `tools/qa/docs/faker/06-item-generators.md` → `06a-item-core.md` through `06g-live-item.md`
- `podverse-qa/docs/faker/` (checklist item in `08-llm-skills.md`) → `tools/qa/docs/faker/`
- `podverse-qa/docs/faker/05-feed-channel-generators.md` (example step in `08-llm-skills.md`) → `tools/qa/docs/faker/05b-channel-core.md` through `tools/qa/docs/faker/05e-channel-value-podroll.md`

Nothing outside `tools/qa/docs/faker/` links at these pages. Confirmed by search. Area V has no URL to replace for this tree.

## Edit `01-architecture.md`

Anchor: heading `## Next Steps` at the end of the file.

Replace that heading and its list with:

```markdown
## Next Steps

See the following documentation files for detailed implementation:

- [02a-media-server-core.md](./02a-media-server-core.md) through [02e-media-rss-chapters-transcripts.md](./02e-media-rss-chapters-transcripts.md) - Media server implementation
- [03-lookup-tables.md](./03-lookup-tables.md) - Lookup table reference
- [04a-account-core.md](./04a-account-core.md) through [04e-account-devices-purchases.md](./04e-account-devices-purchases.md) - Account generation
- [05a-feed-core.md](./05a-feed-core.md) through [05e-channel-value-podroll.md](./05e-channel-value-podroll.md) - Feed and channel generation
- [06a-item-core.md](./06a-item-core.md) through [06g-live-item.md](./06g-live-item.md) - Item generation
- [07a-clips.md](./07a-clips.md) through [07f-misc.md](./07f-misc.md) - User content generation
- [08-llm-skills.md](./08-llm-skills.md) - LLM integration skills
```

Leave every other section of `01-architecture.md` as it is, including the `podverse-qa/` directory tree and the `podverse-orm` dependency sample.

## Edit `08-llm-skills.md`

Two string replacements. Leave every other `podverse-qa` and `podverse-orm` path in the file.

1. Checklist item under `## Checklist for Entity Changes`:

`Documentation in `podverse-qa/docs/faker/` is updated`

becomes

`Documentation in `tools/qa/docs/faker/` is updated`

2. Step 4 under `## Example: Adding a New Entity`:

`Update docs: `podverse-qa/docs/faker/05-feed-channel-generators.md``

becomes

`Update docs: `tools/qa/docs/faker/05b-channel-core.md` through `tools/qa/docs/faker/05e-channel-value-podroll.md``

The example adds a channel entity. Feed generation stays on `05a-feed-core.md`. Channel generation is `05b` through `05e`.

## Check

Every `](./…)` link under `tools/qa/docs/faker/` must name a file in that directory. Do not add a page, and do not edit `00-index.md`.
