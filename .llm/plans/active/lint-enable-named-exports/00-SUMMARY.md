# Enable the named-export lint rule

This directory is one pull request. Do not combine it with another directory under `.llm/plans/active/` whose name starts with `lint-`.

Start from `develop` after https://github.com/podverse/podverse/pull/759 has merged. Read the branch-naming skill, then use a new branch. Do not continue `llm/org-agent-efficiency`. Do not file a GitHub issue.

Uncomment the "Named exports" block in `eslint.config.mjs` and add the import it names:

`import noDefaultExport from './eslint-rules/no-default-export.mjs';`

Do not put this check on `no-restricted-syntax`. That key is already used, and a later block would replace those selectors.

Convert these default exports to named exports, or add a path to the block's `ignores` when the framework requires the default. Confirm the framework requirement before ignoring:

- `scripts/e2e-html-steps-reporter.ts` (Playwright reporter modules often require a default)
- `apps/web/turbopack-empty.ts`
- `apps/web/e2e/custom-themes-global-setup.mjs` (the generic `global-setup.mjs` name is already ignored; this filename is not)
- `apps/web/src/app/subscribed/subscribedPage.tsx`
- `apps/web/src/providers/Providers.tsx`
- `apps/mobile/App.tsx` (Expo)
- `apps/management-web/src/providers/Providers.tsx`
- `apps/management-web/src/components/Head/FavIcons.tsx`
- `apps/management-web/src/components/Head/RuntimeConfigScript.tsx`
- `apps/workers/src/commands/index.ts`
- `apps/workers/src/commands/archiver/archiveAll.ts`
- `apps/workers/src/commands/podcastIndex/trending/podcastsGet.ts`

The block already ignores Next.js `page`, `layout`, `template`, route handlers of the usual names, `icon` and image routes, stories, `.storybook`, config files, `middleware.ts`, `i18n/request.ts`, `global-setup.mjs`, and `eslint-rules/**`.

Delete the commented block once the rule is on and lint is clean. Leave every other commented block in place.

Leave `prefer-named-exports` in place. Shrink the default-export half of that skill only after Podverse and MetaBoost both have this rule on. Keep the part of the skill that covers `export { Name as Other }`, because this rule does not.
