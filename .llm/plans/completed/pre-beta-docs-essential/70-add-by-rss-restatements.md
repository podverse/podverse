**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/features/ADD-BY-RSS.md`

## Tests

none. The page does not change behavior. Do not add or edit unit tests, API integration tests, Playwright specs, or Maestro flows.

## Release scratchpad

none

## Issue

none. This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none. The path stays `docs/features/ADD-BY-RSS.md`. Do not rename the file. Do not edit any other file, including inbound links. Those links keep working because the path does not change.

## Leave

Do not edit these pages. They are the short path for a real task, and shortening them would drop rules a reader cannot get from a shorter page:

- `docs/features/POPULARITY-AND-TASTE-PROFILE.md` is the stats contract. Code comments and `.cursor/rules/popularity-listener-id-separation.mdc` point at it. Internal anchors such as `#flagged-listeners` stay, because `apps/api/ENV.md` links to that anchor.
- `docs/features/EMBED-PLAYER.md` is the embed route, builder, and showcase-seed page (`make local_seed_embed_demo_feeds`, `make local_seed_embed_demo_feeds_k8s`, `make local_seed_embed`).
- `docs/features/OPML.md` is a different plan.

Inside `docs/features/ADD-BY-RSS.md`, change only the two cuts below. Do not reflow, retitle, or shorten any other section. Do not edit `.cursor/rules/add-by-rss-client-held-credentials.mdc`. That rule points here for the full behavior; this plan does not rewrite it.

Keep these headings, because the page links to them:

- `## Directory match` (`#directory-match`)
- `### Artist feeds` (`#artist-feeds`)
- `### Where credentials live` (`#where-credentials-live`)

Links in the file already resolve. Do not change them:

- `/.cursor/rules/add-by-rss-client-held-credentials.mdc`
- `/apps/mobile/modules/podverse-media-engine/README.md#protected-media-sourcebasicauth` matches `### Protected media (`source.basicAuth`)`
- `/apps/api/ENV.md`
- `/apps/workers/ENV.md`
- `/apps/mobile/.env.example`
- `/tools/test-assets/TOOLS-TEST-ASSETS.md#credential-fixtures` matches `### Credential fixtures`

## Edits

### Cut 1 — opening paragraph

In the first paragraph, remove only these two sentences:

`The website always uses the workers, because a browser cannot fetch the feed. That difference is intentional.`

Keep the sentences before them, through `with no feed limit.` Keep the sentences after them, from `On mobile, that library is My Library` through the CarPlay and Android Auto sentence. Join those two parts with a normal space so the paragraph still reads straight through. Do not rewrite the sentences that stay.

The website constraint stays where it already is, under `## Where a feed is parsed`:

`The website cannot parse a feed itself. Browsers block the cross-site fetch, so the website always uses the workers. That difference is intentional.`

Do not delete or rewrite that paragraph.

### Cut 2 — signed-out credentials

Under `### Credentials while signed out`, delete the body and leave the heading. Replace the body with this one sentence and nothing else:

`Signed-out credential storage, the sign-up and sign-in copies, and what sign-out and account deletion clear are in [Where credentials live](#where-credentials-live).`

Do not change the paragraphs under `### Where credentials live`. That copy is the one that stays. It already includes account deletion and that the feed rows stay on the device. The sentence `The transit envelope is the server parse.` does not need to move: `### Parse path (transit envelope)` already says the device parse does not send the username and password to the API.
