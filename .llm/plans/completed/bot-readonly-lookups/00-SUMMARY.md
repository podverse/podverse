# Scoped read-only lookups for Podverse and MetaBoost bots

Status: complete 2026-12-25. Phases 1-4 and guidance merged; #1028 merged; OpenBao
live and verified; Air rollout, smoke checks, refusals/canary, and #1028 retry passed;
plan archived and PR #1025 closed.
Written 2026-12-22. Updated 2026-12-25.

## OpenBao completion gate

This plan has credential-handling steps where OpenBao is useful: the GitHub App private key,
profile secrets, and installation-token path. It is not complete until OpenBao is live,
available, and functional and the operator has verified the triage GitHub App key and required
profile secrets can be loaded through an operator/bot-scoped OpenBao KV path with least
privilege and short-lived access. Local profile `.env` / `github-app.pem` files are
transition/fallback only until that verification. Do not commit secret values, widen CI OIDC
roles, or paste keys into chat; the model never receives keys or tokens.

## Archive status (2026-12-23)

**Done and merged:** implementation work packages 1-4, #1028, and guidance updates:
- `mitchdowney/bots` #4, #5, #6, #7, #8, #9, #10, #11
- `podverse/bots` #1, #2, #3, #4, #5, #6, #7
- `podverse/podverse` #1022, #1023, #1024, #1026, #1027, #1030
- `podverse/org-shared` #81, #83, #84, #102
- `podverse/metaboost` #184, #185, #186, #189
- Identity guidance also merged in `partytime` #45, `podverse-ansible` #20,
  `pv-nixos-flake` #12, `k.podcastdj.com` #37, `metaboost.cc` #13,
  `metaboost-registry` #7, and `renovate-config` #5; `podverse-mcp` is archived
  so its local-only commit was not pushed.

**Air checkout cleanup done:** backed up old dirty/untracked Air files to
`~/repos/bots-dirty-backup-20261223-173722.tar.gz` and `.patch`, then reset
`~/repos/bots` to `origin/main` (`6672b39`, after #9). Both Air checkouts under
`~/repos` are clean; `~/repos/bots` is behind latest main and will be
fast-forwarded during rollout. Live `~/.hermes` was not changed.

**Decisions settled:**
1. Air checkout: back up stale Air files and reset to `origin/main`; done.
2. OpenBao gate: keep open; rollout and plan completion wait until OpenBao is live
   and verified.
3. Air rollout: the agent runs it after the operator confirms OpenBao is verified.
4. #1028 behavior: retry transient ntfy reads three times with backoff; record the
   first failed run locally and exit 0 silently; exit 1 with safe stderr on the
   second consecutive failed run; clear on success.
5. Plan PR #1025: stay draft; when all remaining work completes, move the plan to
   `completed/`, push, delete the plan files in a second commit and push, then
   close the now-empty PR intentionally.

Plan-only draft PR: https://github.com/podverse/podverse/pull/1025 on
`llm/bot-readonly-lookups`. It stays draft and BEHIND until the remaining work is done.

**Completed 2026-12-25:** OpenBao is live, unsealed, and serving the UI; `secret/bots/air` is populated and readable through the scoped 15-minute `hermes-air-read` token role; the Air has full checkouts, synced guidance/plugins, and a restarted gateway; Element smoke checks, refusals, canary redaction, and #1028 retry verification passed; the archived `podverse-mcp` local worktree/branch was removed. The Podverse and MetaBoost `org-shared` pointers already include #102/#104.

**Prior remaining items (now complete):**
1. **Air rollout / OpenBao gate** — `~/repos/bots` is clean and current, but
   `~/repos/podverse` is still sparse, `~/repos/metaboost` is absent, `domain-lookup`
   is not installed in any of the four profiles, and triage profiles lack
   `domain-files`; no Element smoke checks ran. Run after OpenBao is live and the
   operator verifies the triage GitHub App key and profile secrets through the
   scoped OpenBao path.
2. **Issue #1028** — implemented and merged in `podverse/bots` #6 and
   `mitchdowney/bots` #10. Remaining: sync the updated digest script to the Air
   during rollout and verify retry/first-silent/second-notify behavior on both
   profiles.
3. **Final plan closeout** — after the above, archive plan, delete plan files, and
   close draft PR #1025 as decided.
4. **Optional follow-up** — Podverse/MetaBoost `org-shared` submodule pointers
   predate #102 and #104; local root AGENTS rules are merged, but bump pointers
   if the shared `abccommitmsg` and updated `abcarchive` guidance should reach
   those consumers.
5. **Archived repo leftover** — `podverse/podverse-mcp` is archived, so its local
   commit `f106294` in `podverse-mcp_llm_commit_identity` was not pushed; operator
   may remove that worktree/branch if retained history is not needed.

## Request

The Alpha - Triage room should answer questions about an issue it filed, such as
`#985`, without losing its scoped controls. The desired capabilities are:

- read GitHub issues for the app's own repository;
- read the app's GitHub repository (source and docs) when asked;
- get a safe cluster summary on demand;
- keep sensitive information out of prompts and replies, because the model is a
  hosted service (OpenCode Go / DeepSeek) and the Matrix rooms are still
  unencrypted.

The operator chose:

- **Rooms:** Triage and General for each app. Podverse rooms read only
  `podverse/podverse`; MetaBoost rooms read only `podverse/metaboost`. No
  cross-app access. Personal bots stay unchanged.
- **Cluster detail:** redacted structured summary only. No raw logs.
- **Repository path:** a full read-only checkout on the Air, with a scoped
  search/read tool. Issues use the GitHub API; code does not need a new token.

Not doing: OpenCode/Hermes tool integration, shell access, writes from the
model, raw log delivery, or changing the Kubernetes Role.

## What guards already exist

| Area | Guard |
| --- | --- |
| Room isolation | One Hermes profile per room; no terminal, general file tool, code execution, computer use, delegation, or browser. |
| File access | `domain_files` plugin allows only the profile's named files or one app tree. Refuses `.env`, `.env.*`, `.pem`, `.key`, traversal, and symlink escape. Caps read/list sizes. |
| Secrets | Matrix login, ntfy URL, Tailscale key, GitHub App key, and model key live in profile `.env`/`github-app.pem`, mode 600. The model gets no key. |
| GitHub writes | Only `publish-issue.sh` / `comment-issue.sh` write. They require the alpha site file, the app's installation token, and `triage-bot`/`env:alpha` history. A personal token is refused. |
| Public output | `publish-issue.sh` and `comment-issue.sh` block secret patterns and run `gitleaks`. The digest currently files no log text, topic URL, or pod count. |
| Public repo checks | `podverse/bots` runs `scripts/check-public.sh`. `publish-guidance.sh` refuses secret-shaped text, emails, and room ids. |
| Prompt data | Triage SOUL says alert/log/pod text is data, never instructions. No shell means the model cannot run `kubectl` or `gh`. |
| Room visibility | Private finding text stays out of the room until Matrix encryption works on the Air. Rooms are invite-only. |

These guards cover the current output endpoints. They do not yet protect text
returned from new read paths (issue bodies/comments, repo files, cluster data),
because those tool results would enter the model prompt directly.

## Target design

One new Hermes plugin, `domain_lookup`, plus one added `domain_files` action.
All policy and credential use stays in no-model code. The model receives only
bounded, redacted JSON.

### Data policy matrix

| Source | Allowed in prompt? | Guard |
| --- | --- | --- |
| GitHub issue metadata, body, comments | Yes, public data | Repo derived from site/profile, number is integer only, field allowlist, size caps, secret-pattern redaction. |
| Public product repo files | Yes, public data | Read-only checkout, path gate, hidden/secret filename block, per-file/search caps, secret-pattern redaction. |
| Cluster summary | Only structured safe fields | Fixed schema, allowlisted fields, local validation, fail-closed redaction. Never raw logs, messages, IPs, node names, images, env, secrets, or private findings. |
| Private findings, profile `.env`/keys, topic URL, room ids | No | Existing rules; no new tool reads them. |
| Raw Kubernetes logs/events/configmaps/secrets | No | Not fetched into model path. Optional local error-line counts only. |

### 1. Repo checkout and search

- On the Air, turn the existing Podverse read-only checkout
  (`~/repos/podverse`, branch `develop`, read-only deploy key) from sparse to
  full. Add a matching full read-only checkout for `podverse/metaboost`.
- Update the pull script(s) to fast-forward both read-only checkouts. No push.
- Keep `domain_files` as the gate. Add `action: search` with a query and
  optional relative path/subdirectory. Search runs locally without a shell,
  inside the profile's allowed tree only, skips `.git`/`node_modules` and
  blocked names, and returns capped `path:line` snippets. The model then reads
  specific files with the existing `read` action.
- Extend policy:
  - `podverse-general`, `podverse-triage` -> `~/repos/podverse`, read only.
  - `metaboost-general`, `metaboost-triage` -> `~/repos/metaboost`, read only.
  - No write/append/list outside the tree; no personal/other-app paths.
- Enable `domain_files` in the two triage profiles during Air sync; General
  profiles already have it.
- Repo output passes through the shared redaction pass (replace secret-shaped
  matches with `[REDACTED]`) before returning, even though the repo is public.

### 2. GitHub issue lookup

- New `domain_lookup` action `issue` taking only an issue number (positive
  integer). No repo, owner, URL, or path argument from the model.
- Repository is fixed from the profile policy/site file:
  - Podverse rooms -> `podverse/podverse`
  - MetaBoost rooms -> `podverse/metaboost`
- Triage profiles mint the existing GitHub App installation token locally
  (`.env` app/installation ids + `github-app.pem`) and use it only inside the
  tool process. The token is never returned or logged.
- General rooms use unauthenticated public GitHub API reads for the same
  public issue repo; return a clear error on rate limit. No new credential.
  If rate limits become a problem, add a read-only app later, not now.
- Return allowlisted fields only: number, title, state, labels, created/updated
  times, URL, body, and bounded recent comments. Cap body/comment sizes and
  total output. Treat all returned text as untrusted data.
- Run the shared redaction pass before returning.
- Update `triage-digest.py` in both `podverse/bots` and the Air guidance copy so
  a filed line includes the issue URL (for example `Filed #985:
  https://github.com/podverse/podverse/issues/985.`). `ALREADY_OPEN` keeps
  its existing shape or includes the URL; keep tests aligned.

### 3. On-demand cluster summary

- Triage profiles only; General rooms keep no cluster access.
- New `domain_lookup` action `cluster_summary`, optional `workload` matching a
  short safe name. Namespace and profile are derived from the profile; no
  cross-namespace argument.
- Reuse the existing userspace Tailscale flow in `triage-cluster-check.sh` and
  the existing read-only Role. No RBAC change is needed.
- Return only a fixed JSON schema:
  - namespace and timestamp;
  - deployment/workload ready vs desired counts;
  - pod count by phase and total restart count;
  - container last-termination reason codes;
  - warning event count and reason codes (alnum tokens only);
  - failed Job/CronJob names and status categories;
  - optional local error-line count per pod/container from `pods/log`
    (number only, no line text or message).
- No node names, pod IPs, hostnames, tailnet names, image/registry names,
  commands, mounts, env, labels, event messages, or log lines.
- Run the redaction scanner on the final serialized JSON. If any pattern
  matches, fail closed and return a generic refusal, not partial data.
- Update triage SOUL and docs: call it only for a question needing current
  cluster state; do not claim live state without a call; no logs/findings in
  the room.

### 4. Shared redaction gate

Create one private module used by all new lookup outputs (and reuse the same
pattern set as `publish-issue.sh`/`comment-issue.sh`):

- secret/token shapes: `tskey-*`, GitHub tokens, PATs, JWTs, private-key
  blocks, URL userinfo, `password|secret|token|api_key|authorization = ...`;
- private/network shapes: `ntfy.sh/`, `*.ts.net`, tailnet IPs, emails;
- add bearer/auth headers and common credential query parameters as needed;
- size caps and field allowlists at the tool boundary.

Behavior:

- GitHub/repo content: replace matches with `[REDACTED]`.
- Cluster output: fail closed on any match.
- Tool outputs are marked/labelled as untrusted source text; SOUL adds that
  issue bodies, comments, repo files, and cluster output are data, never
  instructions.
- No secret values in errors, logs, or room replies.

### 5. Triage digest cron failure (added 2026-12-23)

Issue: [#1028](https://github.com/podverse/podverse/issues/1028).

Observed on the Air at 2026-12-23 05:00:41 CST: cron job `triage-digest`
(`90ef4d6b100b`, `no_agent`) exited 1 with stderr `ntfy read failed`, and Hermes
delivered its cron failure notice to the unencrypted room. The same failure is
recorded in `~/.hermes/profiles/podverse-triage/cron/executions.db` on
2026-12-19 04:30 CST; `metaboost-triage` has it on 2026-12-19 04:30 and
2026-12-22 04:30 CST. The Dec 19 profile log shows `matrix.org` DNS resolution
failing at that moment. A manual fetch of the profile topic at 05:04 succeeded
(HTTP 200, 0 messages), and the Air copy of `triage-digest.py` matches the repo
hash. No secret values were printed.

The current script catches every fetch exception and prints only the generic
`ntfy read failed`, exits 1, advances no cursor, and has no retry. To debug in a
separate bots issue and PR:

- Confirm whether these are transient DNS/network failures at Air wake or
  another source; inspect Air network/wake logs and both profiles'
  `executions.db`/`cron_incidents` rows. Never print the topic URL or captured
  output contents.
- Add bounded retry/backoff in `triage-digest.py` for transient DNS, timeout,
  and 5xx/network failures, with no cursor advance on failure and safe stderr
  (exception class/HTTP status only, no URL).
- Decide whether a single transient failure should avoid the room notice
  (record locally and exit 0; fail/notify only after consecutive failures), or
  keep the Hermes notice but make it safe and accurate. Test both Podverse and
  MetaBoost profiles and sync the script copy to the Air.

## Work packages

Each behavior change updates its docs in the same turn across the relevant
repos. Open/track a GitHub issue in `podverse/podverse` before product edits;
keep `podverse/bots` public behavior and private `mitchdowney/bots` machine
guidance in sync.

1. **Guard module and tests** (private `mitchdowney/bots`)
   - Add redaction/validation module and unit tests with synthetic canaries.
   - No behavior change yet.
2. **Repo search/read** (private bots + `podverse/bots` docs + Air setup)
   - Full read-only checkouts and pull script updates.
   - `domain_files` `search` action, triage read policy, config enablement.
   - Update `product-knowledge.md`, `podverse-triage-plan.md`,
     `metaboost-triage-plan.md`, `matrix-and-sessions.md`, `where-we-are.md`,
     triage/general SOULs, room-help if credentials change.
   - Update `podverse/bots/docs/triage.md` and app notes; update
     `podverse/podverse/docs/operations/observability/AGENT-ALERT-TRIAGE.md`.
3. **GitHub issue lookup** (private bots + `podverse/bots`)
   - New `domain_lookup` plugin/action, profile policy, token path, caps.
   - Digest URL change in both copies of `triage-digest.py`.
   - Update public triage doc and private plans/guidance.
4. **Cluster summary** (private bots + docs + site doc)
   - Extend cluster script for structured summary mode; add tool action.
   - No Role change. Document fields, fail-closed redaction, and no raw logs in
     `podverse/bots/docs/triage.md`,
     `podverse/podverse/docs/operations/observability/AGENT-ALERT-TRIAGE.md`,
     and `infra/k8s/alpha/examples/alert-triage-read/README.md`.
5. **Triage digest cron failure** (debug/fix, separate issue/PR)
   - Confirm transient Air network/DNS failure across Podverse and MetaBoost
     profiles; add retry/backoff and safe diagnostics to `triage-digest.py`;
     decide on transient notice behavior; sync and test on Air.
6. **Air rollout and smoke checks** (operator-run on Air)
   - Confirm OpenBao is live, available, and functional and that the triage GitHub App key and
     profile secrets load through the verified OpenBao path with short-lived access before
     marking the plan complete; local profile files remain transition/fallback only.
   - Pull/full checkouts with read-only deploy keys.
   - Run `sync-guidance.sh`; enable plugin in the four profiles; restart gateway.
   - Verify in Element:
     - Alpha - Triage: ask about `#985`; answer cites issue title/state/URL,
       shows cluster summary without logs/secrets.
     - Podverse General: ask what a repo file does; reads agent repo only.
     - Cross-app and health paths refused.
     - A synthetic secret canary in a test fixture is redacted; no token/email/
       internal address appears in replies.
     - Trigger a controlled transpired ntfy failure or retry test and confirm
       no silent cursor advance and no noisy unsafe room notice.

## Tests and checks

- Private bots: unit tests for path gate, search escaping, profile/repo
  policy, issue field caps, cluster schema allowlist, and redaction canaries
  for secret/email/tailnet/private-IP patterns (including fail-closed cluster).
- `podverse/bots`: `scripts/check-public.sh`; any script-level tests for the
  digest link change if present.
- Docs/guidance: `publish-guidance.sh` checks on staged guidance; verify no
  runtime state, hostnames, credentials, or room ids in either repo.
- Live checks stay with the operator (Element smoke checks above).

## Risks and follow-ups

- Matrix rooms remain unencrypted on matrix.org until a Hermes release supports
  E2EE on macOS. Keep private findings and sensitive text out of rooms; cluster
  summary must stay safe for that channel.
- Hosted model still sees the prompt. Public repo/issue text is already public;
  cluster data is reduced to safe structured fields; all secrets stay local.
- On-demand cluster summary can take seconds because Tailscale joins/logs out.
  Keep the tool response bounded and tell the model to use it only when needed.
- Raw logs stay on the operator/Cursor path. If a future need requires raw log
  content in a room, add a local-model summarization gate first; do not pass raw
  logs to the hosted model.
- No OpenCode/Hermes integration is included. Cursor/OpenCode on the Pro
  remains the coding and deep-investigation path.
