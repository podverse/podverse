**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Cursor links to moved docs

Two rule files name a doc path that is not the page. Change the path. Do not rewrite the rule.

Do not run tests. Do not edit any path that is not listed under Files. Do not edit `.cursor/skills/k8s/SKILL.md`. Its `## References` link already targets `/infra/k8s/INFRA-K8S.md`. Leave that link text.

## Rows

R7, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

181

Plan 181 creates `packages/i18n-catalog/PACKAGES-I18N-CATALOG.md` and deletes `packages/i18n-catalog/README.md`. The k8s path in the rule file has no matching file in the tree today. The page is already `infra/k8s/INFRA-K8S.md`. Plan 200 deletes `infra/k8s/K8S.md` and does not change that path.

## Files

- .cursor/rules/i18n-management.mdc
- .cursor/rules/infra-k8s.mdc

## Tests

none

Documentation only. No product behavior change, so there is no unit, API, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none. These two rule files stay at these paths.

## i18n catalog

In `.cursor/rules/i18n-management.mdc`, under "When changing i18n", change only this bullet's path. The words around it stay, including **i18n-catalog-layers**.

Current:

```markdown
- See [packages/i18n-catalog/README.md](/packages/i18n-catalog/README.md) and **i18n-catalog-layers** rule
```

Replacement:

```markdown
- See [packages/i18n-catalog/PACKAGES-I18N-CATALOG.md](/packages/i18n-catalog/PACKAGES-I18N-CATALOG.md) and **i18n-catalog-layers** rule
```

Do not edit `docs/localization/I18N.md`. Do not copy the catalog layer table into the rule.

## Kubernetes entry

In `.cursor/rules/infra-k8s.mdc`, `## Full Documentation` is one sentence. Change `infra/k8s/README.md` to `infra/k8s/INFRA-K8S.md`. Leave the rest of the sentence, including the skill path.

Current:

```markdown
See `.cursor/skills/k8s/SKILL.md` and `infra/k8s/README.md` for complete patterns and workflows.
```

Replacement:

```markdown
See `.cursor/skills/k8s/SKILL.md` and `infra/k8s/INFRA-K8S.md` for complete patterns and workflows.
```

Do not edit any other line in that rule. `infra/k8s/README.md` is not a file to create.
