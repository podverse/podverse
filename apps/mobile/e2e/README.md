# Mobile E2E flows

**Run the tests:** [HOW-TO-RUN.md](./HOW-TO-RUN.md) (start there). That runbook
begins with unit, API, and web tests. Do not jump to `mobile:e2e:test:all`.

Mobile E2E uses **Maestro**. Detox was rejected for this Expo app because of the
native wiring.

## Device matrix

| Role                   | iOS                           | Android                   |
| ---------------------- | ----------------------------- | ------------------------- |
| Manual (dev)           | `"iPhone 17 Pro"`             | `Pixel_6_Pro_API_33`      |
| Automated (E2E phone)  | `"iPhone 17 Pro E2E"`         | `Pixel_6_Pro_API_33_e2e`  |
| Automated (E2E tablet) | `"iPad Pro 13-inch (M4) E2E"` | `Pixel_Tablet_API_33_e2e` |

Tablet slots are **opt-in** (`npm run mobile:e2e:test -- tablet`); see
[HOW-TO-RUN.md § Tablet screenshots](./HOW-TO-RUN.md#tablet-screenshots-opt-in).

Rendered tablet E2E intentionally targets the wide-tablet endpoints (iPad Pro 13" + Pixel Tablet).
The 600–899dp mid-band is covered by breakpoint unit tests and remains out of the default rendered
PR matrix; an optional nightly-only mid-band emulator can be added under master-plan 18.16.

## Report slots (OS + form factor)

```text
.artifacts/mobile-e2e-reports/latest/
  index.html              # hub
  ios-phone/index.html
  android-phone/index.html
  ios-tablet/index.html   # when tablet flow runs
  android-tablet/index.html
```

Each slot HTML matches web E2E chrome (summary + Prev/Next Shot/Test/Error).

Use **separate terminals** for Metro and E2E installs. `npm run mobile:e2e:test` boots E2E
devices and runs Maestro, but it is **strict**: **Mobile E2E Metro** must already be on `:8081`
(`mobile:dev:e2e` for API-backed), and the app must already be installed on each E2E slot (no
auto-install, no background Metro). See [HOW-TO-RUN.md § Pause local for Maestro](./HOW-TO-RUN.md#pause-local-for-maestro).

Manual `npm run mobile:ios` / `mobile:android` default to manual device names.

## Directory and naming

Keep all mobile E2E specs under `apps/mobile/e2e/` (not repo-root Playwright paths).

Use one flow file per area:

- `apps/mobile/e2e/<area>.yaml`
- `<area>` is kebab-case (for example: `hello-world`, `auth-account-journey`, `home`)
- Do not use Detox-style `.e2e.ts` naming in this repo's mobile track
- Include `takeScreenshot` steps so the HTML report has images to show
- After every `launchApp` (especially with `clearState: true`), `runFlow: shared/connect-dev-client.yaml`
  before asserting app UI

`SPEC` naming follows the same basename without `.yaml` (for example `hello-world` maps to
`apps/mobile/e2e/hello-world.yaml`).

A flow selector is the basename of `apps/mobile/e2e/<area>.yaml`. The phone list is
[HOW-TO-RUN.md § Complete area list](./HOW-TO-RUN.md#complete-area-list). Do not copy the names
onto this page.

The runner includes a new top-level YAML file in `mobile:e2e:test:all` on its own, and
[HOW-TO-RUN.md](./HOW-TO-RUN.md) and
[FULL-REPO-VERIFICATION-COMMANDS.md](/docs/testing/FULL-REPO-VERIFICATION-COMMANDS.md)
still get the new command when a flow is added.

Thin Make aliases: `make mobile_e2e_test` / `make mobile_e2e_test_report_spec SPEC=…` call the same
npm test script (`SPEC=all` for the full suite).

## Dev client launcher (and the release-build alternative)

Local mobile E2E uses an **Expo development client** + Metro (`npm run mobile:dev`). After
`clearState`, the launcher shows again, so flows go through `shared/connect-dev-client.yaml`, which
connects to Metro before assertions. The **developer menu** does not open at launch: the dev client
is built with `showMenuAtLaunch: false`, `skipOnboarding: true`, and `toolsButton: false` (see
[HOW-TO-RUN.md § Dev-client developer menu](./HOW-TO-RUN.md#dev-client-developer-menu)). That is
intentional for the fast local loop (no full native rebuild on every JS change).

**CI-grade / release-path alternative** (not wired yet): run Maestro against a **non-dev-client**
preview/release binary (no launcher, no developer menu, no Metro). Today
[`eas.json`](../eas.json) has `internal` (`developmentClient: true`), `beta`, and `production` —
there is no dedicated simulator/preview E2E profile. Prefer that path for CI later; keep the dismiss
flow for day-to-day Metro E2E.

## Parallel worktree guidance

Maestro YAML specs in `apps/mobile/e2e/**` are safe to author in parallel per feature Track and
worktree.

For setup and scoping patterns, follow
[`mobile-worktree-scope`](/.cursor/skills/mobile-worktree-scope/SKILL.md).

Do not assume native module work (`apps/mobile/ios`, `apps/mobile/android`, `apps/mobile/modules`)
is always conflict-free; isolate native edits in dedicated worktrees when bridge or build changes
overlap.

Test environment and seed expectations for UI-only vs API-backed flows:
`apps/mobile/e2e/TEST-ENV.md`.

After running, review screenshots from the hub at `.artifacts/mobile-e2e-reports/latest/index.html`
(slot reports: `ios-phone/index.html`, `android-phone/index.html`; raw Maestro HTML is
`maestro.html` beside each slot).
