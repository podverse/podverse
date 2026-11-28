**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Issue

none

Docs only. Behavior stays the same. Do not open an issue.

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- docs/image-shrinking/SERVICE.md
- docs/image-shrinking/CACHE-RECHECK.md
- docs/image-shrinking/ARCHITECTURE/02-CACHE-RECHECK.md
- docs/image-shrinking/ARCHITECTURE/01-FLOW.md
- docs/image-shrinking/ARCHITECTURE/03-DELETION-ORPHANS.md

## Tests

none

No product, API, web, or mobile behavior change. Do not add tests.

## Release scratchpad

none

## Leave unchanged

- `docs/image-shrinking/BUCKET-PROVIDERS.md` — short path for choosing a bucket and for a public-read `403`. Do not shorten it and do not move it.
- `docs/image-shrinking/TESTING.md` — plan 91.
- `README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `docs/operations/DOCS-OPERATIONS.md`, `.cursor/`, `docs/proposals/`, and every `ENV.md`. Inbound links in those files are area V. This plan only edits the files under `## Files`.

`docs/image-shrinking/BUCKET-PROVIDERS.md` is linked from `apps/workers/ENV.md`, `apps/management-api/ENV.md`, `infra/k8s/INFRA-K8S.md`, `infra/k8s/scripts/secret-generators/INFRA-K8S-SCRIPTS-SECRET-GENERATORS.md`, and comments in `apps/workers/src/lib/startup/validation.ts` and `apps/management-api/src/lib/startup/validation.ts`. Those links stay valid because this path does not change.

## Moves

- `docs/image-shrinking/ARCHITECTURE/01-FLOW.md` → deleted. The flow, CDN key, and triggers are already in `docs/image-shrinking/SERVICE.md` (`## End-to-End Flow`, `## CDN Key Format`, `## MQ Hints`). Keep the code paths listed below. Do not copy the example key; its hash is not a SHA-256 digest.
- `docs/image-shrinking/ARCHITECTURE/03-DELETION-ORPHANS.md` → deleted. Orphan criteria, source prune, and full reset are already in `SERVICE.md` under `## Cleanup Behavior Details`, and they name `.jpg` and `.webp`. Copy only the channel/item delete paragraph below. Do not copy the claim that `apps/workers/src/types/imageStorage.ts` has no delete method: `ImageStorageService` includes `deleteImageByKey`. Do not copy "WebP only" wording or the Spaces folder-prefix note.
- `docs/image-shrinking/ARCHITECTURE/02-CACHE-RECHECK.md` → `docs/image-shrinking/CACHE-RECHECK.md`

After those three files are gone, remove the empty directory `docs/image-shrinking/ARCHITECTURE/`.

No other repo file links to `01-FLOW.md`, `02-CACHE-RECHECK.md`, or `03-DELETION-ORPHANS.md`. The only inbound links are the three bullets in `SERVICE.md` `## Further reading` (around the list that starts `[01 Flow](ARCHITECTURE/01-FLOW.md)`). Fix those in this plan.

## SERVICE.md

Edit `docs/image-shrinking/SERVICE.md` only at the spots below. Do not shorten `## Worker Commands`, `## Required Environment Variables`, or `## Kubernetes Wiring`. Those are the short path for running, configuring, and wiring the service. Do not move the Kubernetes section to the deploy docs.

1. Replace the `Further reading` list (the three `ARCHITECTURE/` links) with:

```markdown
Further reading:

- [Cache and recheck](CACHE-RECHECK.md)
```

2. After the numbered list in `## End-to-End Flow`, add:

```markdown
Code:

- RSS parse publishes hints: `apps/workers/src/commands/parser/rss/parseFeed.ts`
- Backfill: `apps/workers/src/commands/imageShrink/backfill.ts`
- Consumer: `apps/workers/src/commands/imageShrink/runConsumer.ts`
- Download, resize, upload, and row update: `apps/workers/src/commands/imageShrink/batch.ts`
```

3. At the end of `## Change Detection`, add this sentence:

```markdown
Shallow versus deep steps are in [Cache and recheck](CACHE-RECHECK.md).
```

4. In `## Worker Commands`, the orphan cleanup intro says it deletes unreferenced WebP objects. Change that phrase so it deletes unreferenced `.jpg` and `.webp` objects. Leave the command fence as it is. `## Orphan Cleanup Criteria` already lists both suffixes.

5. At the start of `## Cleanup Behavior Details`, before `### Full Reset (Shrunken Images)`, add:

```markdown
### Channel or item delete

Deleting a channel or item deletes its `channel_image` or `item_image` rows
(`onDelete: 'CASCADE'` in `packages/orm/src/entities/channel/channelImage.ts` and
`packages/orm/src/entities/item/itemImage.ts`). That delete does not remove the bucket
object. `imageShrinkCleanupOrphans` deletes it later, once the CDN URL is unreferenced
and the object is old enough. See Orphan Cleanup Criteria below.
```

Same-tree links stay relative. Do not add a repo-root link to a file in `docs/image-shrinking/`.

## CACHE-RECHECK.md

Move `docs/image-shrinking/ARCHITECTURE/02-CACHE-RECHECK.md` to `docs/image-shrinking/CACHE-RECHECK.md`.

Change the first line from `## Image Shrinking Cache and Recheck` to:

```markdown
# Image Shrinking Cache and Recheck
```

Leave every other line, including the sequence diagram. The page is the short path for how a recheck skips a download: ETag, Last-Modified only when neither side has an ETag, `Content-Length` is not proof, and shallow versus deep. Those rules match `apps/workers/src/commands/imageShrink/changeDetection.ts`. Do not merge this page into `SERVICE.md`.

## Reuse

`SERVICE.md` is the page that stays for overview, commands, env, and cleanup. The two deleted pages restate it. `CACHE-RECHECK.md` stays as the detail page `SERVICE.md` already pointed at.
