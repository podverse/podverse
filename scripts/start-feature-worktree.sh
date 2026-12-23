#!/usr/bin/env bash

# Podverse Start Feature Worktree Script
# Creates a new branch in a new work tree with symlinked env overrides,
# so you can start working immediately without re-entering override values.
# The primary checkout stays on its current branch.
#
# Optional: set PODVERSE_NIX_DEV_SHELL (e.g. .#fish) to use a non-default Nix dev shell
# for npm install and so the environment matches your preferred interactive shell.
# The repo uses Nix + direnv; see docs/development/tooling/CURSOR-NIX-WITH-ENV.md.

set -euo pipefail

CYAN='\033[0;36m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

REPO_ROOT="$(git rev-parse --show-toplevel)"
cd "$REPO_ROOT"

echo ""
echo -e "${GREEN}Starting new feature in a work tree...${NC}"
echo ""

# 1. Branch type (same as start-feature.sh)
echo -e "${CYAN}Select branch type (a defect is fix):${NC}"
select TYPE in feature fix chore docs hotfix release llm; do
  [[ -n "$TYPE" ]] && break
done

# 2. Short name (same as start-feature.sh)
echo ""
if [[ "$TYPE" == "llm" ]]; then
  read -p "Short name (kebab-case, e.g., abcmemory-vocabulary): " NAME
else
  read -p "Short name (kebab-case, e.g., add-podcast-chapters): " NAME
fi

if [[ ! "$NAME" =~ ^[a-z][a-z0-9-]*$ ]]; then
  echo -e "${YELLOW}Name should be kebab-case (lowercase letters, numbers, hyphens)${NC}"
  read -p "Continue anyway? [y/N]: " -n 1 -r
  echo ""
  [[ ! $REPLY =~ ^[Yy]$ ]] && exit 1
fi

# 3. Origin and repo URL (same as start-feature.sh)
ORIGIN=$(git remote get-url origin 2>/dev/null || echo "unknown")
IS_FORK="no"
if [[ "$ORIGIN" != *"podverse/podverse"* ]]; then
  IS_FORK="yes"
fi
REPO_URL=$(echo "$ORIGIN" | sed -E 's|git@github.com:|https://github.com/|' | sed -E 's|\.git$||')

# 4. GitHub issues (same as start-feature.sh)
echo ""
ISSUE_URLS=""
while true; do
  if [[ -z "$ISSUE_URLS" ]]; then
    read -p "GitHub issue number (optional, press Enter to skip): " ISSUE_NUM
  else
    read -p "Another issue number? (press Enter to continue): " ISSUE_NUM
  fi

  if [[ -z "$ISSUE_NUM" ]]; then
    break
  fi

  if [[ ! "$ISSUE_NUM" =~ ^[0-9]+$ ]]; then
    echo -e "${YELLOW}Please enter a number (e.g., 123)${NC}"
    continue
  fi

  ISSUE_URL="$REPO_URL/issues/$ISSUE_NUM"
  if [[ -z "$ISSUE_URLS" ]]; then
    ISSUE_URLS="$ISSUE_URL"
  else
    ISSUE_URLS="$ISSUE_URLS, $ISSUE_URL"
  fi
done

# 5. Branch name and work tree path
BRANCH="$TYPE/$NAME"
BRANCH_SLUG="${BRANCH//\//_}"
BRANCH_SLUG="${BRANCH_SLUG//-/_}"
DEFAULT_PATH="../podverse_${BRANCH_SLUG}"
echo ""
read -p "Work tree path [${DEFAULT_PATH}]: " WORKTREE_PATH
WORKTREE_PATH="${WORKTREE_PATH:-$DEFAULT_PATH}"

if [[ -d "$WORKTREE_PATH" ]]; then
  echo -e "${YELLOW}Path already exists: $WORKTREE_PATH${NC}"
  exit 1
fi

# 6. Base branch
read -p "Create branch from [origin/develop]: " BASE_BRANCH
BASE_BRANCH="${BASE_BRANCH:-origin/develop}"
if [[ "$BASE_BRANCH" == origin/* ]]; then
  (cd "$REPO_ROOT" && git fetch origin "${BASE_BRANCH#origin/}")
fi

# 6b. Link env overrides in main repo first so home dir is populated from main's real override files (e.g. mailer.env, add-by-rss.env)
echo ""
echo -e "${CYAN}Linking env overrides in main repo (populates shared home overrides)...${NC}"
make -C "$REPO_ROOT" local_env_link

# 7. Create work tree and branch (path is relative to REPO_ROOT if not absolute)
echo ""
echo -e "${CYAN}Creating work tree at $WORKTREE_PATH (branch: $BRANCH)...${NC}"
(cd "$REPO_ROOT" && git worktree add "$WORKTREE_PATH" -b "$BRANCH" "$BASE_BRANCH")

# Resolve to absolute path for make -C
if [[ "$WORKTREE_PATH" != /* ]]; then
  WORKTREE_ABS="$(cd "$REPO_ROOT" && cd "$WORKTREE_PATH" && pwd)"
else
  WORKTREE_ABS="$WORKTREE_PATH"
fi
WORKTREE_PATH="$WORKTREE_ABS"

# 7b. Populate org-shared so shared guidance is readable before npm install.
echo ""
echo -e "${CYAN}Checking out org-shared in the work tree...${NC}"
git -C "$WORKTREE_PATH" submodule update --init --recursive

# 8. In work tree: link overrides and generate env from home-persisted secrets (same DB/MQ/Valkey passwords)
echo ""
echo -e "${CYAN}Setting up work tree env (home secrets + DB password sync)...${NC}"
make -C "$WORKTREE_PATH" local_env_worktree_setup

# 9. direnv allow and npm install so the work tree is ready when the directory opens
if command -v direnv >/dev/null 2>&1; then
  echo ""
  echo -e "${CYAN}Allowing direnv in work tree...${NC}"
  (cd "$WORKTREE_PATH" && direnv allow)
fi
echo ""
echo -e "${CYAN}Running npm install in work tree...${NC}"
if command -v nix >/dev/null 2>&1; then
  (cd "$WORKTREE_PATH" && nix develop . ${PODVERSE_NIX_DEV_SHELL:+"$PODVERSE_NIX_DEV_SHELL"} -c npm install)
else
  (cd "$WORKTREE_PATH" && npm install)
  echo -e "${YELLOW}Nix not in PATH; used system npm. For flake tools, run 'direnv allow' and use the Nix shell.${NC}"
fi

echo ""
echo -e "${GREEN}Work tree ready.${NC}"
echo -e "  Branch:    $BRANCH"
echo -e "  Path:      $WORKTREE_PATH"
echo ""

# Optionally open the work tree in a new Cursor/VS Code window
read -p "Open work tree in new Cursor/VS Code window? [y/N]: " -n 1 -r OPEN_NEW_WINDOW
echo ""
if [[ $OPEN_NEW_WINDOW =~ ^[Yy]$ ]]; then
  if command -v cursor >/dev/null 2>&1; then
    cursor -n "$WORKTREE_PATH" 2>/dev/null &
    echo -e "${GREEN}Opening work tree in new Cursor window.${NC}"
  elif command -v code >/dev/null 2>&1; then
    code -n "$WORKTREE_PATH" 2>/dev/null &
    echo -e "${GREEN}Opening work tree in new VS Code window.${NC}"
  else
    echo -e "${CYAN}Cursor/VS Code CLI not in PATH. Open manually: cursor -n $WORKTREE_PATH${NC}"
  fi
fi
echo ""
echo -e "${CYAN}Next steps:${NC}"
echo "  cd $WORKTREE_PATH"
echo "  npm run dev:all   (runs build:packages and app builds on first run)"
echo "  Or to build only: npm run build:packages"
echo "  For a custom Nix shell (e.g. fish): nix develop .#fish"
echo ""
