# Request — Essential documentation

## Issue

none

This set reorganizes documentation and leaves behavior the same. **plan-github-issue** does not
apply to the cleanup itself. Do not open an issue for this set.

## Request

We have used a lot of agent-driven development for the Podverse monorepo, and we are about to cut for beta. But I am wondering if we should do a full sweep-through of the repo and look for cleanup opportunities. And making things drier and applying good standardized practices and improving shareability of duplicate code and similar things. We don't want to cause any breaking changes, but. We would like to tidy things up if there are clear improvements possible. How would you recommend we do this in the most thorough and safe way, reasonably safe? I am thinking of having you create a plan in the ABC plan style and. From there, you create many smaller focused plans so that you can gradually sweep through the monorepo and make improvements. Do you understand the request? And do you think this is a worthwhile task? Or do you think it is not going to be worthwhile? We also want to minimize documentation to only what is most essential, and we want to organize documentation to be as essential and simple and operator friendly as we can make it. We are comfortable with URLs to documentation changing as we have never gone to beta yet for a public release. So we are thinking this is a good time to do a full sweep through, looking for cleanup opportunities. Do you recommend we proceed with this?

But while you work on it, if you identify issues that seem outside of the scope of the cleanup task you are doing, but you would strongly recommend we address those issues, then you should, during the process, create GitHub issues for that work. Only create GitHub issues for that work if you strongly recommend it. And avoid over-engineering. If you think a practice is acceptable, you should just keep it as is, as we don't want to create noise, but we do want you to look for opportunities for improvement. If creating a new module or modules makes sense, you are allowed to do so in this process, but only if it truly makes sense and seems important in your opinion.

## Operator answers

- Docs cut. Question: how far should the documentation pass go? Proposals (mobile master plan, v4-to-v5 migration) and path-named docs such as `APPS-API.md` stay either way. Those are working material and an existing convention. Options were: reorganize and delete only duplicates, stale pages, and pages an operator will not open during beta; the same plus shortening surviving operator pages; or keep a short operator map and delete the rest of the contributor docs outside proposals. Answer: "I think I want option A, but the criteria I am thinking about is more so if the documentation is just not all that helpful or necessary. I'm not sure it is specifically a beta or not thing, just we want to clean up documentation that will not be all that helpful or necessary. But that said, there is probably a significant amount of documentation that is related to v4 to v5 migration, which is very important to keep now, but will eventually go away after the migration is finally complete and broad."
- Code surfaces. Question: which surfaces may the code tidy change? Answer: the whole monorepo, including mobile, infra, and tools, still only when a copy is the same contract. That work is the other set, `pre-beta-code-tidy`. This set does not plan it.
- Proceeding. The operator asked to plan the bounded sweep: behavior stays the same, a practice that is already acceptable stays, and agent guidance under `.cursor/` stays except when a moved doc forces a link fix.

This set is documentation only. The code tidy is `.llm/plans/active/pre-beta-code-tidy/00-REQUEST.md`. Do not write code-extraction plans here.

### What to plan

- Reorganize operator and contributor docs so each task someone runs has one obvious page: local setup, env, deploy, billing, mobile release, verification, and the same kind of task.
- Delete or merge a page when it is not helpful or necessary: a duplicate, a page that restates another page, or a page with no remaining reader. The test is usefulness, not whether beta has shipped.
- Shorten a page that stays when the extra length is not helpful. Do not shorten a page that is already the short path for a real task.
- URLs may change. Every inbound link in the repo that points at a moved or deleted page is part of the same change, including links in `.cursor/`, `AGENTS.md`, and comments. Fix the link. Do not rewrite the guidance around it.
- Keep `docs/proposals/` as it is, including `docs/proposals/mobile/` and `docs/proposals/v4-to-v5-migration/`. The migration docs stay until that migration is finished and broad. They are not a cleanup target. A later removal is its own task after the migration.
- Keep path-named docs required by `.cursor/skills/documentation-conventions/SKILL.md` (one root `README.md`, one `docs/QUICKSTART.md`, and files such as `APPS-API.md`). If one of those pages is not helpful, reduce it to a short pointer. Do not delete the file the convention requires.
- When a page is acceptable, leave it. Do not invent a new information architecture for its own sake.
- One change per plan: one doc area, or one set of pages that must move together because they link to each other. A plan that would edit unrelated doc trees is two plans.

### Out of scope, file an issue only when you strongly recommend it

A product or behavior bug you find while reading docs is not a docs edit. Search open issues first (`gh issue list`, then `gh issue view` on each match). Create one issue only when you strongly recommend the work, the code confirms the claim, and no open issue already covers it. Follow `.cursor/skills/github/SKILL.md` § Creating and updating issues. Do not file an issue for style, for this cleanup, or for a change you are unsure about.

## Glossary

- "drier" means DRY: less duplicated code. That work belongs to `pre-beta-code-tidy`.

## Orientation

Facts checked in this checkout:

- `docs/` contains 611 markdown files. 506 are under `docs/proposals/mobile/`. 21 are under `docs/proposals/v4-to-v5-migration/`. The remaining pages are the operator and contributor docs (quickstart, architecture, billing, development, features, operations, testing, and similar).
- `docs/QUICKSTART.md` exists. `docs/development/DEVELOPMENT.md`, `docs/development/AGENTS-REFERENCE.md`, `docs/operations/DOCS-OPERATIONS.md`, and `docs/billing/BILLING-OPERATIONS.md` exist.
- `.cursor/skills/documentation-conventions/SKILL.md` requires a single root `README.md`, a single `docs/QUICKSTART.md`, and path-named directory docs instead of nested `README.md` files.
- `.cursor/` is agent guidance. This set edits a file there only to change a URL after a doc move.

### Review of the first planning pass

Every item under **Decisions to review** in `00-SUMMARY.md` stays as written. No numbered plan changes, so there is no second pass.

The operator chose the first two items directly: merge `STAGING-MAIN-PROMOTION.md` into `PUBLISH.md` and delete the essay, and keep `ALPHA-DEPLOYMENT.md` and correct it. For the rest they said: "For all the open questions, go with what you recommend unless you are not reasonably confident in." Each remaining item was the planner's choice. The `develop-protection` table was checked against the live GitHub ruleset of that name; the rows on the page match, so the table stays.
