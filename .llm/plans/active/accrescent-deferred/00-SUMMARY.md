# Accrescent — deferred

Planning notes, not an implementation set. There is no `COPY-PASTA.md`. Written on 2026-12-01
during the `foss-android-build` planning run (#502,
https://github.com/podverse/podverse/issues/502).

**Acceptance is not assumed.** Accrescent is not taking new apps today, and may not accept
Podverse when it does.

## What it is

A listing on Accrescent, a small security-focused Android store. It takes a developer-signed APK
set (`.apks` from bundletool), signature scheme v2 or newer, no debug certificate, not debuggable,
not test-only, no self-updater, and a target SDK in line with Play. Reproducible builds are not
part of its review.

## Why it waits

- Re-read on 2026-12-01: sign-up is limited to allowlisted GitHub accounts, and the page says they
  are not currently accepting new allowlist requests.
- It needs our own signing key (`fdroid-signing-key-deferred`).
- Nothing public ships to anyone before a stable iOS and Google Play beta exists.
  Pre-public test-only APK work under 2026-12-24 does not open Accrescent or its allowlist.

## What has to be true before it starts

- Accrescent's [new app page](https://accrescent.app/docs/guide/getting-started/new-app/) says it
  accepts new developers or allowlist requests again.
- Our signing key exists, and the free-software APK builds cleanly from `apps/mobile/fdroid/`.
- The operator asks for this lane.

## Questions to settle first

- Which application id the Accrescent build uses, given the id question in
  `foss-apk-release-deferred`.
- Whether producing an `.apks` set from the same recipe needs anything beyond bundletool. No new
  branch and no new flavor.
- Do not open an account before the page changes.

## Sources

- `.llm/plans/active/alt-distribution/other-android-stores/00-BRIEF.md` § Accrescent
- Accrescent [publishing requirements](https://accrescent.app/docs/guide/appendix/requirements/)
