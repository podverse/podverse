# Org-shared: org-wide repo, labels, terminals, tokens, and guidance merge

This set creates `org-shared`, one repo for files that belong to the whole organization rather
than to one product. It then moves org-wide things into it one phase at a time. Each numbered plan
is a separate work item that the operator verifies before starting the next one.

The set starts in the Podverse repo because `org-shared` does not exist yet. Plan 01 moves the
whole directory to `org-shared/.llm/plans/active/org-shared/`. The relative path stays the same,
so every reference in these files keeps working after the move. From plan 02 on, work from the
`org-shared` checkout.

## Naming

Read `rules/org-naming.mdc` in the llm-guidance repo. Org-wide repos, packages, docs, and tabs
are `org-*`. "Podverse" or "PV" means only the Podverse monorepo. npm packages are
`@podverse/org-*`, because `@podverse` is the npm account the org owns.

## Layout on disk

All repos are sibling checkouts in one parent directory. This set calls it `PV_ROOT`
(`~/repos/pv` on the operator's machine). From the Podverse root, a sibling is `../<repo>`.

| Repo                | Role after this set                                                    |
| ------------------- | ---------------------------------------------------------------------- |
| `org-shared`        | New. Org docs, labels, terminals, workspace file, npm packages, guidance |
| `podverse`          | Podverse monorepo                                                      |
| `metaboost`         | MetaBoost monorepo                                                     |
| `llm-guidance`      | Merged into `org-shared/llm/` by plan 07, then archived                |
| `agent-tools`       | Merged into `org-shared/agent-tools/` by plan 08, then archived        |
| `pv-dev-env`        | Renamed to `org-dev-env` by plan 09. Stays a separate repo             |
| `renovate-config`   | Stays separate. Renovate resolves `github>podverse/renovate-config`    |
| `partytime`         | Stays separate (published parser library)                              |
| `pv-nixos-flake`    | Stays separate                                                         |

## Repos in scope for org-wide labels and guidance

podverse, metaboost, partytime, pv-nixos-flake, pv-dev-env (later org-dev-env),
renovate-config, llm-guidance and agent-tools until they are archived, and org-shared.

Out of scope: podverse-ansible, the `v4v-io` repos (metaboost-registry, metaboost.cc), the
operator's personal `k.podcastdj.com`, and v4 repos that will be archived after the v5 launch.

## Findings this set acts on

- **Labels drift.** podverse has the 34 labels from `scripts/github/setup-all-labels.sh` plus
  `major`. metaboost has the same script but lacks `major`, `env:*`, and `triage-bot` on GitHub.
  llm-guidance, agent-tools, pv-dev-env, and renovate-config share a smaller 13-label set.
  partytime and pv-nixos-flake carry bounty-style labels. Each monorepo keeps its own copy of the
  label script and of `docs/repo-management/GITHUB-LABELS.md`.
- **`major` is undocumented.** Only `podverse/renovate.json` adds it (a `packageRules` entry with
  `matchUpdateTypes: ["major"]`). `metaboost/docs/repo-management/RENOVATE.md` says majors get
  the label, but MetaBoost's config never adds it.
- **Terminals.** `podverse/.vscode/terminals.json` (27 tabs) already serves as the org list when
  `pv.code-workspace` is open. It holds tabs for MetaBoost, partytime, llm-guidance, and
  agent-tools. `pv.code-workspace` lives in `PV_ROOT` and is not in any repo.
- **Design tokens.** Podverse keeps themes twice: SCSS in `packages/ui/src/styles/_themes.scss`
  and `_variables-root.scss`, and a TypeScript copy in `packages/design-tokens/src/tokens.ts` for
  mobile. MetaBoost uses different names (`--color-bg` on `[data-theme]`) and 3 themes.
- **No existing plan** covers org-wide UX components. `pv-dev-env` is a dev data stack, not
  shared files, so it stays its own repo.

## Decisions

- One repo, `org-shared`, committed on `main` with no pull requests (a trunk repo, like
  llm-guidance today).
- Labels: a core set on every in-scope repo, plus a `monorepo` profile for podverse and
  metaboost. The sync script reports labels that are not in the org list and never deletes them.
- `major` moves into the shared Renovate preset.
- Tokens: `@podverse/org-tokens` uses Podverse's semantic names and adds two shared themes from
  MetaBoost's gray palette: `graphite` (MetaBoost's default) and `graphite-light`. Podverse offers
  them as options.
- Components stay in each monorepo until plan 10 or 11 says otherwise.
- llm-guidance merges into `org-shared/llm/`. Consumers mount the submodule at `org-shared/`
  and relink once.
- agent-tools merges into `org-shared/agent-tools/`.
- pv-dev-env is renamed `org-dev-env` after its integration branches merge.

## Phase order

Run the plans in this order. Wait for the operator to verify each one before the next.

| Plan | File                               | Depends on              | Kind      |
| ---- | ---------------------------------- | ----------------------- | --------- |
| 01   | `01-create-org-shared.md`          | rule `org-naming` pushed | now       |
| 02   | `02-org-labels.md`                 | 01                      | now       |
| 03   | `03-org-terminals-workspace.md`    | 01                      | now       |
| 04   | `04-org-tokens-package.md`         | 01                      | now       |
| 05   | `05-podverse-adopt-tokens.md`      | 04 published to npm     | now       |
| 06   | `06-metaboost-adopt-tokens.md`     | 04 published to npm     | now       |
| 07   | `07-merge-llm-guidance.md`         | 01                      | now       |
| 08   | `08-merge-agent-tools.md`          | 07                      | now       |
| 09   | `09-rename-pv-dev-env.md`          | 08, integration merged  | now       |
| 10   | `10-shared-web-components.md`      | 05, 06                  | future    |
| 11   | `11-shared-react-native.md`        | 05                      | future    |
| 12   | `12-org-constants.md`              | 04                      | future    |

02, 03, and 04 touch different files and may run in any order. 05 and 06 may run in parallel
after 04 is published. 07 changes the submodule in both monorepos, so do not run it while 05 or
06 has uncommitted work.

"Future" plans describe the work and the conditions for starting it. An agent given a future plan
writes a detailed plan in its place first and stops for the operator. It does not implement.

## Rules for every plan in this set

- Git is operator-only. Leave changes in the working tree and end with fish-safe `git` and `gh`
  commands. No heredocs in operator blocks. Name the branch in every push.
- `org-shared`, llm-guidance, agent-tools, and pv-dev-env commit on `main`. Every other repo uses
  a `<type>/<slug>` branch from `develop` and a pull request into `develop`.
- A plan that changes Podverse behavior files a GitHub issue first (`plan-github-issue`). Plans
  that only move guidance, docs, or tooling do not.
- A Podverse or MetaBoost change to a shipped surface adds a release scratchpad entry
  (`release-notes-scratchpad`).
- Do not run Podverse or MetaBoost tests. End with the operator's verification commands.
  `org-shared` packages are the exception: the agent runs their build and tests, because the
  generated output is the deliverable.
- When a step needs the operator (create a repo, publish, push), stop and say exactly what to run.
- Mark the plan done in `COPY-PASTA.md` and move the plan file to the matching
  `.llm/plans/completed/org-shared/` path.
