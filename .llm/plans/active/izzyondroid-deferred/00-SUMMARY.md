# IzzyOnDroid — deferred

Planning notes, not an implementation set. There is no `COPY-PASTA.md`. Written on 2026-12-01
during the `foss-android-build` planning run (#502,
https://github.com/podverse/podverse/issues/502).

**Acceptance is not assumed.** IzzyOnDroid may decline, and that is an acceptable outcome.

## What it is

An attempt to list Podverse in the IzzyOnDroid repository. IzzyOnDroid does not compile. It takes
the developer's signed, non-debuggable release APK from a tagged GitHub release and rebuilds to
compare when it can. The detailed rules are in
`.llm/plans/active/alt-distribution/other-android-stores/00-BRIEF.md` § IzzyOnDroid.

## Why it waits

- It needs the GitHub Release APK (`foss-apk-release-deferred`) and our own signing key
  (`fdroid-signing-key-deferred`). Neither exists.
- No public listing or store request before a stable iOS and Google Play beta exists.
  Pre-public test-only APK work under 2026-12-24 is not a request to IzzyOnDroid.
- The APK size decides whether to ask at all. Re-read on 2026-12-01: IzzyOnDroid reserves about
  30 MB per app as a rule of thumb, which is also the cap for a single APK, with justified
  exceptions. React Native apps are a common reason for large files.

## What has to be true before it starts

- A release-sized arm64-v8a APK exists and its size is recorded (the #502 recipe measures it; see
  `apps/mobile/fdroid/README.md`). Re-measure if that number is older than the current release.
- The GitHub Release APK lane ships, signed with our key, on a tagged release IzzyOnDroid can
  watch.
- The id question in `foss-apk-release-deferred` is answered.

## Questions to settle first

- **Which release.** The first stable main release, or staging prereleases. Prereleases make a
  poor stable listing.
- **Overlap with F-Droid.** Confirm with IzzyOnDroid whether they list an app whose stable build is
  in the official F-Droid repository under F-Droid's signature, with their copy under ours. Their
  policy mentions a different application id for that case.
- **Over 30 MB.** Ask once, with the size, the ABI, and why the runtime is large. If they decline,
  record "skipped" in `alt-distribution/00-INDEX.md` and stop. Do not remove the media engine or
  Hermes to get under the cap.
- The operator sends the request. The agent does not.

## Sources

- `.llm/plans/active/alt-distribution/other-android-stores/00-BRIEF.md`
- IzzyOnDroid [inclusion policy](https://izzyondroid.org/docs/general/AppInclusionPolicy/),
  [new app inclusions](https://izzyondroid.org/contributing/NewAppInclusions/),
  [FAQ](https://izzyondroid.org/faq/)
