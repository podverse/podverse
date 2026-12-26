# In-place update test over v4 F-Droid — deferred

Planning notes, not an implementation set. There is no `COPY-PASTA.md`. Written on 2026-12-01
during the `foss-android-build` planning run (#502,
https://github.com/podverse/podverse/issues/502).

**Required before a production deploy.** F-Droid's recommended version does not move to NextGen
until this test has passed.

## What it is

Prove on our own phones that an installed v4 F-Droid app (`com.podverse.fdroid`, 4.16.3) updates
to NextGen without an uninstall, and that NextGen's first-launch carryover reads the v4 data
(`docs/proposals/v4-to-v5-migration/08-mobile-first-launch-migration.md`).

Android allows the update only with the same application id, a higher version code (above
105004), and the same signing certificate. F-Droid holds the real key, so a local test signs both
builds with one test key of our own.

Three levels, each catching something the previous cannot:

1. **ADB level.** Build v4 4.16.3 from `podverse/podverse-fdroid` at commit
   `a6e1d423d3601386dd9e238073b4dd6e7a17f7d3` and sign it with a test key. Install it and add a
   subscription, an Add by RSS feed, and a download. Build NextGen's free-software APK with the
   same test key and a version code above 105004. Install it over v4 with `adb install -r`, no
   uninstall. Check the carryover reads from doc 08 (subscription and Add by RSS keys, the Save
   Your Podcast List screen, sign-in copy). Doc 08's storage spike passed this way for Play's id;
   a mismatched key fails with `INSTALL_FAILED_UPDATE_INCOMPATIBLE`.
2. **Local F-Droid copy.** Run fdroidserver locally with its own repository keystore. Build v4
   from the current fdroiddata recipe and NextGen from the draft recipe in
   `foss-listing-deferred`, publish both into the local repository, and add that repository to
   the F-Droid client on the phone. Install v4 through the client, then publish NextGen and update
   through the client. This proves the recipe builds in F-Droid's tooling, the version codes
   order correctly per ABI, and the client offers the update. Also try NextGen above a held
   `CurrentVersionCode` with unstable updates off and on, which rehearses the F-Droid beta.
   fdroidserver builds v4 from its published recipe, so the old v4 toolchain does not have to be
   rebuilt by hand.
3. **Real F-Droid signature.** After F-Droid publishes NextGen as an unstable build (the F-Droid
   beta in doc 14), update a phone that has the real F-Droid v4 install through the F-Droid
   client. This is the only test with F-Droid's key. It happens after the metadata merge request,
   before `CurrentVersionCode` moves.

## Why it waits

- The free-software build from #502 has to exist first, with the Firebase-free notifications and
  a clean scan.
- Level 2 needs the draft fdroiddata recipe from `foss-listing-deferred`.
- Level 3 needs F-Droid to publish an unstable NextGen build, which waits for the stable iOS and
  Google Play beta.
- The operator chose to defer the local F-Droid copy for now. Nothing in #502 depends on it.
- Pre-public test-only APKs under 2026-12-24 do not satisfy level 3 or substitute for the real
  F-Droid signature; the F-Droid beta still waits for the stable iOS and Google Play beta.

## What has to be true before it starts

- `apps/mobile/fdroid/README.md` produces a locally installable APK, and the scan in
  `apps/mobile/fdroid/DRIFT.md` has no open blocker.
- A phone or emulator without Play Services that can hold v4 (Android 6.0 or newer).
- For level 2: a local fdroidserver setup and the draft recipe.
- For level 3: the gate is open, and the metadata merge request has merged with
  `CurrentVersionCode` held on v4.

## Questions to settle first

- Which carryover checks count as a pass on F-Droid. Doc 08's list for Play is the starting
  point; v4 F-Droid had no FCM, so the notification prompt check differs.
- Whether level 1 alone is enough before the F-Droid beta, with level 2 required only before
  production.
- Which ABIs to test. v4 shipped four builds; at least arm64-v8a on a phone, plus the emulator's
  ABI.

## Sources

- `docs/proposals/v4-to-v5-migration/14-fdroid.md`
- `docs/proposals/v4-to-v5-migration/08-mobile-first-launch-migration.md` § Storage spike
- fdroiddata recipe:
  https://gitlab.com/fdroid/fdroiddata/-/blob/master/metadata/com.podverse.fdroid.yml
- F-Droid [Build Metadata Reference](https://f-droid.org/docs/Build_Metadata_Reference/)
  (`CurrentVersionCode`, unstable versions)
