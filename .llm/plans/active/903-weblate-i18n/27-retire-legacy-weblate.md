# 27 — Operator Runbook: Retire Legacy Hosted Weblate Project

This file is an **operator runbook** (no code PR). It locks and retires the old v4 Hosted Weblate project (`https://hosted.weblate.org/projects/podverse/`) so translators never waste effort on v4 and are clearly directed to the new Podverse NextGen project.

## Hard Rules

- Do **not** reuse the legacy `podverse` Hosted Weblate project as the NextGen source of truth.
- Do **not** merge, close, or rewrite any open legacy pull requests on `podverse-rn` or `podverse-web`:
  - `podverse/podverse-rn#2186`
  - `podverse/podverse-web#1313`
  - `podverse/podverse-rn#2222`
  - `podverse/podverse-rn#2216`
  - `podverse/podverse-rn#2149`
  - `podverse/podverse-web#888`

---

## Stage 1 — Freeze Legacy Weblate Right Before PR 3 Snapshot

Run this **before** executing `03-v4-inventory-archive.md` so no translator submits new work on v4 after the snapshot is captured.

1. Open `https://hosted.weblate.org/projects/podverse/`.
2. **Lock every component and flush pending commits locally** so all legacy translations become read-only and no recent Weblate DB edits are left uncommitted:
   - **Podverse Mobile App** (`podverse-rn`) -> **Manage** -> **Repository maintenance** -> **Lock**, then click **Commit** (do **not** click Push — PR 3 reads directly from Hosted Weblate's API).
   - **Podverse Website** (`podverse-web`) -> **Manage** -> **Repository maintenance** -> **Lock**, then click **Commit** (do **not** click Push).
   - **Glossary Podverse** (`glossary`) -> **Manage** -> **Repository maintenance** -> **Lock**.
3. **Disable pushes and webhooks on the legacy components** so Weblate stops attempting commits/PRs against the legacy repos:
   - On `podverse-rn` and `podverse-web` -> **Manage** -> **Settings** -> **Version control**: turn off **Push on commit** and **Push on update**.
   - On the legacy `podverse` project -> **Manage** -> **Settings** -> **Workflow**: turn off **Enable hooks**.
4. **Post an interim project announcement** (`https://hosted.weblate.org/projects/podverse/` -> **Manage** -> **Post announcement**, severity **Warning**):
   > Podverse is migrating translations to Podverse NextGen. This legacy project is now locked so no new work is lost during the migration. Every existing human translation is being preserved and carried over. A link to the new Podverse NextGen Weblate project and a full per-language migration log will be posted here as soon as it opens.
5. Proceed with PR 3 (`03-v4-inventory-archive.md`), PR 4 (`04-register-locales.md`), and the per-language PRs (`05`–`22`).

---

## Stage 2 — Finalize Retirement and Redirect Translators (After Step 22 Is Live)

Run this **only after** [26-setup-weblate-ui.md](26-setup-weblate-ui.md) is live, seeded, and smoke-tested.

1. **Replace the interim announcement on the legacy `podverse` project** (`https://hosted.weblate.org/projects/podverse/` -> **Manage** -> **Announcements**):
   - Delete the interim announcement and post a permanent **Warning** announcement (Weblate emails all translators watching the legacy project):
     > **Retired — please translate Podverse NextGen instead:** Podverse v4 translations are retired and locked. Every human translation from v4 has been preserved and carried into Podverse NextGen. You can verify your language's imported strings and sources at `https://github.com/podverse/podverse/blob/develop/docs/localization/V4-TRANSLATION-MIGRATION.md`, and continue translating at `https://hosted.weblate.org/projects/podverse-nextgen/`.
2. **Update the legacy project's Translation instructions** (`Manage` -> **Settings** -> **Basic** -> **Translation instructions**) by placing that same retirement banner and both links at the very top, so anyone arriving via old README badges or search engines sees it immediately.
3. **Announce the handoff** in the Podverse Matrix space with the direct link to `podverse-nextgen` and `docs/localization/V4-TRANSLATION-MIGRATION.md`.
4. **Keep legacy open GitHub PRs untouched** per [#903](https://github.com/podverse/podverse/issues/903).
5. **Leave the legacy project locked (recommended) rather than deleting it immediately:** keeping `hosted.weblate.org/projects/podverse/` locked with the permanent announcement banner acts as a signpost so old links in READMEs, blogs, and bookmarks redirect translators to `podverse-nextgen` instead of 404ing.
