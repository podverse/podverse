**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Shared rules that copy cleanly

Copy the Podverse rules whose practice is the same in MetaBoost into the llm-guidance store, apply the listed edits, and delete the Podverse copies. Podverse text wins. Do not merge MetaBoost sentences back in.

## Rows

R3, R4, R7, R12, R30

## Runs after

11

`llm-guidance/MARKER` must be readable in this Podverse checkout. When it is not, stop and report that plan 11 has not wired the submodule. Do not invent a second checkout.

## Files

Created under the submodule (then symlinked by the link script):

- llm-guidance/rules/architecture-tier-dependencies.mdc
- llm-guidance/rules/avoid-type-assertions.mdc
- llm-guidance/rules/build-order-doc-sync.mdc
- llm-guidance/rules/css-custom-properties-no-var-fallbacks.mdc
- llm-guidance/rules/documentation-updates.mdc
- llm-guidance/rules/env-expiration-naming.mdc
- llm-guidance/rules/env-file-formatting.mdc
- llm-guidance/rules/eqeqeq-strict-equality.mdc
- llm-guidance/rules/fish-operator-commands.mdc
- llm-guidance/rules/github-actions-yaml.mdc
- llm-guidance/rules/import-specifiers-tiered.mdc
- llm-guidance/rules/infra-k8s.mdc
- llm-guidance/rules/markdown-formatting.mdc
- llm-guidance/rules/nix-terminal-wrapper.mdc
- llm-guidance/rules/no-runtime-change-schema-phase.mdc
- llm-guidance/rules/openapi-sync.mdc
- llm-guidance/rules/plan-creation.mdc
- llm-guidance/rules/semicolons-required.mdc
- llm-guidance/rules/startup-validation-env-order.mdc
- llm-guidance/rules/test-timeout-budget.mdc
- llm-guidance/rules/type-imports-separate-line.mdc
- llm-guidance/rules/e2e-suite-title.mdc
- llm-guidance/rules/e2e-run-with-make-only.mdc
- llm-guidance/rules/app-internal-import-aliases.mdc
- llm-guidance/rules/app-local-ui-wrappers.mdc
- llm-guidance/rules/prefer-shared-ui-web-management.mdc
- llm-guidance/rules/config-type-safety.mdc

Deleted after the store copy exists (normal files; the link script then creates the symlinks):

- .cursor/rules/architecture-tier-dependencies.mdc
- .cursor/rules/avoid-type-assertions.mdc
- .cursor/rules/build-order-doc-sync.mdc
- .cursor/rules/css-custom-properties-no-var-fallbacks.mdc
- .cursor/rules/documentation-updates.mdc
- .cursor/rules/env-expiration-naming.mdc
- .cursor/rules/env-file-formatting.mdc
- .cursor/rules/eqeqeq-strict-equality.mdc
- .cursor/rules/fish-operator-commands.mdc
- .cursor/rules/github-actions-yaml.mdc
- .cursor/rules/import-specifiers-tiered.mdc
- .cursor/rules/infra-k8s.mdc
- .cursor/rules/markdown-formatting.mdc
- .cursor/rules/nix-terminal-wrapper.mdc
- .cursor/rules/no-runtime-change-schema-phase.mdc
- .cursor/rules/openapi-sync.mdc
- .cursor/rules/plan-creation.mdc
- .cursor/rules/semicolons-required.mdc
- .cursor/rules/startup-validation-env-order.mdc
- .cursor/rules/test-timeout-budget.mdc
- .cursor/rules/type-imports-separate-line.mdc
- .cursor/rules/e2e-suite-title.mdc
- .cursor/rules/e2e-run-with-make-only.mdc
- .cursor/rules/app-internal-import-aliases.mdc
- .cursor/rules/app-local-ui-wrappers.mdc
- .cursor/rules/prefer-shared-ui-web-management.mdc
- .cursor/rules/config-type-safety.mdc

## Tests

none. Agent guidance. The link script's shell test stays in plan 10.

## Release scratchpad

none

## Issue

none

## Where to write

Edit `llm-guidance/` inside this Podverse checkout, the submodule plan 11 adds. Do not edit a second clone. Do not commit, push, or run `gh`. Do not edit MetaBoost. Do not edit `MARKER`, `link-into-consumer.sh`, `test/link-into-consumer.sh`, `.cursor/rules/llm-guidance-load.mdc`, `docs/development/llm/DOCS-DEVELOPMENT-LLM.md`, or `.cursor/skills/llm-cursor-source/SKILL.md`. Do not remove `rules/.gitkeep`.

Write every store file, delete every Podverse source in the list above, then run this once from the Podverse root:

```bash
./llm-guidance/link-into-consumer.sh
```

The script exits 1 while a destination is still a normal file. Confirm it exits 0 and each moved name under `.cursor/rules/` is a symlink whose target contains `llm-guidance`.

Do not add a comment that names a plan or says a file was moved.

## Copy verbatim

Copy these Podverse files byte for byte:

- architecture-tier-dependencies.mdc
- avoid-type-assertions.mdc
- build-order-doc-sync.mdc
- css-custom-properties-no-var-fallbacks.mdc
- documentation-updates.mdc
- env-expiration-naming.mdc
- env-file-formatting.mdc
- eqeqeq-strict-equality.mdc
- fish-operator-commands.mdc
- github-actions-yaml.mdc
- import-specifiers-tiered.mdc
- infra-k8s.mdc
- markdown-formatting.mdc
- nix-terminal-wrapper.mdc
- no-runtime-change-schema-phase.mdc
- openapi-sync.mdc
- plan-creation.mdc
- semicolons-required.mdc
- startup-validation-env-order.mdc
- test-timeout-budget.mdc
- type-imports-separate-line.mdc
- e2e-suite-title.mdc

`e2e-suite-title.mdc` is the Podverse text. MetaBoost's extra auth-mode title suffix is not part of this body. Area D may keep that suffix in a MetaBoost-only rule with a different filename when those modes still exist.

`plan-creation.mdc` is the Podverse text, which does not cap a plan at 300 lines. Area D aligns MetaBoost `.cursorrules` with that.

`openapi-sync.mdc` does not point at MetaBoost's `swagger-openapi` skill. Area D keeps that skill local.

## Edits after the copy

`e2e-run-with-make-only.mdc`: replace the word `Podverse` with `this repo` in the description and in the sentence that starts `For Podverse E2E`. Leave the make target names as they are.

`app-local-ui-wrappers.mdc`: replace each `@podverse/ui` with `packages/ui`.

`prefer-shared-ui-web-management.mdc`: replace each `@podverse/ui` with `packages/ui`. In the "See also" sentence, drop the `management-web-prefer-shared-ui` pointer. That rule stays Podverse-only. The sentence ends at the `reusable-components` skill.

`app-internal-import-aliases.mdc`: keep the workers rows and globs. Replace `` `@podverse/management-api/*` `` with "the app's workspace package name". Replace the `` `@podverse/*` `` bullet with "workspace package scope (`packages/*`) — published packages under `packages/`".

`config-type-safety.mdc`: in the startup-validation sample, replace `from '@podverse/helpers'` with `from '@scope/helpers'`, and add one sentence above that sample: the import is the workspace helpers package at `packages/helpers`, and `@scope` stands in for this repo's package scope. Keep the workers heading. It names the Node apps the sample applies to.

## Same names that stay in Podverse

Do not copy or delete these. One body would be false in one of the repos. Area D keeps MetaBoost's file of the same name.

- `e2e-seed-id-text-limits.mdc` — Podverse nano id length is 7–15 and MetaBoost's is 9–15, with different schema paths.
- `end-with-targeted-make-report-verify.mdc` — Podverse includes mobile Maestro commands. MetaBoost includes an API-gate default and an Argo CD sentence. The make target names match; the rest of the catalog does not.
- `release-notes-suggest.mdc` — Podverse store notes and `apps/mobile` paths.
- `shared-ui-i18n.mdc` — Podverse writes keys under `packages/i18n-catalog/{shared,consumer,management}`. MetaBoost writes `apps/web` and `apps/management-web` `i18n/originals/`.

## Reuse

The parity source is the current Podverse file. MetaBoost is the signal that the practice is shared, not a second text to merge.
