#!/usr/bin/env bash
# Finishes open Renovate pull requests under plan-runner (sibling org-shared checkout): one
# fresh Cursor agent per pull request that needs work, each in its own worktree on that
# renovate/* branch.
#
# The Dependency Dashboard is never edited. Open Renovate PRs are the input. A PR counts only
# when its user is the Mend Renovate GitHub App (renovate[bot], id 29139614). A login that
# merely contains "renovate" is refused. A PR is green and skipped when all of these hold:
#   - its newest <!-- abcrenovate head=<sha> --> comment names the current head SHA
#   - GitHub does not report a merge conflict with the base branch
#   - no check on the head commit failed
# A branch listed under ## in scripts/abcrenovate/deferred.md is deferred (no agent, no
# comment, no close). The open pull request stays the tracking.
# Anything else is a candidate. When more than one Renovate PR is open, a read-only ordering
# agent decides which candidates must wait for another PR (or a dashboard approval) first.
# Only the ready ones get an upgrade agent. A PR whose checks are still running is skipped
# until they finish.
#
# Usage: ./scripts/abcrenovate/run.sh [--dry-run] [--resume 'msg'] [--clear] [--stop-after NN]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

usage() {
  echo "Usage: ./scripts/abcrenovate/run.sh [--dry-run] [--resume 'msg'] [--clear] [--stop-after NN]" >&2
}

RUNNER_DIR="$(cd "$REPO_ROOT/.." && pwd)/org-shared/agent-tools/plan-runner"
RUNNER="$RUNNER_DIR/run-plan-set.mjs"
ACTIVE_DIR=".llm/plans/active"
SEP=$'\x1f'

if [ ! -f "$RUNNER" ]; then
  echo "plan-runner not found at $RUNNER. Clone org-shared next to this repo." >&2
  exit 1
fi
if [ ! -d "$RUNNER_DIR/node_modules" ]; then
  echo "Install plan-runner first: npm --prefix ../org-shared/agent-tools/plan-runner install" >&2
  exit 1
fi
if ! command -v node >/dev/null 2>&1; then
  echo "node is not on PATH. Run from the repo root with direnv loaded." >&2
  exit 1
fi
if ! command -v gh >/dev/null 2>&1; then
  echo "gh is not on PATH." >&2
  exit 1
fi
if ! gh auth status >/dev/null 2>&1; then
  echo "gh is not authenticated. Run: gh auth login" >&2
  exit 1
fi
if ! command -v jq >/dev/null 2>&1; then
  echo "jq is not on PATH." >&2
  exit 1
fi

set_is_open() {
  grep -q '^- \[ \] \*\*' "$ACTIVE_DIR/$1/COPY-PASTA.md" 2>/dev/null
}

# Continues an upgrade set only. An abcrenovate-order-* set is one-shot and is redone on the
# next run when it left no order.json.
find_open_set() {
  local found="" dir name
  for dir in "$ACTIVE_DIR"/abcrenovate-*/; do
    [ -d "$dir" ] || continue
    name="$(basename "$dir")"
    case "$name" in
      abcrenovate-order-*) continue ;;
    esac
    if set_is_open "$name"; then
      found="$name"
    else
      rm -rf "$dir"
    fi
  done
  echo "$found"
}

escape_md() {
  printf '%s' "$1" | sed 's/`/\\`/g'
}

# Prints the SHA in the newest abcrenovate marker comment on the PR, or nothing.
latest_marker() {
  gh api "repos/{owner}/{repo}/issues/$1/comments" --paginate \
    --jq '.[] | select(.body | test("<!-- abcrenovate head=[0-9a-f]+ -->")) | .body | capture("<!-- abcrenovate head=(?<sha>[0-9a-f]+) -->").sha' \
    2>/dev/null | tail -n 1
}

# Mend Renovate GitHub App: https://github.com/apps/renovate
# gh pr list reports this app as app/renovate. The pull request user is renovate[bot].
# Same check as operator-only-git-operations (Renovate account).
RENOVATE_BOT_LOGIN='renovate[bot]'
RENOVATE_BOT_ID='29139614'

# Prints ok, or "<login> id=<id> type=<type>" when the pull request user is someone else.
# A failed lookup prints a missing author so the caller skips the pull request.
renovate_author_status() {
  local number="$1" login id type
  IFS=$'\t' read -r login id type < <(
    gh api "repos/{owner}/{repo}/pulls/$number" \
      --jq '[.user.login // "missing", ((.user.id // "missing") | tostring), (.user.type // "missing")] | @tsv' \
      2>/dev/null || printf 'missing\tmissing\tmissing\n'
  )
  if [ "$login" = "$RENOVATE_BOT_LOGIN" ] && [ "$id" = "$RENOVATE_BOT_ID" ] && [ "$type" = "Bot" ]; then
    printf 'ok'
    return 0
  fi
  printf '%s id=%s type=%s' "${login:-missing}" "${id:-missing}" "${type:-missing}"
}

# Prints the first body paragraph under ## <branch> in deferred.md, or nothing.
# A missing file, or a branch with no heading, means the pull request is not deferred.
deferred_reason() {
  local branch="$1" file="$SCRIPT_DIR/deferred.md"
  [ -f "$file" ] || return 0
  awk -v branch="$branch" '
    $0 == "## " branch { in_section = 1; next }
    in_section && /^## / { exit }
    in_section && /^[[:space:]]*$/ {
      if (started) exit
      next
    }
    in_section {
      if (started) printf " "
      printf "%s", $0
      started = 1
    }
    END { if (started) printf "\n" }
  ' "$file"
}

worktree_dir() {
  local slug
  slug="$(printf '%s' "$1" | tr '/-' '__')"
  printf '%s/%s_%s' "$(cd "$REPO_ROOT/.." && pwd)" "$(basename "$REPO_ROOT")" "$slug"
}

# A finished abcrenovate step leaves nothing unpushed. A leftover worktree from an earlier run
# is reset to the remote branch so the next agent starts from what the PR shows.
reset_leftover_worktree() {
  local branch="$1" dir ahead
  dir="$(worktree_dir "$branch")"
  [ -d "$dir" ] || return 0
  git -C "$dir" rev-parse --git-dir >/dev/null 2>&1 || return 0
  git -C "$dir" fetch --quiet origin "$branch"
  if [ -n "$(git -C "$dir" status --porcelain --ignore-submodules=all)" ]; then
    echo "  $dir has uncommitted changes. Leave it clean or remove it, then run again." >&2
    return 1
  fi
  ahead="$(git -C "$dir" log --oneline "origin/$branch..HEAD")"
  if [ -n "$ahead" ]; then
    echo "  Resetting $dir to origin/$branch; dropping unpushed commits:"
    printf '%s\n' "$ahead" | sed 's/^/    /'
  fi
  git -C "$dir" reset --quiet --hard "origin/$branch"
}

# Prints "number title branch" lines for every open Renovate PR except the given number.
other_open_prs_text() {
  local except="$1" number title _url branch
  while IFS="$SEP" read -r number title _url branch _rest; do
    [ -z "${number:-}" ] && continue
    [ "$number" = "$except" ] && continue
    printf '#%s %s (%s)\n' "$number" "$title" "$branch"
  done <"$TMP_LIST"
}

append_prompt() {
  local out="$1" i="$2" number="$3" title="$4" url="$5" branch="$6" head="$7" labels="$8"
  local reasons="$9" failing="${10}"
  local title_esc id others
  title_esc="$(escape_md "$title")"
  id="$(printf '%02d' "$i")"
  others="$(other_open_prs_text "$number")"
  {
    printf -- '- [ ] **%s — #%s %s**\n' "$id" "$number" "$title_esc"
    echo
    echo "**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high"
    echo
    echo "**Worktree:** \`$branch\`"
    echo
    echo '**Setup:** git fetch --quiet origin develop && git -C org-shared fetch --quiet origin && git -C org-shared checkout --quiet --detach "$(git rev-parse origin/develop:org-shared)"'
    echo
    echo "**Setup:** make sandbox_deps (container-owned Linux node_modules)"
    echo
    echo "**Git:** push"
    echo
    echo '```'
    echo "You are step $id of an abcrenovate run. Follow"
    echo 'org-shared/llm/skills/abcrenovate/SKILL.md § Runner step in full.'
    echo
    echo "Pull request: #$number"
    echo "URL: $url"
    echo "Branch: $branch"
    echo "Head SHA: $head"
    echo "Title: $title"
    echo "Labels: ${labels:-none}"
    echo "Why this run: $reasons"
    if [ -n "$failing" ]; then
      echo "Failing checks: $failing"
    fi
    echo "Other open Renovate pull requests:"
    if [ -n "$others" ]; then
      printf '%s\n' "$others"
    else
      echo "(none)"
    fi
    echo
    echo 'Start from the reasons above. Commit and push only this branch when there are'
    echo 'changes. Leave a ready-to-merge comment with the abcrenovate head marker for the'
    echo 'pushed head. Do not merge. Do not edit the Dependency Dashboard.'
    echo '```'
    echo
  } >>"$out"
}

write_header() {
  local out="$1" set_name="$2"
  {
    echo "# abcrenovate run $set_name"
    echo
    echo "Generated by \`./scripts/abcrenovate/run.sh\`. One agent per Renovate pull request"
    echo "that needs work. Follow org-shared/llm/skills/abcrenovate/SKILL.md § Runner step. Do"
    echo "not edit the Dependency Dashboard. Do not merge."
    echo
    echo "**Optional — run the set unattended (Root tab):**"
    echo "\`./scripts/abcrenovate/run.sh\`. It stops at the first blocker; see the plan-runner"
    echo "README to resume."
    echo
    echo "## Renovate pull requests"
    echo
  } >"$out"
}

write_order_prompt() {
  local out="$1" art_dir="$2" queued_csv="$3"
  {
    echo "# abcrenovate ordering pass"
    echo
    echo "Generated by \`./scripts/abcrenovate/run.sh\`. Read-only. Follow"
    echo "org-shared/llm/skills/abcrenovate/SKILL.md § Order of upgrades."
    echo
    echo "## Order"
    echo
    echo '- [ ] **01 — Order of upgrades**'
    echo
    echo "**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high"
    echo
    echo '```'
    echo 'You are the abcrenovate ordering pass. Follow'
    echo 'org-shared/llm/skills/abcrenovate/SKILL.md § Order of upgrades in full.'
    echo
    echo "Context file: $art_dir/prs.json"
    echo "Write decisions to: $art_dir/order.json"
    echo "Queued pull request numbers (each needs exactly one decision): $queued_csv"
    echo
    echo 'Read the context file. Use only read-only commands (gh pr view, gh pr diff,'
    echo 'npm view, reading files). Do not edit files under the repo except writing'
    echo 'order.json at the path above. Do not commit, push, merge, or edit the'
    echo 'Dependency Dashboard.'
    echo
    echo 'When order.json is written and valid per the skill, end with'
    echo 'RUNNER-STATUS: DONE. When you cannot decide, end with'
    echo 'RUNNER-STATUS: BLOCKED — <reason> and do not write a partial order.json.'
    echo '```'
    echo
  } >"$out"
}

# Builds .artifacts/abcrenovate/<ts>/prs.json from every open Renovate PR.
write_prs_context() {
  local art_dir="$1" number title url branch head labels mergeable running failing
  local status reasons files body dashboard_json dash_number
  mkdir -p "$art_dir"
  : >"$art_dir/prs-items.jsonl"

  while IFS="$SEP" read -r number title url branch head labels mergeable running failing; do
    [ -z "${number:-}" ] && continue
    status="green"
    reasons=""
    if grep -q "^${number}${SEP}" "$QUEUE" 2>/dev/null; then
      status="queued"
      reasons="$(awk -F "$SEP" -v n="$number" '$1 == n { print $7; exit }' "$QUEUE")"
    fi
    files="$(gh pr diff "$number" --name-only 2>/dev/null || true)"
    body="$(gh pr view "$number" --json body --jq '.body // ""')"
    jq -n \
      --argjson number "$number" \
      --arg title "$title" \
      --arg url "$url" \
      --arg branch "$branch" \
      --arg head "$head" \
      --arg labels "$labels" \
      --arg mergeable "$mergeable" \
      --arg status "$status" \
      --arg reasons "$reasons" \
      --arg failing "$failing" \
      --arg files "$files" \
      --arg body "$body" \
      '{
        number: $number,
        title: $title,
        url: $url,
        branch: $branch,
        head: $head,
        labels: (if $labels == "" then [] else ($labels | split(",")) end),
        mergeable: $mergeable,
        status: $status,
        reasons: $reasons,
        failing_checks: $failing,
        files: ($files | split("\n") | map(select(length > 0))),
        body: $body
      }' >>"$art_dir/prs-items.jsonl"
  done <"$TMP_LIST"

  dashboard_json='null'
  dash_number="$(gh issue list --state open --limit 20 --json number,title \
    --jq '.[] | select(.title == "Dependency Dashboard") | .number' | head -n 1 || true)"
  if [ -n "${dash_number:-}" ]; then
    dashboard_json="$(gh issue view "$dash_number" --json number,title,body,url)"
  fi

  jq -n \
    --slurpfile items <(jq -s '.' "$art_dir/prs-items.jsonl") \
    --argjson dashboard "$dashboard_json" \
    '{ pull_requests: $items[0], dependency_dashboard: $dashboard }' \
    >"$art_dir/prs.json"
  rm -f "$art_dir/prs-items.jsonl"
}

# Validates order.json. Prints ready numbers (one per line) to stdout. Prints waits and
# needs-dashboard lines to stderr. Returns non-zero when invalid.
validate_order_json() {
  local order_file="$1" art_dir queued_file open_file
  local err ready_tmp
  err="$(mktemp)"
  ready_tmp="$(mktemp)"
  queued_file="$(mktemp)"
  open_file="$(mktemp)"

  awk -F "$SEP" 'NF { print $1 }' "$QUEUE" | sort -u >"$queued_file"
  awk -F "$SEP" 'NF { print $1 }' "$TMP_LIST" | sort -u >"$open_file"

  if [ ! -f "$order_file" ]; then
    echo "order.json missing at $order_file" >&2
    rm -f "$err" "$ready_tmp" "$queued_file" "$open_file"
    return 1
  fi
  if ! jq -e '.decisions | type == "array"' "$order_file" >/dev/null 2>&1; then
    echo "order.json must have a decisions array" >&2
    rm -f "$err" "$ready_tmp" "$queued_file" "$open_file"
    return 1
  fi

  # Exactly one decision per queued PR; states and on[] shape.
  jq -r --slurpfile queued <(jq -R . <"$queued_file" | jq -s 'map(tonumber)') '
    .decisions as $d
    | ($d | map(.number) | unique) as $nums
    | if ($d | length) != ($d | map(.number) | unique | length) then
        "duplicate decision number"
      elif ($nums | length) != ($queued[0] | length) then
        "decision count does not match queued pull requests"
      elif ($nums | sort) != ($queued[0] | sort) then
        "decisions must cover exactly the queued pull request numbers"
      else
        empty
      end
    ,
    ($d[]
      | if (.state != "ready" and .state != "waits" and .state != "needs-dashboard") then
          "bad state for #\(.number): \(.state // "missing")"
        elif .state == "waits" and ((.on // []) | length) == 0 then
          "waits decision for #\(.number) needs a non-empty on array"
        elif .state == "waits" and ((.on // []) | map(type != "number") | any) then
          "waits decision for #\(.number) has a non-number in on"
        elif .state == "ready" and ((.on // []) | length) > 0 then
          "ready decision for #\(.number) must not have on"
        elif (.state == "waits" or .state == "needs-dashboard") and ((.reason // "") | length) == 0 then
          "\(.state) decision for #\(.number) needs a reason"
        else
          empty
        end)
  ' "$order_file" >"$err" || true

  if [ -s "$err" ]; then
    cat "$err" >&2
    rm -f "$err" "$ready_tmp" "$queued_file" "$open_file"
    return 1
  fi

  # Every on[] entry is an open Renovate PR; no self-wait.
  jq -r --slurpfile open <(jq -R . <"$open_file" | jq -s 'map(tonumber)') '
    .decisions[]
    | select(.state == "waits")
    | . as $row
    | (.on // [])[]
    | if . == $row.number then
        " #\($row.number) waits on itself"
      elif ([.] | inside($open[0]) | not) then
        " #\($row.number) waits on #\(.) which is not an open Renovate pull request"
      else
        empty
      end
  ' "$order_file" >"$err" || true

  if [ -s "$err" ]; then
    cat "$err" >&2
    rm -f "$err" "$ready_tmp" "$queued_file" "$open_file"
    return 1
  fi

  # Cycle detection among waits edges (only edges to other queued PRs matter for a cycle
  # inside this run; edges to green PRs cannot cycle back through decisions).
  if ! jq -e --slurpfile queued <(jq -R . <"$queued_file" | jq -s 'map(tonumber)') '
    .decisions as $d
    | ($queued[0]) as $q
    | reduce ($d[] | select(.state == "waits") | {n: .number, on: (.on // [])}) as $e
        ({};
          .[$e.n | tostring] = [ $e.on[] | select([.] | inside($q)) ])
    | . as $adj
    | def dfs($node; $path):
        if ($path | index($node)) then
          [$path[], $node]
        else
          (($adj[$node | tostring] // [])
            | map(dfs(.; $path + [$node]))
            | map(select(length > 0))
            | .[0] // [])
        end;
    [ $q[] | dfs(.; []) | select(length > 0) ] as $cycles
    | if ($cycles | length) > 0 then
        error("cycle: " + ($cycles[0] | map("#\(.)") | join(" -> ")))
      else
        true
      end
  ' "$order_file" >/dev/null 2>"$err"; then
    sed 's/^jq: error.*: //' "$err" >&2 || cat "$err" >&2
    rm -f "$err" "$ready_tmp" "$queued_file" "$open_file"
    return 1
  fi

  jq -r '.decisions[] | select(.state == "ready") | .number' "$order_file" >"$ready_tmp"

  jq -r '.decisions[] | select(.state == "waits")
    | "Waiting #\(.number): waits on \(
        (.on // []) | map("#\(.)") | join(", ")
      ) — \(.reason)"' "$order_file" >&2 || true
  jq -r '.decisions[] | select(.state == "needs-dashboard")
    | "Needs dashboard #\(.number): \(.reason)
  Approve that update on the Dependency Dashboard, then run again. This script never checks the box."' \
    "$order_file" >&2 || true

  cat "$ready_tmp"
  rm -f "$err" "$ready_tmp" "$queued_file" "$open_file"
  return 0
}

run_ordering_pass() {
  local art_dir="$1" order_set order_pasta queued_csv
  order_set="abcrenovate-order-$(date +%Y%m%d-%H%M%S)"
  mkdir -p "$ACTIVE_DIR/$order_set"
  order_pasta="$ACTIVE_DIR/$order_set/COPY-PASTA.md"
  queued_csv="$(awk -F "$SEP" 'NF { printf "%s%s", (NR>1 ? "," : ""), $1 } END { print "" }' "$QUEUE")"

  write_prs_context "$art_dir"
  write_order_prompt "$order_pasta" "$art_dir" "$queued_csv"
  echo "Ordering pass: $order_set (context $art_dir/prs.json)"
  # Not --worktrees: one read-only agent in the main checkout. No git push.
  if ! node "$RUNNER" "$order_set"; then
    echo "Ordering pass did not finish. Fix the blocker or clear the set, then run again." >&2
    return 1
  fi
  if [ ! -f "$art_dir/order.json" ]; then
    echo "Ordering pass finished but did not write $art_dir/order.json" >&2
    rm -rf "$ACTIVE_DIR/$order_set"
    return 1
  fi
  rm -rf "$ACTIVE_DIR/$order_set"
  return 0
}

DRY_RUN=0
RESUME_OR_CLEAR=0
PASS_ARGS=()
while [ "$#" -gt 0 ]; do
  case "$1" in
    --dry-run)
      DRY_RUN=1
      PASS_ARGS+=("$1")
      shift
      ;;
    --resume | --stop-after)
      RESUME_OR_CLEAR=1
      PASS_ARGS+=("$1" "${2:-}")
      shift 2
      ;;
    --clear)
      RESUME_OR_CLEAR=1
      PASS_ARGS+=("$1")
      shift
      ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      usage
      exit 1
      ;;
  esac
done

open_set="$(find_open_set)"

if [ -n "$open_set" ]; then
  echo "Continuing abcrenovate run $open_set"
  if [ "$DRY_RUN" -eq 1 ]; then
    exec node "$RUNNER" "$open_set" --worktrees --dry-run
  fi
  exec node "$RUNNER" "$open_set" --worktrees "${PASS_ARGS[@]}"
fi

if [ "$RESUME_OR_CLEAR" -eq 1 ]; then
  echo "No open abcrenovate run to continue. Start one with: ./scripts/abcrenovate/run.sh" >&2
  exit 1
fi

echo "Fetching origin…"
git fetch --quiet origin

TMP_LIST="$(mktemp)"
VERIFIED_LIST="$(mktemp)"
QUEUE="$(mktemp)"
READY_QUEUE="$(mktemp)"
trap 'rm -f "$TMP_LIST" "$VERIFIED_LIST" "$QUEUE" "$READY_QUEUE"' EXIT

gh pr list --state open --limit 50 \
  --json number,title,url,headRefName,headRefOid,author,labels,mergeable,statusCheckRollup \
  --jq '
    def failed: (((.conclusion // "") | test("^(FAILURE|CANCELLED|TIMED_OUT|ACTION_REQUIRED|STARTUP_FAILURE)$"))
      or ((.state // "") | test("^(FAILURE|ERROR)$")));
    def running: (((.status // "") | test("^(QUEUED|IN_PROGRESS|PENDING|WAITING|REQUESTED)$"))
      or ((.state // "") | test("^(PENDING|EXPECTED)$")));
    .[]
    | select(.author.login | test("renovate"; "i"))
    | (.statusCheckRollup // []) as $checks
    | [
        (.number | tostring),
        .title,
        .url,
        .headRefName,
        .headRefOid,
        ([.labels[].name] | join(",")),
        (.mergeable // "UNKNOWN"),
        ([$checks[] | select(running)] | length | tostring),
        ([$checks[] | select(failed) | ((.name // .context // "check") + " " + (.detailsUrl // .targetUrl // ""))] | join(" ; "))
      ]
    | join("\u001f")
  ' >"$TMP_LIST"

# The jq above only finds logins containing "renovate", including gh's app/renovate form.
# Keep a pull request only when the REST user is the official app.
while IFS="$SEP" read -r number title url branch head labels mergeable running failing; do
  [ -z "${number:-}" ] && continue
  author_status="$(renovate_author_status "$number")"
  if [ "$author_status" != "ok" ]; then
    echo "Refuse #$number ($branch): author is not the Renovate GitHub App ($author_status)." >&2
    continue
  fi
  printf '%s\n' "$number$SEP$title$SEP$url$SEP$branch$SEP$head$SEP$labels$SEP$mergeable$SEP$running$SEP$failing"
done <"$TMP_LIST" >"$VERIFIED_LIST"
mv "$VERIFIED_LIST" "$TMP_LIST"

OPEN_TOTAL=0
SELECTED=0
DEFERRED=0
while IFS="$SEP" read -r number title url branch head labels mergeable running failing; do
  [ -z "${number:-}" ] && continue
  OPEN_TOTAL=$((OPEN_TOTAL + 1))
  reasons=()
  if [ "$mergeable" = "CONFLICTING" ]; then
    reasons+=("merge conflict with develop")
  fi
  if [ -n "$failing" ]; then
    reasons+=("failing checks")
  fi
  marker="$(latest_marker "$number")"
  if [ -z "$marker" ]; then
    reasons+=("no abcrenovate comment yet")
  elif [ "$marker" != "$head" ]; then
    reasons+=("head ${head:0:8} is not the commit the last abcrenovate comment named (${marker:0:8})")
  fi

  if [ "${#reasons[@]}" -eq 0 ]; then
    if [ "$running" != "0" ]; then
      echo "Skip #$number ($branch): checks still running; run again after they finish"
    else
      echo "Skip #$number ($branch): green"
    fi
    continue
  fi

  deferred="$(deferred_reason "$branch")"
  if [ -n "$deferred" ]; then
    DEFERRED=$((DEFERRED + 1))
    echo "Deferred #$number ($branch): $deferred"
    continue
  fi

  joined="$(printf '%s; ' "${reasons[@]}")"
  joined="${joined%; }"
  printf '%s\n' "$number$SEP$title$SEP$url$SEP$branch$SEP$head$SEP$labels$SEP$joined$SEP$failing" >>"$QUEUE"
  SELECTED=$((SELECTED + 1))
  echo "Queue #$number ($branch): $joined"
done <"$TMP_LIST"

if [ "$SELECTED" -eq 0 ]; then
  if [ "$DEFERRED" -gt 0 ]; then
    echo "Nothing to do: remaining open Renovate pull requests are deferred (see scripts/abcrenovate/deferred.md)."
  else
    echo "Nothing to do: every open Renovate pull request is green."
  fi
  exit 0
fi

NEED_ORDER=0
if [ "$OPEN_TOTAL" -gt 1 ]; then
  NEED_ORDER=1
fi

if [ "$DRY_RUN" -eq 1 ]; then
  if [ "$NEED_ORDER" -eq 1 ]; then
    echo "Dry run: would run an ordering pass over $OPEN_TOTAL open Renovate pull request(s), then start agents for the ready ones among $SELECTED queued. No set written, no worktree reset."
  else
    echo "Dry run: would start $SELECTED agent(s). No ordering pass (only one open Renovate pull request). No set written, no worktree reset."
  fi
  exit 0
fi

TS="$(date +%Y%m%d-%H%M%S)"
ART_DIR=".artifacts/abcrenovate/$TS"
cp "$QUEUE" "$READY_QUEUE"

if [ "$NEED_ORDER" -eq 1 ]; then
  if ! run_ordering_pass "$ART_DIR"; then
    exit 1
  fi
  READY_NUMS="$(mktemp)"
  if ! validate_order_json "$ART_DIR/order.json" >"$READY_NUMS"; then
    echo "order.json failed validation. Fix or remove $ART_DIR/order.json and run again." >&2
    rm -f "$READY_NUMS"
    exit 1
  fi
  : >"$READY_QUEUE"
  READY_COUNT=0
  while IFS= read -r num; do
    [ -z "${num:-}" ] && continue
    if awk -F "$SEP" -v n="$num" '$1 == n { print; found=1 } END { exit found ? 0 : 1 }' "$QUEUE" >>"$READY_QUEUE"; then
      READY_COUNT=$((READY_COUNT + 1))
      echo "Ready #$num"
    fi
  done <"$READY_NUMS"
  rm -f "$READY_NUMS"
  if [ "$READY_COUNT" -eq 0 ]; then
    echo "Nothing ready this pass. Merge waiting pull requests or approve dashboard updates, then run again."
    exit 0
  fi
else
  echo "Only one open Renovate pull request; skipping ordering pass."
  READY_COUNT="$SELECTED"
fi

while IFS="$SEP" read -r _number _title _url branch _rest; do
  [ -z "${branch:-}" ] && continue
  reset_leftover_worktree "$branch"
done <"$READY_QUEUE"

open_set="abcrenovate-$TS"
mkdir -p "$ACTIVE_DIR/$open_set"
COPY_PASTA="$ACTIVE_DIR/$open_set/COPY-PASTA.md"
write_header "$COPY_PASTA" "$open_set"

i=1
while IFS="$SEP" read -r number title url branch head labels reasons failing; do
  [ -z "${number:-}" ] && continue
  append_prompt "$COPY_PASTA" "$i" "$number" "$title" "$url" "$branch" "$head" "$labels" "$reasons" "$failing"
  i=$((i + 1))
done <"$READY_QUEUE"

echo "Started abcrenovate run $open_set ($READY_COUNT ready agent(s))"
exec node "$RUNNER" "$open_set" --worktrees "${PASS_ARGS[@]}"
