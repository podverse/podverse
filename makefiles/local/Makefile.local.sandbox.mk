# Org sandbox targets (shared launcher lives in the org-shared submodule).
#
# Usage from the repo/worktree root:
#   make sandbox_up
#   make sandbox_exec CMD="npm run lint"
#   make sandbox_exec CMD="npm run type-check"
#   make sandbox_deps
#   make sandbox_dev_up SANDBOX_PROFILE=all
#   make sandbox_dev_ports
#   make sandbox_dev_logs
#   make sandbox_dev_status
#   make sandbox_dev_down
#   make sandbox_refresh_env
#   make sandbox_down
#
# Podverse dev profiles (--profile):
#   all         npm run dev:all:watch (default)
#   main        npm run dev:main:all
#   management  npm run dev:management:all
#   workers     npm run dev:workers:parsers
#   web         npm run dev:web:watch
#   mcp         npm run dev:mcp
#
# Shortcuts: make sandbox_dev_all | sandbox_dev_main | sandbox_dev_management |
#            sandbox_dev_workers | sandbox_dev_web | sandbox_dev_mcp
#
# Optional: SANDBOX_ARGS="--with-dev-secrets" make sandbox_up
#           SANDBOX_ARGS="--allow-domain feeds.example.org" make sandbox_up
#           SANDBOX_DEPS_ARGS="--refresh" make sandbox_deps
#           SANDBOX_DETACH=1 make sandbox_dev_up SANDBOX_PROFILE=main
#           SANDBOX_LOG_LINES=500 make sandbox_dev_logs

SANDBOX_REPO ?= podverse
SANDBOX_CONFIG ?= $(CURDIR)/sandbox.config.json
SANDBOX_WORKTREE ?= $(CURDIR)
SANDBOX_ARGS ?=
SANDBOX_DEPS_ARGS ?= $(SANDBOX_ARGS)
SANDBOX_PROFILE ?= all
SANDBOX_DEV_ARGS ?=
SANDBOX_DETACH ?= 0
SANDBOX_LOG_LINES ?=
ORG_SHARED_DIR ?= $(CURDIR)/org-shared
ORG_SANDBOX ?= $(ORG_SHARED_DIR)/sandbox/bin/org-sandbox
SANDBOX_DEV_PROFILES := all main management workers web mcp
SANDBOX_DEV_PROFILE_TARGETS := $(addprefix sandbox_dev_,$(SANDBOX_DEV_PROFILES))

.PHONY: sandbox_config sandbox_up sandbox_exec sandbox_refresh_env sandbox_down sandbox_status
.PHONY: sandbox_deps sandbox_dev_up $(SANDBOX_DEV_PROFILE_TARGETS)
.PHONY: sandbox_dev_ports sandbox_dev_logs sandbox_dev_status sandbox_dev_down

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

sandbox_deps: sandbox_config
	@test -x "$(ORG_SANDBOX)" || { echo "Missing $(ORG_SANDBOX); run git submodule update --init --recursive"; exit 1; }
	"$(ORG_SANDBOX)" deps --repo "$(SANDBOX_REPO)" --worktree "$(SANDBOX_WORKTREE)" $(SANDBOX_DEPS_ARGS)

sandbox_dev_up: sandbox_config
	@test -x "$(ORG_SANDBOX)" || { echo "Missing $(ORG_SANDBOX); run git submodule update --init --recursive"; exit 1; }
	@case "$(SANDBOX_PROFILE)" in all|main|management|workers|web|mcp) ;; *) echo "Invalid SANDBOX_PROFILE=$(SANDBOX_PROFILE). Expected one of: $(SANDBOX_DEV_PROFILES)"; exit 2;; esac
	"$(ORG_SANDBOX)" dev up --repo "$(SANDBOX_REPO)" --worktree "$(SANDBOX_WORKTREE)" --profile "$(SANDBOX_PROFILE)" $(if $(filter 1 true yes,$(SANDBOX_DETACH)),--detach,) $(SANDBOX_DEV_ARGS)

# Convenience profile targets, e.g. make sandbox_dev_main SANDBOX_DETACH=1
$(SANDBOX_DEV_PROFILE_TARGETS): sandbox_dev_%: sandbox_config
	@test -x "$(ORG_SANDBOX)" || { echo "Missing $(ORG_SANDBOX); run git submodule update --init --recursive"; exit 1; }
	"$(ORG_SANDBOX)" dev up --repo "$(SANDBOX_REPO)" --worktree "$(SANDBOX_WORKTREE)" --profile "$*" $(if $(filter 1 true yes,$(SANDBOX_DETACH)),--detach,) $(SANDBOX_DEV_ARGS)

sandbox_dev_ports: sandbox_config
	@test -x "$(ORG_SANDBOX)" || { echo "Missing $(ORG_SANDBOX); run git submodule update --init --recursive"; exit 1; }
	"$(ORG_SANDBOX)" dev ports --worktree "$(SANDBOX_WORKTREE)"

sandbox_dev_logs: sandbox_config
	@test -x "$(ORG_SANDBOX)" || { echo "Missing $(ORG_SANDBOX); run git submodule update --init --recursive"; exit 1; }
	"$(ORG_SANDBOX)" dev logs --worktree "$(SANDBOX_WORKTREE)" $(if $(SANDBOX_LOG_LINES),--lines "$(SANDBOX_LOG_LINES)",)

sandbox_dev_status: sandbox_config
	@test -x "$(ORG_SANDBOX)" || { echo "Missing $(ORG_SANDBOX); run git submodule update --init --recursive"; exit 1; }
	"$(ORG_SANDBOX)" dev status --worktree "$(SANDBOX_WORKTREE)"

sandbox_dev_down: sandbox_config
	@test -x "$(ORG_SANDBOX)" || { echo "Missing $(ORG_SANDBOX); run git submodule update --init --recursive"; exit 1; }
	"$(ORG_SANDBOX)" dev down --worktree "$(SANDBOX_WORKTREE)"

sandbox_refresh_env: sandbox_config
	@test -x "$(ORG_SANDBOX)" || { echo "Missing $(ORG_SANDBOX); run git submodule update --init --recursive"; exit 1; }
	"$(ORG_SANDBOX)" refresh-env --repo "$(SANDBOX_REPO)" --worktree "$(SANDBOX_WORKTREE)"

sandbox_down: sandbox_config
	@test -x "$(ORG_SANDBOX)" || { echo "Missing $(ORG_SANDBOX); run git submodule update --init --recursive"; exit 1; }
	"$(ORG_SANDBOX)" down --worktree "$(SANDBOX_WORKTREE)"

sandbox_status: sandbox_config
	@test -x "$(ORG_SANDBOX)" || { echo "Missing $(ORG_SANDBOX); run git submodule update --init --recursive"; exit 1; }
	"$(ORG_SANDBOX)" status $(SANDBOX_ARGS)
