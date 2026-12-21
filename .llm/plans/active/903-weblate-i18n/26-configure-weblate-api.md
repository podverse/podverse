# 26 — Configure Hosted Weblate with the API

**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Issue

[#903](https://github.com/podverse/podverse/issues/903)

## Goal

The operator runs `npm run i18n:weblate:configure` in a terminal to update the existing Hosted Weblate project **Podverse** (`podverse`) and add the four NextGen catalog components. The script prompts for the API token with hidden input when `WEBLATE_API_TOKEN` is unset. No agent runs the live configure command, and the token does not go into the agent environment. The operator does not click through project or component settings. The operator still stores the GitHub Actions secret, connects GitHub, and later smoke-tests one human edit.

## Prerequisites

- PR 4, every locale PR (`05`–`22`), and PR 23 are merged into `develop`.
- `npm run i18n:weblate:configure` is on `develop`.
- Hosted Weblate can open pull requests against `podverse/podverse`. If GitHub App access is missing, stop and report blocked.
- Keep the existing `podverse` Weblate project on the current Libre plan. Do not create `podverse-nextgen`. Do not delete the terminated empty Libre billings.
- Leave the locked v4 components `podverse-rn`, `podverse-web`, and `glossary` in place.
- Do not point Weblate at `originals/*.json` except the `en-US` base file, at `compiled/`, or at `apps/api/legal/`.

## Branch and PR

- This prompt does not open a product PR unless the configure script needs a fix.
- If a code fix is required, use worktree branch `feature/i18n-weblate-configure`, commit with `#903`, and push. Do not merge.
- Configuring Weblate itself is not a git commit.

## Required Weblate result

One GitHub repo: `https://github.com/podverse/podverse`, branch `develop`.
One project: name `Podverse`, slug `podverse`, website `https://podverse.fm`.
Four NextGen components:

| Slug | Name | Base file | File mask |
| --- | --- | --- | --- |
| `shared` | `Shared` | `packages/i18n-catalog/shared/originals/en-US.json` | `packages/i18n-catalog/shared/overrides/*.json` |
| `consumer` | `Consumer (Web + Mobile)` | `packages/i18n-catalog/consumer/originals/en-US.json` | `packages/i18n-catalog/consumer/overrides/*.json` |
| `management` | `Management Web` | `packages/i18n-catalog/management/originals/en-US.json` | `packages/i18n-catalog/management/overrides/*.json` |
| `mobile` | `Mobile Only` | `packages/i18n-catalog/mobile/originals/en-US.json` | `packages/i18n-catalog/mobile/overrides/*.json` |

Hosted Weblate rejects REST component creates for `github-app` with `This version control system requires an integration import.` Create `shared` with `vcs`: `github` and `vcs_params`: `{ "create_merge_request": true }` against `https://github.com/podverse/podverse.git` on `develop`. `consumer`, `management`, and `mobile` use `weblate://podverse/shared`. Do not send `branch`, `push`, `push_branch`, `push_on_commit`, or `push_on_update` on those linked components. Create `shared` first and wait until it exists before creating the linked components.

Project settings, using the live API field names:

- `instructions` say v4 human translations were preserved (link `https://github.com/podverse/podverse/blob/develop/docs/localization/V4-TRANSLATION-MIGRATION.md`); yellow **Needs editing** strings are AI drafts; confirming or editing a yellow string marks it human-verified and writes it to `overrides/`; keep `{placeholders}` and XML tags intact; legal agreements are not in Weblate.
- `translation_review`: false
- `commit_policy`: `20` (`Skip translations marked as needing editing`)
- `new_lang`: `contact`
- `enable_hooks`: true
- `license`: `AGPL-3.0-or-later`

Do not change the project `language_code_style`. The locked v4 components inherit that project setting. Each NextGen component sets `source_language`: `en_US`, `language_code_style`: `bcp_long`, and `inherit_language_code_style`: false, so files stay `en-US`, `pt-BR`, and `el-GR`. Hosted Weblate has no `en-US` language code.

Each NextGen component:

- `file_format`: `json-nested`
- `file_format_params`: `{ "json_indent": 2, "json_indent_style": "spaces" }` so Weblate commits match the catalog writer's 2-space JSON
- `edit_template`: false. `manage_units`: false. `new_base`: empty.
- `merge_style`: `rebase`. On `shared`, `push_on_commit`: true and `push_on_update`: false. Linked components inherit those push settings from `shared`.
- `allow_translation_propagation`: false. `enable_suggestions`: true.
- `check_flags`: `icu-message-format, icu-flags:xml`
- Add-on `weblate.cleanup.blank` (**Remove blank strings**) via `POST /api/components/podverse/<component>/addons/`. Hosted Weblate rejects `GET` on that component add-ons URL. Read installed add-ons from the component `addons` field or `GET /api/addons/`.

If the project is locked, unlock the project so the catalog components can be added. After configure, lock `podverse-rn`, `podverse-web`, and `glossary` again, and leave the four catalog components unlocked.

Read the live schema at `https://hosted.weblate.org/api/docs/` for request shapes. After each write, `GET` the project or component and confirm the required result. If a required setting cannot be written through the API, stop and report blocked. Do not leave `commit_policy` on `0`.

## Step-by-Step

1. This heading is operator-only. Do not run the live configure command from an agent. Do not ask for the token in chat.
2. The operator runs `npm run i18n:weblate:configure -- --dry-run`, then `npm run i18n:weblate:configure` from the Podverse repo root. The live command prompts for the Weblate API token with hidden input when `WEBLATE_API_TOKEN` is unset.
3. After the operator reports that configure finished, `GET` `https://hosted.weblate.org/api/projects/podverse/` and each catalog component without authentication if the project is public, or stop and let the operator confirm in the Weblate UI. Confirm the required result. Confirm no catalog file mask points at `originals/` except the `en-US` template, and none points at `apps/api/legal/`. Confirm the v4 components remain locked.
4. If the configure script is wrong, fix it on `feature/i18n-weblate-configure` and push.

## Verification (Agent)

- The operator ran `npm run i18n:weblate:configure`
- Live project and catalog component settings match the required Weblate result
- The v4 components remain locked

## Plan Lifecycle

When this prompt finishes, move this file to `.llm/plans/completed/903-weblate-i18n/26-configure-weblate-api.md`. Leave remaining files in `active/`.
