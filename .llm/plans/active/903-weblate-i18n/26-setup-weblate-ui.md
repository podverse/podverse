# 26 — Operator Guide: Step-by-Step Hosted Weblate UI Setup (Podverse NextGen)

This is a click-by-click operator guide for setting up the **new** Hosted Weblate project for **Podverse NextGen** (`podverse/podverse`). There is no code PR for this step.

## How Many Repos and Components?

- **GitHub repositories:** **1 repository only** — `https://github.com/podverse/podverse` (branch `develop`).
- **Weblate projects:** **1 new project** (do **not** reuse the legacy `podverse` Weblate project).
- **Weblate components:** **4 components inside that 1 project**, mapping directly to the monorepo's 4 catalog layers under `packages/i18n-catalog/`:

| Order | Weblate Component | Monorepo Layer | What Apps Use It | Base File (read-only) | File Mask (Weblate edits) |
| --- | --- | --- | --- | --- | --- |
| 1 | `shared` | Cross-app shared | Web + Management Web + Mobile | `packages/i18n-catalog/shared/originals/en-US.json` | `packages/i18n-catalog/shared/overrides/*.json` |
| 2 | `consumer` | Consumer apps | Web + Mobile | `packages/i18n-catalog/consumer/originals/en-US.json` | `packages/i18n-catalog/consumer/overrides/*.json` |
| 3 | `management` | Admin app | Management Web only | `packages/i18n-catalog/management/originals/en-US.json` | `packages/i18n-catalog/management/overrides/*.json` |
| 4 | `mobile` | Mobile overlay | Mobile only | `packages/i18n-catalog/mobile/originals/en-US.json` | `packages/i18n-catalog/mobile/overrides/*.json` |

**Why only 1 repo clone:** Component 1 (`shared`) connects directly to `https://github.com/podverse/podverse` via GitHub Pull Request integration. Components 2, 3, and 4 set their **Source code repository** to Weblate's internal link URL `weblate://<project-slug>/shared`. Weblate clones the monorepo once, shares git state across all 4 components, and batches edits cleanly into pull requests against `develop`.

**Do NOT point Weblate at:**
- `packages/i18n-catalog/*/originals/*.json` (except `originals/en-US.json` as the read-only monolingual base file)
- `apps/*/i18n/compiled/*.json` (build output, gitignored)

---

## Prerequisites

- Wait until PR 4 (`feature/i18n-register-locales`), every locale PR (`05`–`22`), and PR 23 (`docs/i18n-v4-migration-index`) are merged into `develop` so Weblate opens with all 19 locales, preserved v4 human overrides, and the public migration index.
- You are logged into `https://hosted.weblate.org/` as a maintainer/admin of the Podverse Hosted Weblate workspace.

---

## Step 1 — Create the New Project in Hosted Weblate UI

1. In the Hosted Weblate top navigation bar, click **+** -> **Add new translation project**.
2. Fill in the project form:
   - **Project name:** `Podverse NextGen`
   - **URL slug:** `podverse-nextgen` *(must be distinct from legacy `podverse`)*
   - **Project website:** `https://podverse.fm`
   - **Translation instructions:** paste a clear guide explaining:
     - All v4 human translations have been preserved and imported as green **Translated** strings (link to `https://github.com/podverse/podverse/blob/develop/docs/localization/V4-TRANSLATION-MIGRATION.md`).
     - Yellow **Needs editing** strings are AI drafts currently shown in the app. Confirming or editing a yellow string marks it human-verified (green) and commits it to `overrides/` so AI will never overwrite it.
     - Keep `{placeholders}` (like `{brand_name}`, `{count}`) and XML tags (`<link>...</link>`) intact.
     - Link to the Podverse Matrix space for translator questions.
3. Click **Save** to create the project.

---

## Step 2 — Configure Project-Level Workflow & Quality Filter

Open `https://hosted.weblate.org/projects/podverse-nextgen/` -> **Manage** -> **Settings**:

1. **Workflow** tab:
   - **Enable reviews:** **Off** *(direct translation: humans confirm/edit yellow drafts straight into green `Translated`, which commits to `overrides/`)*
   - **Translation quality filter (`commit_policy`):** **`Skip translations marked as needing editing`** *(CRITICAL — guarantees yellow AI drafts in Weblate's database are NEVER written to `overrides/*.json` or opened in PRs)*
   - **Adding new translation:** **Contact maintainers** *(or **Disable adding new translations**, since adding a locale to NextGen also requires registering `SUPPORTED_LOCALES`, `date.ts`, legal markdown, and mobile resources in git)*
   - **Language code style:** **BCP style using hyphen as a separator** *(produces `pt-BR`, `el-GR`, etc.)*
   - **Enable hooks:** **On** *(so GitHub pushes to `develop` notify Weblate immediately)*
2. **Basic / Licensing** tab:
   - **Translation license:** `AGPL-3.0-or-later`
3. Click **Save**.

---

## Step 3 — Connect Component 1 (`shared`) to GitHub

1. On the project page, click **+** -> **Add new translation component**.
2. Choose **From version control** (or **GitHub** integration if Hosted Weblate's GitHub App is installed on `podverse/podverse`):
   - **Component name:** `Shared`
   - **URL slug:** `shared`
   - **Version control system:** **GitHub Pull Request** *(opens PRs into `develop`; NEVER pushes `develop` directly)*
   - **Source code repository:** `https://github.com/podverse/podverse.git`
   - **Repository branch:** `develop`
   - **Push branch:** leave empty (or `weblate/podverse-nextgen` if Weblate asks for a PR head branch)
3. On the file discovery / settings screen, set manually (do not rely on auto-detection):
   - **File format:** `JSON nested structure file` (`json-nested`)
   - **Monolingual base language file:** `packages/i18n-catalog/shared/originals/en-US.json`
   - **File mask:** `packages/i18n-catalog/shared/overrides/*.json`
   - **Source language:** `English` (`en-US` / `en`)
   - **Edit base file:** **Off** *(English is read-only in Weblate)*
   - **Manage strings:** **Off**
   - **Template for new translations:** **Empty** *(NEVER set this to `en-US.json`)*
4. Save component 1, then open **Shared** -> **Manage** -> **Settings**:
   - **Version control** tab:
     - **Merge style:** `Rebase`
     - **Push on commit:** **On**
     - **Push on update:** **Off** *(avoids empty CI runs after squash-merges)*
     - **Repository browser:** `https://github.com/podverse/podverse/blob/{{branch}}/{{filename}}#L{{line}}`
   - **Translation** tab:
     - **Allow translation propagation:** **Off** *(monolingual keys are distinct per layer)*
     - **Enable suggestions:** **On**
     - **Translation flags:** `icu-message-format, icu-flags:xml`
   - Click **Save**.
5. Install the blank-string add-on on **Shared**:
   - Go to **Manage** -> **Add-ons** -> install **Remove blank strings** *(keeps sparse `overrides/*.json` free of `""` entries so `npm run i18n:validate` always passes)*.

---

## Step 4 — Add Components 2, 3, and 4 Sharing the Same Repo Clone

For each of the next three components, go to `https://hosted.weblate.org/projects/podverse-nextgen/` -> **+** -> **Add new translation component** -> **From existing component** (or **From version control** with `weblate://podverse-nextgen/shared` as **Source code repository**):

1. **Component 2 — Consumer (Web + Mobile):**
   - **Component name:** `Consumer (Web + Mobile)` · **URL slug:** `consumer`
   - **Source code repository:** `weblate://podverse-nextgen/shared`
   - **File format:** `JSON nested structure file` (`json-nested`)
   - **Monolingual base language file:** `packages/i18n-catalog/consumer/originals/en-US.json`
   - **File mask:** `packages/i18n-catalog/consumer/overrides/*.json`
   - Apply the exact same settings as `shared`: **Edit base file = Off**, **Manage strings = Off**, **Template = Empty**, **Allow translation propagation = Off**, **Translation flags = `icu-message-format, icu-flags:xml`**, and install **Remove blank strings** add-on.
2. **Component 3 — Management Web:**
   - **Component name:** `Management Web` · **URL slug:** `management`
   - **Source code repository:** `weblate://podverse-nextgen/shared`
   - **File format:** `JSON nested structure file` (`json-nested`)
   - **Monolingual base language file:** `packages/i18n-catalog/management/originals/en-US.json`
   - **File mask:** `packages/i18n-catalog/management/overrides/*.json`
   - Same settings + flags + **Remove blank strings** add-on.
3. **Component 4 — Mobile Only:**
   - **Component name:** `Mobile Only` · **URL slug:** `mobile`
   - **Source code repository:** `weblate://podverse-nextgen/shared`
   - **File format:** `JSON nested structure file` (`json-nested`)
   - **Monolingual base language file:** `packages/i18n-catalog/mobile/originals/en-US.json`
   - **File mask:** `packages/i18n-catalog/mobile/overrides/*.json`
   - Same settings + flags + **Remove blank strings** add-on.

---

## Step 5 — Connect GitHub Webhook + Import Glossary (Optional)

1. In GitHub (`podverse/podverse` -> **Settings** -> **Webhooks**), confirm Hosted Weblate's webhook (`https://hosted.weblate.org/hooks/github/`) is active for `push` events so Weblate pulls `develop` automatically whenever a PR merges.
2. If desired, open the auto-created **Glossary** component in `podverse-nextgen` -> **Files** -> **Upload translation** and upload `packages/i18n-catalog/archive/v4-human-translations/glossary.json` (or `.tbx`/`.po`) to carry over v4 glossary terminology.

---

## Step 6 — Seed AI Drafts as Yellow `Needs editing`

1. In Hosted Weblate, open your account **API access** (`https://hosted.weblate.org/accounts/profile/#api`) and copy your personal/bot API token.
2. Add `WEBLATE_API_TOKEN` to GitHub Actions secrets on `podverse/podverse` (do **not** paste the token in chat or shell history).
3. Trigger the `weblate-seed.yml` workflow via GitHub Actions **Run workflow** (or run locally with the token set in env via a secret-safe prompt):
   - Uploads every `packages/i18n-catalog/<layer>/originals/<locale>.json` with `method=fuzzy` and `conflicts=ignore`.
4. Verify in the Weblate UI:
   - Preserved v4 human strings show **Green (`Translated`)** and were **not** overwritten.
   - Unreviewed AI strings show **Yellow (`Needs editing`)** pre-filled with the `originals/` copy.
   - Weblate does **not** open a PR or write yellow strings to `overrides/*.json`.

---

## Step 7 — Smoke Test One Human Edit End-to-End

1. Pick one yellow `Needs editing` string in any component, uncheck **Needs editing** (or tweak it), and click **Save**.
2. Go to **Manage** -> **Repository maintenance** -> **Commit** and **Push** (or wait for the commit window).
3. Confirm Weblate opens a PR against `podverse/podverse` `develop` that:
   - Modifies **only** `packages/i18n-catalog/<layer>/overrides/<locale>.json` with that one key (no empty `""` keys).
   - Passes `.github/workflows/i18n.yml` (`npm run i18n:validate`) cleanly.
4. Once verified, hand control back so the agent can run [24-weblate-seed.md](24-weblate-seed.md) if seeding is not already done, then proceed to **Stage 2** of [27-retire-legacy-weblate.md](27-retire-legacy-weblate.md).
