# Shared LLM guidance

## Request

we have a large and general task that I need you to create plans for that we can run from the command line to basically dust off the MetaBoost application. And we want to bring it into alignment with the Podverse monorepo. We created the MetaBoost a long time ago and have not updated it deliberately in quite a long time or reviewed its changes in quite a long time. Between Podverse and MetaBoost, they are maintained by the same organization. And so there are general practices that we want the two repos to resemble each other in the way they handle things.

I am thinking this may be an opportunity where we want to possibly have a shared skills and whatever you would call ABC memory guidance. I am thinking we may potentially want to start moving those things to a separate repo so that they are consistently shared between projects like Podverse and MetaBoost by our organization. Each repo will also, however, need its own guidance, which only applies to that repo. We want to prevent duplication and inconsistency between these repos as much as possible.

We use Cursor as our development platform. I am wondering if it would make sense to create a new repo, perhaps named Podverse-LLM or something similar. And then we would be expected going forward to always have this in our Cursor workspaces whenever we work on Podverse or MetaBoost. And I'm also wondering if an MCP server or if there is a better solution that is recommended for sharing resources like this between LLM-driven projects.

We have worked on Podverse the most heavily recently. And in general, if there are conflicting rules and guidance between Podverse and MetaBoost, we want to lean on Podverse as being the authority on how things should be handled going forward with MetaBoost.

I want you to make recommendations on how to best proceed forward with what is simple and yet the most reliable way to handle this. I am expecting us to hopefully create a shared resource of some kind, whether it be a repo or for LLM info or MCP server or something that is specifically designed for this purpose.

And then, separately, after that has been implemented and the guidance has been shared and we are set up and ready to go, then, separately, I would like us to perform a deep sweep through the MetaBoost repo and make sure that it is aligned with the latest practices.

Furthermore, our deployment and publishing in continuous integration. We generally seek alignment between Podverse and MetaBoost. And I am wondering if you have ideas for how we can bring that alignment as best as possible.

Another related repo is the PartyTime repo, although it is a much smaller and focused module compared to Podverse and MetaBoost. However, there may potentially be some shared patterns that we want between that as well.

This is a broad task, but a very important one. And I want you to do a sweep for how to cleanly handle this. So ask any questions from the operator you need.

## Operator answers

### What this plan set produces

Question: plan the shared guidance now, and leave the MetaBoost sweep and the CI/publish alignment as a later plan set. One alternative was a single set that also writes implementation plans for the sweep and for CI now. The other was shared guidance only, with no reminder of the later work.

Answer, in the operator's words: "I think we want option A, but it is important that you at least create bare bones placeholder files in the active plans for the other tasks that have to happen after the other tasks are completed so that we remember to complete the follow-up work."

Option A means: this set plans the shared guidance and how each repo keeps its own rules. It does not write implementation plans for the MetaBoost deep sweep or for deployment, publishing, and CI alignment. Those start only after the shared guidance is implemented and in use.

Apply that answer as follows.

- Implementation plans in this set cover standing up the shared guidance and pointing Podverse and MetaBoost at it, including which guidance stays inside each repo.
- Do not write numbered implementation plans for the MetaBoost practice sweep or for CI, deployment, and publishing alignment.
- Step 01 writes the bare reminder files so the later work is not forgotten. Later steps leave those files in place. The planning-step write boundary is widened for these files only. Write them in this Podverse checkout:

  - `.llm/plans/active/metaboost-practice-sweep/00-REQUEST.md`
  - `.llm/plans/active/metaboost-ci-publish-align/00-REQUEST.md`

- Each reminder file is only `00-REQUEST.md`. No `COPY-PASTA.md`, no `00-SUMMARY.md`, no numbered plans. The first lines say the set is not ready, and that `./scripts/abcplan/run.sh plan` waits until `shared-org-guidance` is implemented and in use. Quote the operator's words for that slice. Name Podverse as the authority where the same kind of practice conflicts. Say each repo keeps guidance that applies only to that repo. Include the model lock from "Model for this set and its offshoots": quote "We should only use Grok 4.7." and say that set's planning steps and implementation prompts use only Cursor Grok 4.7, reasoning high.
- `metaboost-practice-sweep` is the deep sweep of MetaBoost against current Podverse practices.
- `metaboost-ci-publish-align` is deployment, publishing, and continuous integration alignment. MetaBoost-only publish paths stay MetaBoost-only unless the recommendation shows they are the same kind of practice as Podverse.
- These reminders live in the Podverse repo because `./scripts/abcplan/run.sh` exists only there. MetaBoost has no abcplan runner.

### Repos in the first version

Question: Podverse and MetaBoost are in either way. Which other repos are wired in the first version?

Answer, in the operator's words: "We want Podverse and MetaBoost. I am unclear on how party time can fit into this, but I imagine there is some shared guidance and potentially continuous integration that can be shared with it. So I would like you to, if necessary, make separate plans to integrate it and weave it into those processes if possible, but also be honest and say if it's not worthwhile."

Apply that answer as follows.

- Day-one consumers are Podverse and MetaBoost only.
- PartyTime is an evaluation, not a day-one consumer. Shared guidance and shared CI are both in scope for that evaluation.
- If sharing with PartyTime is worthwhile, write one more bare reminder, same shape as the two above: `.llm/plans/active/partytime-shared-patterns/00-REQUEST.md`. It is a later set. It is not an implementation plan in this set.
- If sharing with PartyTime is not worthwhile, do not write that file. Say why in the area step's final message, in enough detail that a later reader can see what was considered.
- Boilerplate, metaboost-registry, metaboost.cc, k.podcastdj.com, podverse-ansible, and pv-nixos-flake are out of this set. Mention one only when a finding would be wrong if it were ignored. Do not plan work for them.

### How a repo loads the shared guidance

Question: must Podverse or MetaBoost, opened by itself, still load the shared guidance, or is a required folder in the Cursor workspace enough?

Answer, in the operator's words: "I am unsure about this one. I was thinking about somehow Podverse and MetaBoost would have as one of its guidance that the agent should refuse to proceed if the guidance is not present from the sibling repo. But I'm also still not sure if a sibling repo is the right architecture for this purpose, or if we need some sort of remotely hosted solution, although a remotely hosted solution doesn't seem ideal either because that will require constant publishing before the repos locally will use them. So I need you to recommend guidance here. Again, I am unsure if a sibling repo is even a good idea, but that is the simple idea I had in my head."

Apply that answer as follows.

- The sibling repo, the refuse-if-absent rule, and a remotely hosted store are hypotheses. None of them is chosen.
- Recommend the simplest reliable mechanism. Record it under `## Decisions` so the review step stops for the operator before Assemble writes implementation prompts.
- A mechanism that requires a publish before local checkouts pick up a guidance edit is a drawback the operator already named. Weigh it. Do not treat it as forbidden.
- Podverse wins where both repos have the same kind of practice. Guidance that applies to only one repo stays in that repo.

### Model for this set and its offshoots

Question: the planning run stopped because Opus is over its usage limit until 2026-12-03. Which model should this set use?

Answer, in the operator's words: "We should only use Grok 4.7. You should also mention this Grok 4.7 requirement in any other plans that are offshoots of this plan."

Apply that answer as follows.

- For this set and its offshoots, the only model is Cursor Grok 4.7, reasoning high. Fast stays off.
- This replaces the model choice in **abcplan** § Split and § Area plan, and in **copy-pasta-recommend-model**, for this set and its offshoots. Every planning step, every area step that step 01 inserts, every numbered plan's opening model line, and every implementation prompt Assemble writes is `Cursor Grok 4.7` with reasoning high.
- Step 01 writes that same lock into each offshoot reminder, quoting "We should only use Grok 4.7." The offshoots are `metaboost-practice-sweep`, `metaboost-ci-publish-align`, and `partytime-shared-patterns` when that reminder is written.
- A later planning or implementation run of an offshoot uses only Cursor Grok 4.7, reasoning high, for every prompt.

### Review of the first planning pass

The operator accepted the planner's recommendations, and said to continue: "Yes, and give me the instruct command I need to run." One choice changes. The store repo is public. Its name is `llm-guidance`. The earlier name `org-guidance` is not used, and `llm-org-guidance` is not used.

- Store and name. New repo `llm-guidance` (`github.com/podverse/llm-guidance`, branch `develop`).
- How a checkout loads it. Submodule at `llm-guidance/` plus one symlink per rule file, skill folder, and prompt.
- Missing store. The agent stops until `llm-guidance/MARKER` is readable.
- When the other checkout sees an edit. Immediately in the working tree you edited. The other consumer sees it after the submodule pointer moves.
- Visibility. Public. Podverse, MetaBoost, and PartyTime are public, so a private submodule would fail when those repos are cloned. Plan 10 creates the repo with `--public`.
- Which same-name files move. A file moves when the Podverse text is true in both repos after the listed edits. Files whose paths, schema numbers, or command catalogs differ stay in each repo.
- Package scope in a shared file. Shared text says `packages/<dir>` (and `@scope` in the config sample).
- Vocabulary and secrets. The shared vocabulary keeps the definition, `next`, `r`, `abcdeploysteps`, and `abcagentoptimize`. Podverse-only commands, the legacy app, livestreams, the rehearsal account, and mobile signing stay in Podverse files.
- Hook readme. `.cursor/hooks/CURSOR-HOOKS.md` stays in each repo. The store `hooks/` directory stays empty.
- PartyTime. Leave it unwired.
- Store additions. None. MetaBoost-only rules and skills stay in MetaBoost.
- Three remainder files. MetaBoost keeps local `abcmemory-vocabulary`, `operator-only-git-operations`, and `e2e-suite-title`.
- Plan length. All four places use the same check: past about 500 lines, see whether the plan is two changes.
- `single-readme` stays in MetaBoost.
- Worktree section. Do not add Podverse's `## Plan sets in a worktree` section to MetaBoost.

No second planning pass. The public flag is the only edit to the numbered plans from that review.

### Git writes for this run

Answer, in the operator's words: "I think this may be a case where I want to allow you to create a new repo and push changes to it. And I also may want to allow you to create branches for the Podverse and MetaBoost repos and commit and push to them with the changes needed to begin using this new shared org guidance repo. I don't want you to have to constantly ask the operator for this particular job to commit and push for you."

Apply that answer as follows. This is the explicit request for these commands. It does not authorize any other git write.

- Prompt 10 creates public `github.com/podverse/llm-guidance` and pushes `develop`.
- Podverse stays on the branch this worktree already uses, `feature/shared-org-guidance`. Do not create a second Podverse branch. Prompt 22 commits that branch and pushes it.
- Prompt 12 creates MetaBoost branch `llm/guidance` from `develop`. Prompt 43 commits that branch and pushes it.
- Prompt 40 pushes `llm-guidance` `develop` only when the MetaBoost checkout cannot see the store files yet, then fast-forwards that submodule.
- Prompts 11, 12, 20, 21, 23, 41, and 42 do not commit or push. They run beside other prompts in the same repo.
- No force push. No pull request. No merge. No push of `develop`, `staging`, or `main` on Podverse or MetaBoost. Those pushes are what start image publish.
- Prompt 43 does not commit the move of this plan set to `completed/`.

## Glossary

- ABC memory guidance: abcmemory. In Podverse that is `.cursor/skills/`, `.cursor/rules/`, `.cursor/prompts/`, `.cursor/hooks/`, `.cursor/hooks.json`, `.cursorrules`, and `.cursorignore`. `.llm/` is planning material, not abcmemory.
- MetaBoost: the `metaboost` repo, `github.com/podverse/metaboost`.
- Podverse monorepo: `github.com/podverse/podverse`.
- PartyTime: the `partytime` repo, `github.com/podverse/partytime`. The operator also said "party time".
- Podverse-LLM: a name the operator floated for a shared guidance repo. Not a chosen name.

## Orientation

Facts checked from the checkouts on 2026-11-28. All three app repos were on local branch `develop`.

- `github.com/podverse/podverse` remote `origin` is `git@github.com:podverse/podverse.git`. There is also a `suorcd` remote.
- `github.com/podverse/metaboost` remote `origin` is `git@github.com:podverse/metaboost.git`.
- `github.com/podverse/partytime` remote `origin` is `git@github.com:podverse/partytime.git`.
- The multi-root workspace is `org-shared/org.code-workspace`. On 2026-11-28 the workspace file was untracked, beside the checkouts, with folders podverse-ansible, partytime, podverse, metaboost, metaboost-registry, pv-nixos-flake, k.podcastdj.com, and metaboost.cc.
- `github.com/podverse/boilerplate` is checked out at `/Users/mitcheldowney/repos/pv/boilerplate`. It is not a folder in that workspace file.
- `/Users/mitcheldowney/repos/pv/podverse-mcp/README.md` describes an MCP server that turns the Podverse OpenAPI spec into tools that call the Podverse API. It is not a guidance store. Its git remote was not checked.
- Podverse abcplan runner: `scripts/abcplan/run.sh`. MetaBoost has no `scripts/abcplan/`.
- MetaBoost already completed earlier alignment sets that copied Podverse practices into MetaBoost. They are history, not the target. Start from today's `develop` in both repos. Opened for this request:
  - `.llm/plans/completed/metaboost-abcmemory-align/00-SUMMARY.md` — port Podverse `.cursor/` guidance into MetaBoost, keeping MetaBoost-only rules.
  - `.llm/plans/completed/metaboost-podverse-alignment/00-SUMMARY.md` — env, CI, linear migrations, k8s, docs.
  - `.llm/plans/completed/metaboost-ci-ops-align/00-SUMMARY.md` — GitHub Actions, Dependabot, publish workflows, keeping MetaBoost signing publish.
- Other completed MetaBoost set directories exist and were not opened: `metaboost-llm-workspace-align`, `metaboost-infra-env-align`, `metaboost-dev-scripts-align`, `metaboost-build-config-align`, `metaboost-process-alignment-followup`, `metaboost-podverse-parity-gaps`, `metaboost-llm-exports-reference-cleanup`, `remove-multi-llm-exports`.
- Open GitHub issues: `gh issue list` on `podverse/podverse` and `podverse/metaboost` with searches for this topic returned no issues.

## Issue

none. This set is agent guidance. **plan-github-issue** does not apply. A later set that changes product behavior searches open issues again before writing its plans.
