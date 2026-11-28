# Request — Pre-beta code tidy

## Issue

none

This set keeps behavior the same. **plan-github-issue** does not apply to the tidy itself. Do
not open an issue for this set. An implementation plan's `## Issue` is `none` unless the change
stops being a behavior-preserving tidy, in which case it does not belong in this set.

## Request

We have used a lot of agent-driven development for the Podverse monorepo, and we are about to cut for beta. But I am wondering if we should do a full sweep-through of the repo and look for cleanup opportunities. And making things drier and applying good standardized practices and improving shareability of duplicate code and similar things. We don't want to cause any breaking changes, but. We would like to tidy things up if there are clear improvements possible. How would you recommend we do this in the most thorough and safe way, reasonably safe? I am thinking of having you create a plan in the ABC plan style and. From there, you create many smaller focused plans so that you can gradually sweep through the monorepo and make improvements. Do you understand the request? And do you think this is a worthwhile task? Or do you think it is not going to be worthwhile? We also want to minimize documentation to only what is most essential, and we want to organize documentation to be as essential and simple and operator friendly as we can make it. We are comfortable with URLs to documentation changing as we have never gone to beta yet for a public release. So we are thinking this is a good time to do a full sweep through, looking for cleanup opportunities. Do you recommend we proceed with this?

But while you work on it, if you identify issues that seem outside of the scope of the cleanup task you are doing, but you would strongly recommend we address those issues, then you should, during the process, create GitHub issues for that work. Only create GitHub issues for that work if you strongly recommend it. And avoid over-engineering. If you think a practice is acceptable, you should just keep it as is, as we don't want to create noise, but we do want you to look for opportunities for improvement. If creating a new module or modules makes sense, you are allowed to do so in this process, but only if it truly makes sense and seems important in your opinion.

## Operator answers

- Code surfaces. Question: which surfaces may the code tidy change? Options were shared packages, API, workers, web, and management only; those plus `apps/mobile` when the same duplication is there; or the whole monorepo, including mobile, infra, and tools, still only when a copy is the same contract. Answer: the whole monorepo, including mobile, infra, and tools, still only when a copy is the same contract.
- Docs cut. Documentation cleanup is the other set, `pre-beta-docs-essential`. This set does not plan it. The operator's docs answer, for context only: clean up documentation that is not helpful or necessary, and keep the v4-to-v5 migration docs until that migration is finished and broad.
- Proceeding. The operator asked to plan the bounded sweep: no breaking changes, keep a practice that is already acceptable, avoid noise, and add a new module only when it truly matters.

This set is the code tidy only. Do not write documentation-reorganization plans here.

### What becomes a plan

Write an implementation plan only when every point below is true. Otherwise leave the code as it is.

- The copies are the same contract, confirmed in the code. Similar names or similar screens are not enough. Web, management-web, and mobile often look alike and differ on purpose.
- The change does not alter behavior. Routes, API requests and responses, env vars, persisted data, and migrations stay as they are. A tidy that needs one of those changes is outside this set.
- An existing test already covers the behavior, or the same plan adds a characterization test before the move.
- The win is a real one: the same bug would have to be fixed in more than one place, or a standard practice the repo already uses is sitting next to a one-off copy of that practice. A change whose only gain is consistency of names, file layout, formatting, or comments is not a plan.
- A new module is allowed when the shared contract is real and calling it removes a repeated mistake. Do not add a module for a single caller, a thin wrapper, or a future need.
- One change per plan. One extraction, or one repeated pattern applied in the files that share it. A plan whose file list spans unrelated areas is two plans.
- Auth, billing, playback, and sync are in scope only when the duplication is in those files and the plan says why the move cannot change behavior. When that case is not obvious, do not plan the move. File an issue only if you strongly recommend separate work.

### Out of scope, file an issue only when you strongly recommend it

A behavior bug, a missing feature, or a risky design you would not change inside this tidy is not a plan in this set. Search open issues first (`gh issue list`, then `gh issue view` on each match). Create one issue only when you strongly recommend the work, you read the code the claim depends on, and no open issue already covers it. Follow `.cursor/skills/github/SKILL.md` § Creating and updating issues. Do not file an issue for style, for this tidy, or for a change you are unsure about. Prefer fewer issues.

## Glossary

- "drier" means DRY: less duplicated code, by sharing one implementation of a contract that is already repeated.

## Orientation

Facts checked in this checkout:

- `apps/mobile` is a standalone install outside the root npm workspaces. It has its own `package-lock.json`. Root `npm run test:unit` does not reach it. See the mobile section of `.cursorrules`.
- Lower tiers cannot depend on higher tiers. The table is `.llm/context/architecture.md`, referenced from `.cursor/rules/architecture-tier-dependencies.mdc`. A new module has to land in a tier its callers are allowed to import.
- Behavior-preserving refactors do not get a GitHub issue. `.cursor/rules/plan-github-issue.mdc` says to skip plans that do not change functionality.
- The documentation pass is a separate set and owns `docs/` plus link fixes. This set does not edit `docs/` or `.cursor/`.

### Review of the first planning pass

The operator said: "For all the open questions, I want you, if you are strongly confident, I want you to go with your recommendation. But if you are not, then you should ask. Update the plans accordingly."

- Plan 100 stays. `@podverse/runtime-config-sidecar` is the shared shell for the web and management-web runtime-config sidecars. The HTTP listener, summary counts, startup exit, and custom-themes check are the same contract in both `server.ts` files, so one bug would be fixed twice. Each app keeps its own env-key list. `@podverse/helpers-config` is not the home for that listener. No rewrite of `100-runtime-config-sidecar-shell.md`. No second-pass planning step.
