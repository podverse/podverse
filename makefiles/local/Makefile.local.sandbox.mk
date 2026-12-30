# Org sandbox targets (shared launcher lives in the org-shared submodule).
#
# Usage from the repo/worktree root:
#   make sandbox_up
#   make sandbox_exec CMD="npm run lint"
#   make sandbox_exec CMD="npm run type-check"
#   make sandbox_refresh_env
#   make sandbox_down
#
# Optional: SANDBOX_ARGS="--with-dev-secrets" make sandbox_up
#           SANDBOX_ARGS="--allow-domain feeds.example.org" make sandbox_up

SANDBOX_REPO ?= podverse
SANDBOX_CONFIG ?= $(CURDIR)/sandbox.config.json
SANDBOX_WORKTREE ?= $(CURDIR)
SANDBOX_ARGS ?=
ORG_SHARED_DIR ?= $(CURDIR)/org-shared
ORG_SANDBOX ?= $(ORG_SHARED_DIR)/sandbox/bin/org-sandbox

.PHONY: sandbox_config sandbox_up sandbox_exec sandbox_refresh_env sandbox_down sandbox_status

sandbox_config:
	@test -f "$(SANDBOX_CONFIG)" || { echo "Missing $(SANDBOX_CONFIG)"; exit 1; }
	@node -e 'const fs=require("fs"); const c=JSON.parse(fs.readFileSync(process.argv[1],"utf8")); const want=process.argv[2]; if(c.repo!==want) throw new Error("sandbox.config.json repo " + c.repo + " != " + want); for(const key of ["backingNetwork","materializedEnvDir","devSecretPaths"]){const v=c[key]; if(!v||(Array.isArray(v)&&v.length===0)) throw new Error("missing " + key)} if(!Array.isArray(c.backingHostnames)||c.backingHostnames.length===0) throw new Error("missing backingHostnames"); console.log("sandbox config: repo=" + c.repo + " network=" + c.backingNetwork + " env=" + c.materializedEnvDir + " services=" + c.backingHostnames.join(","))' "$(SANDBOX_CONFIG)" "$(SANDBOX_REPO)"

sandbox_up: sandbox_config
	@test -x "$(ORG_SANDBOX)" || { echo "Missing $(ORG_SANDBOX); run git submodule update --init --recursive"; exit 1; }
	"$(ORG_SANDBOX)" up --repo "$(SANDBOX_REPO)" --worktree "$(SANDBOX_WORKTREE)" $(SANDBOX_ARGS)

sandbox_exec: sandbox_config
	@test -n "$(CMD)" || { echo 'Usage: make sandbox_exec CMD="npm run lint"'; exit 2; }
	@test -x "$(ORG_SANDBOX)" || { echo "Missing $(ORG_SANDBOX); run git submodule update --init --recursive"; exit 1; }
	"$(ORG_SANDBOX)" exec --worktree "$(SANDBOX_WORKTREE)" -- sh -lc '$(CMD)'

sandbox_refresh_env: sandbox_config
	@test -x "$(ORG_SANDBOX)" || { echo "Missing $(ORG_SANDBOX); run git submodule update --init --recursive"; exit 1; }
	"$(ORG_SANDBOX)" refresh-env --repo "$(SANDBOX_REPO)" --worktree "$(SANDBOX_WORKTREE)"

sandbox_down: sandbox_config
	@test -x "$(ORG_SANDBOX)" || { echo "Missing $(ORG_SANDBOX); run git submodule update --init --recursive"; exit 1; }
	"$(ORG_SANDBOX)" down --worktree "$(SANDBOX_WORKTREE)"

sandbox_status: sandbox_config
	@test -x "$(ORG_SANDBOX)" || { echo "Missing $(ORG_SANDBOX); run git submodule update --init --recursive"; exit 1; }
	"$(ORG_SANDBOX)" status $(SANDBOX_ARGS)
