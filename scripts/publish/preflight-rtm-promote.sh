#!/usr/bin/env bash
# Read-only preflight before RTM: verify staging is ready for sync-staging-to-main.sh.
# Does not push or modify git remotes beyond fetch.

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
# shellcheck source=../ghcr/lib/podverse-images.sh
source "$SCRIPT_DIR/../ghcr/lib/podverse-images.sh"
# shellcheck source=../lib/github-repo.sh
source "$SCRIPT_DIR/../lib/github-repo.sh"

cd "$REPO_ROOT"

if ! git diff-index --quiet HEAD --; then
  echo -e "${RED}Error: Uncommitted changes. Commit or stash before RTM preflight.${NC}" >&2
  exit 1
fi

if ! command -v jq > /dev/null 2>&1; then
  echo -e "${RED}Error: jq is required.${NC}" >&2
  exit 1
fi

if ! command -v gh > /dev/null 2>&1; then
  echo -e "${RED}Error: gh CLI is required for staging workflow checks.${NC}" >&2
  exit 1
fi

echo -e "${YELLOW}Fetching origin...${NC}"
git fetch origin

"$SCRIPT_DIR/require-release-notes.sh" refs/remotes/origin/staging

for ref in refs/remotes/origin/staging refs/remotes/origin/main; do
  if ! git show-ref --verify --quiet "$ref"; then
    echo -e "${RED}Error: Missing ${ref}${NC}" >&2
    exit 1
  fi
done

ORIGIN_STAGING=$(git rev-parse refs/remotes/origin/staging)
ORIGIN_MAIN=$(git rev-parse refs/remotes/origin/main)

if [[ "$ORIGIN_MAIN" == "$ORIGIN_STAGING" ]]; then
  echo -e "${YELLOW}Warning: origin/main already equals origin/staging.${NC}"
  echo -e "${YELLOW}sync-staging-to-main.sh will exit without pushing; Publish (main) will not run.${NC}"
  echo -e "${YELLOW}If images are not yet promoted, investigate before proceeding.${NC}"
fi

if ! git merge-base --is-ancestor "$ORIGIN_MAIN" "$ORIGIN_STAGING"; then
  echo -e "${RED}Error: main is not an ancestor of staging; fast-forward RTM is not possible.${NC}" >&2
  exit 1
fi

BASE=$(node -p "require('./package.json').version" | sed 's/-.*//')
echo -e "${GREEN}Base version (package.json): ${BASE}${NC}"

GH_REPO=$(podverse_github_repo_from_origin) || {
  echo -e "${RED}Error: Could not resolve GitHub repo from git remote origin.${NC}" >&2
  exit 1
}
REPO="$GH_REPO"
echo -e "${GREEN}GitHub repo: ${GH_REPO}${NC}"

echo -e "${YELLOW}Checking green Publish (staging) / smoke gate for origin/staging (${ORIGIN_STAGING:0:7})...${NC}"
STAGING_RUN_ID=$(gh run list \
  --repo "$GH_REPO" \
  --workflow=publish-staging.yml \
  --commit "$ORIGIN_STAGING" \
  --limit=20 \
  --json databaseId,headSha,status,conclusion,displayTitle \
  --jq "[.[] | select(.headSha == \"${ORIGIN_STAGING}\" and .status == \"completed\" and .conclusion == \"success\")][0].databaseId // empty")

if [[ -z "$STAGING_RUN_ID" ]]; then
  echo -e "${RED}Error: No successful Publish (staging) run (including smoke gate) found for origin/staging SHA ${ORIGIN_STAGING}.${NC}" >&2
  echo -e "${YELLOW}Run sync-develop-to-staging.sh and wait for a green staging publish (smoke gate included).${NC}" >&2
  exit 1
fi

echo -e "${GREEN}Publish (staging) run ${STAGING_RUN_ID} succeeded for origin/staging (smoke gate included).${NC}"

STAGING_TAG=$(podverse_git_staging_tag_for_commit "$GH_REPO" "$ORIGIN_STAGING" "$BASE" || true)
if [[ -z "$STAGING_TAG" ]]; then
  echo -e "${RED}Error: No git tag ${BASE}-staging.N found on origin/staging (${ORIGIN_STAGING:0:7}).${NC}" >&2
  echo -e "${YELLOW}A green publish should create refs/tags/${BASE}-staging.N on the staging commit.${NC}" >&2
  exit 1
fi

echo -e "${GREEN}Staging git tag on this commit: ${STAGING_TAG}${NC}"
echo -e "${GREEN}Publish (main) will promote: ${STAGING_TAG} -> ${BASE} and :latest${NC}"

TOKEN=$(podverse_ghcr_bearer_token || true)
if [[ -n "$TOKEN" ]] && podverse_ghcr_tags_accessible "$REPO" "$TOKEN"; then
  echo -e "${YELLOW}Verifying all staging tags exist in GHCR...${NC}"
  for app in "${PODVERSE_GHCR_APPS[@]}"; do
    if ! podverse_ghcr_has_tag "$REPO" "$app" "$STAGING_TAG"; then
      echo -e "${RED}Error: Missing ghcr.io/${REPO}/${app}:${STAGING_TAG}${NC}" >&2
      exit 1
    fi
  done
  echo -e "${GREEN}GHCR tags verified for ${STAGING_TAG}.${NC}"
else
  echo -e "${YELLOW}Skipping GHCR tag listing (HTTP 403 without read:packages).${NC}"
  echo -e "${YELLOW}Relying on green Publish (staging) run ${STAGING_RUN_ID} (includes verify-published-tags in CI).${NC}"
  echo -e "${YELLOW}Optional: export GHCR_REGISTRY_TOKEN or run: gh auth refresh -s read:packages${NC}"
fi

echo ""
echo -e "${GREEN}RTM preflight passed.${NC}"
echo -e "${GREEN}Next (operator): ./scripts/publish/sync-staging-to-main.sh${NC}"
