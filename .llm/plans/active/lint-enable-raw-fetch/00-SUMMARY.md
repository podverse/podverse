# Enable the raw-fetch lint rule

This directory is one pull request. Do not combine it with another directory under `.llm/plans/active/` whose name starts with `lint-`.

Start from `develop` after https://github.com/podverse/podverse/pull/759 has merged. Read the branch-naming skill, then use a new branch. Do not continue `llm/org-agent-efficiency`. Do not file a GitHub issue.

Uncomment the "Raw fetch()" block in `eslint.config.mjs`.

The block ignores `packages/helpers-backend/src/fetchWithTimeout.ts` and `apps/mcp/**`. Keep those ignores.

`eslint.config.mjs` mentions `fetch(` in a comment. That is not a call site.

Classify each file before editing it. A wrapper that is the shared helper stays ignored. A caller switches to the shared helper.

Call sites found on Dec 12, 2026:

- `apps/web/src/proxy.ts` (3)
- `apps/management-web/src/config/runtime-config.server.ts`
- `apps/management-web/src/proxy.ts`
- `apps/mobile/src/data/repositories/accountRepository.ts`
- `apps/mobile/src/notifications/notificationStreamClient.ts`
- `apps/mobile/src/screens/HelloWorldScreen.tsx`
- `apps/web/e2e/helpers/mailpit.ts`
- `apps/web/public/webpush-sw.js` (a service worker often has to call the platform `fetch`; ignore the file if that is the case)
- `apps/web/src/config/runtime-config.server.ts`
- `apps/web/src/lib/auth/webSessionRenewal.ts`
- `extensions/prometheus/src/otelcolProcess.ts`
- `extensions/prometheus/src/prometheusProxy.ts`
- `packages/helpers-requests/src/outboundHttpPolicy.ts` (classify as helper or caller)
- `packages/ui/src/lib/customThemes/enrichRuntimeConfigWithCustomThemes.ts`
- `packages/v4v-metaboost/src/mbV1FetchCapability.ts`
- `packages/v4v-metaboost/src/mbrssV1FetchCapability.ts`
- `packages/v4v-metaboost/src/publicConversionSnapshot.ts`
- `packages/v4v-metaboost/src/publicMessages.ts`
- `tools/alpha-sim-users/run-day.mjs` (change it only if `npm run lint` sees the file)

Delete the commented block once the rule is on and lint is clean. Leave every other commented block in place.

Leave the fetch section of `AGENTS.md` in place until Podverse and MetaBoost both have this rule on.
