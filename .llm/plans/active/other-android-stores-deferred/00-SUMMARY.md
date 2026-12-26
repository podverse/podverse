# Amazon and other Android stores — deferred

Planning notes, not an implementation set. There is no `COPY-PASTA.md`. Written on 2026-12-01
during the `foss-android-build` planning run (#502,
https://github.com/podverse/podverse/issues/502).

**Acceptance is not assumed.** None of these stores has been asked, and any of them may decline.

## What it is

Listings on Amazon Appstore, Samsung Galaxy Store, Huawei AppGallery, Xiaomi, OPPO, and similar
device-maker stores. Several are larger than F-Droid. They are not free-software peers of it.

## Why it waits

- `.llm/plans/active/alt-distribution/00-INDEX.md` decision 13 keeps them out of this effort.
- Each implies a second review process and, for digital goods, a second billing SDK. That SDK
  would fail the free-software scan, so it would need yet another build configuration.
- The listing would be a Play-flavor build, not the free-software APK, which makes it a new plan
  set rather than an extension of the F-Droid work.
- Nothing public ships to anyone before a stable iOS and Google Play beta exists.
  Pre-public test-only APK work under 2026-12-24 does not request an OEM store or change
  decision 13.

## What has to be true before it starts

- The operator asks for that audience and writes a new decision in the index's Overrides section.
- The Play-flavor production build exists under the v4 Play id.

## Questions to settle first

- Which store, and why that audience.
- How membership purchase works there: the store's billing SDK, or the website.
- Whether the store is in the first wave of Android developer verification partners, and what
  registration it needs.
- Aptoide and other stores that republish APKs stay out regardless. We do not upload to them.

## Sources

- `.llm/plans/active/alt-distribution/other-android-stores/00-BRIEF.md` § Stores we are not
  joining
- `.llm/plans/active/alt-distribution/fdroid-policy/00-BRIEF.md` § Play and Apple standing
