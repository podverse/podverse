# --- Podverse E2E testing (local). Ports 403x (web), 413x (management-web).
#     Same overall shape as the shared Makefile.local.e2e pattern; Podverse-specific ports and paths.
#     Depends on Makefile.local.test.mk (test_deps, test containers). ---

.PHONY: e2e_deps e2e_mailpit_up e2e_seed e2e_seed_web e2e_seed_management_web e2e_build_packages
.PHONY: e2e_test e2e_test_playwright e2e_test_api e2e_test_web e2e_test_management_web
.PHONY: e2e_test_management_web_storage_enabled
.PHONY: e2e_test_report e2e_test_web_report_spec e2e_test_web_paypal_sandbox e2e_test_web_custom_themes_report e2e_test_management_web_report_spec e2e_test_report_scoped
.PHONY: mobile_e2e_deps mobile_e2e_seed mobile_e2e_api mobile_e2e_api_bg mobile_e2e_api_stop mobile_e2e_api_health mobile_e2e_api_status mobile_e2e_test_assets mobile_e2e_test_assets_bg mobile_e2e_test_assets_stop mobile_e2e_test_assets_health mobile_e2e_test_assets_status mobile_e2e_test mobile_e2e_test_all mobile_e2e_test_report_spec
.PHONY: e2e_teardown

# Report output directory (timestamped)
E2E_REPORT_TIMESTAMP := $(shell date +%Y%m%d-%H%M%S)
E2E_REPORT_BASE := .artifacts/e2e-reports/$(E2E_REPORT_TIMESTAMP)
MOBILE_E2E_DEFAULT_SPEC ?= hello-world

# Spec order files (optional; create makefiles/local/e2e-spec-order-web.txt when needed)
E2E_SPEC_ORDER_WEB := $(shell cat makefiles/local/e2e-spec-order-web.txt 2>/dev/null | tr '\n' ';')
E2E_SPEC_ORDER_MANAGEMENT_WEB := $(shell cat makefiles/local/e2e-spec-order-management-web.txt 2>/dev/null | tr '\n' ';')

# Rebuild workspace packages before report runs so Playwright config-load imports
# fresh @podverse/* dist (e.g. helpers-config apiWebE2e AUTH_LOGIN_MAX_PER_MINUTE).
# The API webServer recipe also rebuilds helpers-config, but that is too late: the
# env prefix is already baked from dist at Playwright config-load time.
e2e_build_packages:
	@echo "Building packages before E2E report run..."
	@npm run build:packages

E2E_MAILPIT_CONTAINER := podverse_e2e_mailpit
E2E_MAILPIT_SMTP_PORT := 1025
E2E_MAILPIT_HTTP_PORT := 8025
E2E_MAILPIT_IMAGE := axllent/mailpit:v1.31.6

# Local SMTP catcher for signup mail. API Vitest stays mocked and does not use this.
e2e_mailpit_up:
	@if docker ps -q -f name=^/$(E2E_MAILPIT_CONTAINER)$$ | grep -q .; then \
		echo "E2E Mailpit already running ($(E2E_MAILPIT_CONTAINER))."; \
	elif docker ps -aq -f name=^/$(E2E_MAILPIT_CONTAINER)$$ | grep -q .; then \
		echo "Starting existing E2E Mailpit container..."; \
		docker start $(E2E_MAILPIT_CONTAINER); \
	else \
		echo "Starting E2E Mailpit (SMTP $(E2E_MAILPIT_SMTP_PORT), HTTP $(E2E_MAILPIT_HTTP_PORT))..."; \
		docker run -d --name $(E2E_MAILPIT_CONTAINER) \
			-p 127.0.0.1:$(E2E_MAILPIT_SMTP_PORT):1025 \
			-p 127.0.0.1:$(E2E_MAILPIT_HTTP_PORT):8025 \
			-e MP_SMTP_AUTH_ACCEPT_ANY=1 \
			-e MP_SMTP_AUTH_ALLOW_INSECURE=1 \
			$(E2E_MAILPIT_IMAGE); \
	fi
	@for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do \
		if curl -sf http://127.0.0.1:$(E2E_MAILPIT_HTTP_PORT)/api/v1/info >/dev/null; then break; fi; \
		sleep 1; \
		if [ $$i -eq 20 ]; then echo "Mailpit did not become ready (run: docker logs $(E2E_MAILPIT_CONTAINER))."; exit 1; fi; \
	done
	@echo "E2E Mailpit ready."

# Ensure test DBs exist. Mailpit is only for browser signup flows.
e2e_deps: test_deps e2e_mailpit_up
	@echo "E2E dependencies ready."

# Seed web test database with deterministic E2E data
e2e_seed_web: e2e_deps
	@echo "Seeding web E2E data..."
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	EMBED_DEMO_WEB_ORIGIN="http://localhost:$${E2E_WEB_PORT:-4032}" node tools/web/seed-e2e.mjs
	@echo "Web E2E seed complete."

# Seed management-web test database with deterministic E2E data
e2e_seed_management_web: e2e_deps
	@echo "Seeding management-web E2E data..."
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	node tools/management-web/seed-e2e.mjs
	@echo "Management-web E2E seed complete."

# Seed both
e2e_seed: e2e_seed_web e2e_seed_management_web
	@echo "All E2E seeds complete."

# Run API integration tests only
e2e_test_api:
	@echo "Running API integration tests..."
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	npm run test -w apps/api && npm run test -w apps/management-api

# Web + management-web Playwright only (seeds both DBs). Does not run API Vitest; use with `npm run test:e2e:api` (or the `npm test` root script) to avoid running apps/api tests twice and duplicate Valkey/HTTP side effects.
e2e_test_playwright: e2e_deps e2e_seed
	@echo "=== Playwright E2E (web + management-web) ==="
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	bash scripts/local-env/exec-e2e.sh "podverse:playwright-s$${WORKTREE_SLOT}" -- bash -c '\
		exit_code=0; \
		npm run test:e2e -w @podverse/web -- --reporter=list || exit_code=$$?; \
		npm run test:e2e -w @podverse/management-web -- --reporter=list || exit_code=$$?; \
		npm run test:e2e:cloudflare-enabled -w @podverse/web -- --reporter=list || exit_code=$$?; \
		npm run test:e2e:cookie-consent-enabled -w @podverse/web -- --reporter=list || exit_code=$$?; \
		npm run test:e2e:signup-enabled -w @podverse/web -- --reporter=list || exit_code=$$?; \
		npm run test:e2e:catalog-restricted -w @podverse/web -- --reporter=list || exit_code=$$?; \
		npm run test:e2e:cloudflare-enabled -w @podverse/management-web -- --reporter=list || exit_code=$$?; \
		exit $$exit_code'

# Run web Playwright tests (default list reporter)
e2e_test_web: e2e_deps e2e_seed_web
	@echo "Running web E2E tests..."
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	bash scripts/local-env/exec-e2e.sh "podverse:web-s$${WORKTREE_SLOT}" -- npm run test:e2e -w @podverse/web -- --reporter=list

# Run management-web Playwright tests (default list reporter)
e2e_test_management_web: e2e_deps e2e_seed_management_web
	@echo "Running management-web E2E tests..."
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	bash scripts/local-env/exec-e2e.sh "podverse:mgmt-web-s$${WORKTREE_SLOT}" -- npm run test:e2e -w @podverse/management-web -- --reporter=list

# Management-web storage list chrome (requires fake bucket env; see playwright.storage-enabled.config.ts)
e2e_test_management_web_storage_enabled: e2e_deps e2e_seed_management_web
	@echo "Running management-web storage-enabled E2E..."
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	bash scripts/local-env/exec-e2e.sh "podverse:mgmt-storage-s$${WORKTREE_SLOT}" -- npm run test:e2e:storage-enabled -w @podverse/management-web -- --reporter=list

# Full E2E: API Vitest (apps/api + management-api) + both Playwright apps. For local `npm test`, prefer `test:e2e:api` + `e2e_test_playwright` instead; this target remains for a single all-in-one run.
e2e_test: e2e_deps e2e_seed
	@echo "=== Full E2E suite ==="
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	bash scripts/local-env/exec-e2e.sh "podverse:full-e2e-s$${WORKTREE_SLOT}" -- bash -c '\
		exit_code=0; \
		npm run test -w apps/api && npm run test -w apps/management-api || exit_code=$$?; \
		echo "--- Reseed web E2E data after API tests ---"; \
		EMBED_DEMO_WEB_ORIGIN="http://localhost:$${E2E_WEB_PORT:-4032}" node tools/web/seed-e2e.mjs || exit_code=$$?; \
		echo "--- Reseed management-web app user after the web account truncate ---"; \
		node tools/management-web/seed-e2e.mjs || exit_code=$$?; \
		npm run test:e2e -w @podverse/web -- --reporter=list || exit_code=$$?; \
		npm run test:e2e -w @podverse/management-web -- --reporter=list || exit_code=$$?; \
		npm run test:e2e:cloudflare-enabled -w @podverse/web -- --reporter=list || exit_code=$$?; \
		npm run test:e2e:cookie-consent-enabled -w @podverse/web -- --reporter=list || exit_code=$$?; \
		npm run test:e2e:signup-enabled -w @podverse/web -- --reporter=list || exit_code=$$?; \
		npm run test:e2e:catalog-restricted -w @podverse/web -- --reporter=list || exit_code=$$?; \
		npm run test:e2e:cloudflare-enabled -w @podverse/management-web -- --reporter=list || exit_code=$$?; \
		exit $$exit_code'

# --- Report targets (HTML step reporter with screenshots) ---

# Full E2E with HTML reports
e2e_test_report: e2e_build_packages e2e_deps e2e_seed
	@echo "=== Full E2E report suite ==="
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	ROOT_DIR="$$(pwd)"; \
	TS="$(E2E_REPORT_TIMESTAMP)"; \
	REPORT_BASE="$$ROOT_DIR/.artifacts/e2e-reports/$$TS"; \
	WEB_REPORT="$$REPORT_BASE/web"; \
	WEB_CF_REPORT="$$REPORT_BASE/web-cloudflare-enabled"; \
	WEB_COOKIE_REPORT="$$REPORT_BASE/web-cookie-consent-enabled"; \
	WEB_SIGNUP_REPORT="$$REPORT_BASE/web-signup-enabled"; \
	WEB_CUSTOM_THEMES_NATIVE_REPORT="$$REPORT_BASE/web-custom-themes-native"; \
	WEB_CUSTOM_THEMES_REMOTE_REPORT="$$REPORT_BASE/web-custom-themes-remote"; \
	WEB_CUSTOM_THEMES_COMBO_REPORT="$$REPORT_BASE/web-custom-themes-combo"; \
	WEB_CATALOG_RESTRICTED_REPORT="$$REPORT_BASE/web-catalog-restricted"; \
	MGMT_REPORT="$$REPORT_BASE/management-web"; \
	MGMT_CF_REPORT="$$REPORT_BASE/management-web-cloudflare-enabled"; \
	mkdir -p "$$WEB_REPORT" "$$WEB_CF_REPORT" "$$WEB_COOKIE_REPORT" "$$WEB_SIGNUP_REPORT" \
		"$$WEB_CUSTOM_THEMES_NATIVE_REPORT" "$$WEB_CUSTOM_THEMES_REMOTE_REPORT" "$$WEB_CUSTOM_THEMES_COMBO_REPORT" \
		"$$WEB_CATALOG_RESTRICTED_REPORT" \
		"$$MGMT_REPORT" "$$MGMT_CF_REPORT"; \
	rm -f "$$ROOT_DIR/.artifacts/e2e-reports/latest"; \
	ln -s "$$TS" "$$ROOT_DIR/.artifacts/e2e-reports/latest"; \
	exit_code=0; \
	echo "--- API integration tests ---"; \
	npm run test -w apps/api && npm run test -w apps/management-api || exit_code=$$?; \
	echo "--- Reseed web E2E data after API tests ---"; \
	EMBED_DEMO_WEB_ORIGIN="http://localhost:$${E2E_WEB_PORT:-4032}" node tools/web/seed-e2e.mjs || exit_code=$$?; \
	echo "--- Reseed management-web app user after the web account truncate ---"; \
	node tools/management-web/seed-e2e.mjs || exit_code=$$?; \
	echo "--- Web E2E report ---"; \
	E2E_SPEC_ORDER="$(E2E_SPEC_ORDER_WEB)" \
	PLAYWRIGHT_HTML_OUTPUT_DIR="$$WEB_REPORT" \
	E2E_STEP_SCREENSHOTS=true \
	PLAYWRIGHT_HTML_OPEN=never \
	npm run test:e2e -w @podverse/web -- --reporter=../../scripts/e2e-html-steps-reporter.ts || exit_code=$$?; \
	echo "--- Web Cloudflare-enabled E2E report ---"; \
	PLAYWRIGHT_HTML_OUTPUT_DIR="$$WEB_CF_REPORT" \
	E2E_STEP_SCREENSHOTS=true \
	PLAYWRIGHT_HTML_OPEN=never \
	npm run test:e2e:cloudflare-enabled -w @podverse/web -- --reporter=../../scripts/e2e-html-steps-reporter.ts || exit_code=$$?; \
	echo "--- Web cookie-consent-enabled E2E report ---"; \
	PLAYWRIGHT_HTML_OUTPUT_DIR="$$WEB_COOKIE_REPORT" \
	E2E_STEP_SCREENSHOTS=true \
	PLAYWRIGHT_HTML_OPEN=never \
	npm run test:e2e:cookie-consent-enabled -w @podverse/web -- --reporter=../../scripts/e2e-html-steps-reporter.ts || exit_code=$$?; \
	echo "--- Web signup-enabled E2E report ---"; \
	PLAYWRIGHT_HTML_OUTPUT_DIR="$$WEB_SIGNUP_REPORT" \
	E2E_STEP_SCREENSHOTS=true \
	PLAYWRIGHT_HTML_OPEN=never \
	npm run test:e2e:signup-enabled -w @podverse/web -- --reporter=../../scripts/e2e-html-steps-reporter.ts || exit_code=$$?; \
	echo "--- Web custom themes (native) ---"; \
	PLAYWRIGHT_HTML_OUTPUT_DIR="$$WEB_CUSTOM_THEMES_NATIVE_REPORT" \
	E2E_STEP_SCREENSHOTS=true \
	PLAYWRIGHT_HTML_OPEN=never \
	npm run test:e2e:custom-themes-native -w @podverse/web -- --reporter=../../scripts/e2e-html-steps-reporter.ts || exit_code=$$?; \
	echo "--- Web custom themes (remote) ---"; \
	PLAYWRIGHT_HTML_OUTPUT_DIR="$$WEB_CUSTOM_THEMES_REMOTE_REPORT" \
	E2E_STEP_SCREENSHOTS=true \
	PLAYWRIGHT_HTML_OPEN=never \
	npm run test:e2e:custom-themes-remote -w @podverse/web -- --reporter=../../scripts/e2e-html-steps-reporter.ts || exit_code=$$?; \
	echo "--- Web custom themes (combo) ---"; \
	PLAYWRIGHT_HTML_OUTPUT_DIR="$$WEB_CUSTOM_THEMES_COMBO_REPORT" \
	E2E_STEP_SCREENSHOTS=true \
	PLAYWRIGHT_HTML_OPEN=never \
	npm run test:e2e:custom-themes-combo -w @podverse/web -- --reporter=../../scripts/e2e-html-steps-reporter.ts || exit_code=$$?; \
	echo "--- Web catalog-restricted E2E report ---"; \
	PLAYWRIGHT_HTML_OUTPUT_DIR="$$WEB_CATALOG_RESTRICTED_REPORT" \
	E2E_STEP_SCREENSHOTS=true \
	PLAYWRIGHT_HTML_OPEN=never \
	npm run test:e2e:catalog-restricted -w @podverse/web -- --reporter=../../scripts/e2e-html-steps-reporter.ts || exit_code=$$?; \
	echo "--- Management-web E2E report ---"; \
	E2E_SPEC_ORDER="$(E2E_SPEC_ORDER_MANAGEMENT_WEB)" \
	PLAYWRIGHT_HTML_OUTPUT_DIR="$$MGMT_REPORT" \
	E2E_STEP_SCREENSHOTS=true \
	PLAYWRIGHT_HTML_OPEN=never \
	npm run test:e2e -w @podverse/management-web -- --reporter=../../scripts/e2e-html-steps-reporter.ts || exit_code=$$?; \
	echo "--- Management-web Cloudflare-enabled E2E report ---"; \
	PLAYWRIGHT_HTML_OUTPUT_DIR="$$MGMT_CF_REPORT" \
	E2E_STEP_SCREENSHOTS=true \
	PLAYWRIGHT_HTML_OPEN=never \
	npm run test:e2e:cloudflare-enabled -w @podverse/management-web -- --reporter=../../scripts/e2e-html-steps-reporter.ts || exit_code=$$?; \
	echo ""; \
	echo "=== E2E reports ==="; \
	echo "  Hub:                         $$REPORT_BASE/index.html"; \
	echo "  Web:                         $$WEB_REPORT/index.html"; \
	echo "  Web (Cloudflare enabled):    $$WEB_CF_REPORT/index.html"; \
	echo "  Web (cookie consent):      $$WEB_COOKIE_REPORT/index.html"; \
	echo "  Web (signup enabled):      $$WEB_SIGNUP_REPORT/index.html"; \
	echo "  Web (custom themes native):  $$WEB_CUSTOM_THEMES_NATIVE_REPORT/index.html"; \
	echo "  Web (custom themes remote):  $$WEB_CUSTOM_THEMES_REMOTE_REPORT/index.html"; \
	echo "  Web (custom themes combo):   $$WEB_CUSTOM_THEMES_COMBO_REPORT/index.html"; \
	echo "  Web (catalog restricted):    $$WEB_CATALOG_RESTRICTED_REPORT/index.html"; \
	echo "  Management-web:              $$MGMT_REPORT/index.html"; \
	echo "  Management-web (CF enabled): $$MGMT_CF_REPORT/index.html"; \
	echo "  Latest symlink:              $$ROOT_DIR/.artifacts/e2e-reports/latest/"; \
	RUN_DIRS=$$((ls -1d "$$ROOT_DIR/.artifacts/e2e-reports"/20??????-?????? 2>/dev/null || true) | sort); \
	RUN_COUNT=$$(printf "%s\n" "$$RUN_DIRS" | sed '/^$$/d' | wc -l | tr -d ' '); \
	if [ "$$RUN_COUNT" -gt 10 ]; then \
		REMOVE_COUNT=$$((RUN_COUNT - 10)); \
		printf "%s\n" "$$RUN_DIRS" | sed '/^$$/d' | head -n "$$REMOVE_COUNT" | while IFS= read -r OLD_DIR; do \
			if [ -n "$$OLD_DIR" ]; then \
				rm -rf "$$OLD_DIR"; \
			fi; \
		done; \
		echo "Rotated old E2E reports: kept newest 10 timestamped directories."; \
	fi; \
	node "$$ROOT_DIR/scripts/e2e-html-hub-report.mjs" "$$REPORT_BASE"; \
	if command -v open >/dev/null 2>&1; then \
		[ -f "$$REPORT_BASE/index.html" ] && open "$$REPORT_BASE/index.html" 2>/dev/null || true; \
	elif command -v xdg-open >/dev/null 2>&1; then \
		[ -f "$$REPORT_BASE/index.html" ] && xdg-open "$$REPORT_BASE/index.html" >/dev/null 2>&1 || true; \
	fi; \
	exit $$exit_code

# Scoped web report for one spec (SPEC=apps/web/e2e/foo.spec.ts)
e2e_test_web_report_spec: e2e_build_packages e2e_deps e2e_seed_web
	@test -n "$(SPEC)" || (echo "Usage: make e2e_test_web_report_spec SPEC=apps/web/e2e/foo.spec.ts"; exit 1)
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	ROOT_DIR="$$(pwd)"; \
	TS="$(E2E_REPORT_TIMESTAMP)"; \
	REPORT_BASE="$$ROOT_DIR/.artifacts/e2e-reports/$$TS"; \
	WEB_REPORT="$$REPORT_BASE/web"; \
	mkdir -p "$$WEB_REPORT"; \
	rm -f "$$ROOT_DIR/.artifacts/e2e-reports/latest"; \
	ln -sfn "$$TS" "$$ROOT_DIR/.artifacts/e2e-reports/latest"; \
	WEB_E2E_CMD="npm run test:e2e -w @podverse/web"; \
	case "$(SPEC)" in \
	  *cookie-consent-enabled*) WEB_E2E_CMD="npm run test:e2e:cookie-consent-enabled -w @podverse/web" ;; \
	  *sign-up-legal-consent*) WEB_E2E_CMD="npm run test:e2e:signup-enabled -w @podverse/web" ;; \
	  *custom-themes-native*) WEB_E2E_CMD="npm run test:e2e:custom-themes-native -w @podverse/web" ;; \
	  *custom-themes-remote*) WEB_E2E_CMD="npm run test:e2e:custom-themes-remote -w @podverse/web" ;; \
	  *custom-themes-combo*) WEB_E2E_CMD="npm run test:e2e:custom-themes-combo -w @podverse/web" ;; \
	  *catalog-restricted-*) WEB_E2E_CMD="npm run test:e2e:catalog-restricted -w @podverse/web" ;; \
	esac; \
	PLAYWRIGHT_HTML_OUTPUT_DIR="$$WEB_REPORT" \
	E2E_STEP_SCREENSHOTS=true \
	PLAYWRIGHT_HTML_OPEN=never \
	bash scripts/local-env/exec-e2e.sh "podverse:web-spec-s$${WORKTREE_SLOT}" -- $$WEB_E2E_CMD -- --reporter=../../scripts/e2e-html-steps-reporter.ts $$(echo "$(SPEC)" | tr ',' ' '); \
	node "$$ROOT_DIR/scripts/e2e-html-hub-report.mjs" "$$REPORT_BASE"; \
	if command -v open >/dev/null 2>&1; then \
		[ -f "$$REPORT_BASE/index.html" ] && open "$$REPORT_BASE/index.html" 2>/dev/null || true; \
	elif command -v xdg-open >/dev/null 2>&1; then \
		[ -f "$$REPORT_BASE/index.html" ] && xdg-open "$$REPORT_BASE/index.html" >/dev/null 2>&1 || true; \
	fi; \
	echo "E2E report hub: $$REPORT_BASE/index.html"; \
	echo "E2E report: $$WEB_REPORT/index.html"

# Opt-in PayPal sandbox purchase. Not a dependency of e2e_test or e2e_test_report.
e2e_test_web_paypal_sandbox: e2e_build_packages
	@BILLING_E2E_ENV="dev/env-overrides/local/billing-e2e.env"; \
	if [ -f "$$BILLING_E2E_ENV" ]; then \
		set -a; . "$$BILLING_E2E_ENV"; set +a; \
	fi; \
	BILLING_PAYPAL_ENABLED=true E2E_PAYPAL_SANDBOX=1 npm run test:e2e:paypal-sandbox -w @podverse/web -- --reporter=list

# Custom themes E2E (native / remote / combo) with separate HTML reports
e2e_test_web_custom_themes_report: e2e_build_packages e2e_deps e2e_seed_web
	@echo "=== Web custom themes E2E reports ==="
	@ROOT_DIR="$$(pwd)"; \
	TS="$(E2E_REPORT_TIMESTAMP)"; \
	REPORT_BASE="$$ROOT_DIR/.artifacts/e2e-reports/$$TS"; \
	NATIVE_REPORT="$$REPORT_BASE/web-custom-themes-native"; \
	REMOTE_REPORT="$$REPORT_BASE/web-custom-themes-remote"; \
	COMBO_REPORT="$$REPORT_BASE/web-custom-themes-combo"; \
	mkdir -p "$$NATIVE_REPORT" "$$REMOTE_REPORT" "$$COMBO_REPORT"; \
	rm -f "$$ROOT_DIR/.artifacts/e2e-reports/latest"; \
	ln -sfn "$$TS" "$$ROOT_DIR/.artifacts/e2e-reports/latest"; \
	exit_code=0; \
	echo "--- Web custom themes (native) ---"; \
	PLAYWRIGHT_HTML_OUTPUT_DIR="$$NATIVE_REPORT" \
	E2E_STEP_SCREENSHOTS=true \
	PLAYWRIGHT_HTML_OPEN=never \
	npm run test:e2e:custom-themes-native -w @podverse/web -- --reporter=../../scripts/e2e-html-steps-reporter.ts || exit_code=$$?; \
	echo "--- Web custom themes (remote) ---"; \
	PLAYWRIGHT_HTML_OUTPUT_DIR="$$REMOTE_REPORT" \
	E2E_STEP_SCREENSHOTS=true \
	PLAYWRIGHT_HTML_OPEN=never \
	npm run test:e2e:custom-themes-remote -w @podverse/web -- --reporter=../../scripts/e2e-html-steps-reporter.ts || exit_code=$$?; \
	echo "--- Web custom themes (combo) ---"; \
	PLAYWRIGHT_HTML_OUTPUT_DIR="$$COMBO_REPORT" \
	E2E_STEP_SCREENSHOTS=true \
	PLAYWRIGHT_HTML_OPEN=never \
	npm run test:e2e:custom-themes-combo -w @podverse/web -- --reporter=../../scripts/e2e-html-steps-reporter.ts || exit_code=$$?; \
	echo ""; \
	echo "=== Custom themes E2E reports ==="; \
	echo "  Hub:     $$REPORT_BASE/index.html"; \
	echo "  Native:  $$NATIVE_REPORT/index.html"; \
	echo "  Remote:  $$REMOTE_REPORT/index.html"; \
	echo "  Combo:   $$COMBO_REPORT/index.html"; \
	echo "  Latest:  $$ROOT_DIR/.artifacts/e2e-reports/latest/"; \
	node "$$ROOT_DIR/scripts/e2e-html-hub-report.mjs" "$$REPORT_BASE"; \
	if command -v open >/dev/null 2>&1; then \
		[ -f "$$REPORT_BASE/index.html" ] && open "$$REPORT_BASE/index.html" 2>/dev/null || true; \
	elif command -v xdg-open >/dev/null 2>&1; then \
		[ -f "$$REPORT_BASE/index.html" ] && xdg-open "$$REPORT_BASE/index.html" >/dev/null 2>&1 || true; \
	fi; \
	exit $$exit_code

# Scoped management-web report for one spec (SPEC=apps/management-web/e2e/foo.spec.ts)
e2e_test_management_web_report_spec: e2e_build_packages e2e_deps e2e_seed_management_web
	@test -n "$(SPEC)" || (echo "Usage: make e2e_test_management_web_report_spec SPEC=apps/management-web/e2e/foo.spec.ts"; exit 1)
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	ROOT_DIR="$$(pwd)"; \
	TS="$(E2E_REPORT_TIMESTAMP)"; \
	REPORT_BASE="$$ROOT_DIR/.artifacts/e2e-reports/$$TS"; \
	MGMT_REPORT="$$REPORT_BASE/management-web"; \
	mkdir -p "$$MGMT_REPORT"; \
	rm -f "$$ROOT_DIR/.artifacts/e2e-reports/latest"; \
	ln -sfn "$$TS" "$$ROOT_DIR/.artifacts/e2e-reports/latest"; \
	PLAYWRIGHT_HTML_OUTPUT_DIR="$$MGMT_REPORT" \
	E2E_STEP_SCREENSHOTS=true \
	PLAYWRIGHT_HTML_OPEN=never \
	bash scripts/local-env/exec-e2e.sh "podverse:mgmt-spec-s$${WORKTREE_SLOT}" -- npm run test:e2e -w @podverse/management-web -- --reporter=../../scripts/e2e-html-steps-reporter.ts $$(echo "$(SPEC)" | tr ',' ' '); \
	node "$$ROOT_DIR/scripts/e2e-html-hub-report.mjs" "$$REPORT_BASE"; \
	if command -v open >/dev/null 2>&1; then \
		[ -f "$$REPORT_BASE/index.html" ] && open "$$REPORT_BASE/index.html" 2>/dev/null || true; \
	elif command -v xdg-open >/dev/null 2>&1; then \
		[ -f "$$REPORT_BASE/index.html" ] && xdg-open "$$REPORT_BASE/index.html" >/dev/null 2>&1 || true; \
	fi; \
	echo "E2E report hub: $$REPORT_BASE/index.html"; \
	echo "E2E report: $$MGMT_REPORT/index.html"

# Scoped both apps (WEB_SPEC=... MGMT_SPEC=...)
e2e_test_report_scoped: e2e_build_packages e2e_deps e2e_seed
	@test -n "$(WEB_SPEC)" || (echo "Usage: make e2e_test_report_scoped WEB_SPEC=... MGMT_SPEC=..."; exit 1)
	@ROOT_DIR="$$(pwd)"; \
	TS="$(E2E_REPORT_TIMESTAMP)"; \
	REPORT_BASE="$$ROOT_DIR/.artifacts/e2e-reports/$$TS"; \
	WEB_REPORT="$$REPORT_BASE/web"; \
	MGMT_REPORT="$$REPORT_BASE/management-web"; \
	mkdir -p "$$WEB_REPORT" "$$MGMT_REPORT"; \
	rm -f "$$ROOT_DIR/.artifacts/e2e-reports/latest"; \
	ln -sfn "$$TS" "$$ROOT_DIR/.artifacts/e2e-reports/latest"; \
	exit_code=0; \
	PLAYWRIGHT_HTML_OUTPUT_DIR="$$WEB_REPORT" \
	E2E_STEP_SCREENSHOTS=true \
	PLAYWRIGHT_HTML_OPEN=never \
	npm run test:e2e -w @podverse/web -- --reporter=../../scripts/e2e-html-steps-reporter.ts $$(echo "$(WEB_SPEC)" | tr ',' ' ') || exit_code=$$?; \
	if [ -n "$(MGMT_SPEC)" ]; then \
		PLAYWRIGHT_HTML_OUTPUT_DIR="$$MGMT_REPORT" \
		E2E_STEP_SCREENSHOTS=true \
		PLAYWRIGHT_HTML_OPEN=never \
		npm run test:e2e -w @podverse/management-web -- --reporter=../../scripts/e2e-html-steps-reporter.ts $$(echo "$(MGMT_SPEC)" | tr ',' ' ') || exit_code=$$?; \
	fi; \
	node "$$ROOT_DIR/scripts/e2e-html-hub-report.mjs" "$$REPORT_BASE"; \
	if command -v open >/dev/null 2>&1; then \
		[ -f "$$REPORT_BASE/index.html" ] && open "$$REPORT_BASE/index.html" 2>/dev/null || true; \
	elif command -v xdg-open >/dev/null 2>&1; then \
		[ -f "$$REPORT_BASE/index.html" ] && xdg-open "$$REPORT_BASE/index.html" >/dev/null 2>&1 || true; \
	fi; \
	echo "E2E report hub: $$REPORT_BASE/index.html"; \
	echo "E2E reports: $$WEB_REPORT/index.html $$MGMT_REPORT/index.html"; \
	exit $$exit_code

# --- Mobile E2E (Maestro) ---
# Prefer npm: mobile:dev + mobile:e2e:ios|android + mobile:e2e:test
# Thin Make wrappers preserve muscle-memory; they do not install or start Metro.
# API-backed mobile flows can opt in to shared test deps + web seed.

mobile_e2e_deps: e2e_deps
	@eval "$$(bash scripts/local-env/resolve-slot-env.sh)"; \
	echo "Mobile E2E deps ready (shared test_deps: Postgres $${TEST_DB_PORT}, Valkey $${TEST_KEYVALDB_PORT} db $${TEST_KEYVALDB_DB})."

mobile_e2e_seed: e2e_seed_web
	@echo "Mobile E2E seed ready (reused web seed fixtures)."

mobile_e2e_api:
	@npm run mobile:e2e:api

mobile_e2e_api_bg:
	@npm run mobile:e2e:api:bg

mobile_e2e_api_stop:
	@npm run mobile:e2e:api:stop

mobile_e2e_api_health:
	@npm run mobile:e2e:api:health

mobile_e2e_api_status:
	@npm run mobile:e2e:api:status

mobile_e2e_test_assets:
	@npm run mobile:e2e:test-assets

mobile_e2e_test_assets_bg:
	@npm run mobile:e2e:test-assets:bg

mobile_e2e_test_assets_stop:
	@npm run mobile:e2e:test-assets:stop

mobile_e2e_test_assets_health:
	@npm run mobile:e2e:test-assets:health

mobile_e2e_test_assets_status:
	@npm run mobile:e2e:test-assets:status

mobile_e2e_test:
	@npm run mobile:e2e:test -- $(MOBILE_E2E_DEFAULT_SPEC)

mobile_e2e_test_all:
	@npm run mobile:e2e:test:all

mobile_e2e_test_report_spec:
	@test -n "$(SPEC)" || (echo "Usage: make mobile_e2e_test_report_spec SPEC=hello-world (or SPEC=all)"; exit 1)
	@npm run mobile:e2e:test -- $(SPEC)

e2e_teardown:
	@echo "To stop E2E processes, run: make test_clean"
	@echo "To clean all local infrastructure: make local_clean"
