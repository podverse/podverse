# Renovate pull requests — handle one at a time

Status: order only. This is not a plan-runner set. There is no `COPY-PASTA.md`. Do not
implement the whole list in one pass.

Written: 5 December 2026. The list below is what is still open. Re-read GitHub before
starting an item. Renovate rebases these branches.

## When an item is finished

A pull request is finished when it is merged to `develop`, or when it is closed because
the work landed some other way. In that same change to this file:

- Delete that item from **Order**.
- Delete any **Hard order** row that names it. If the row still names a pull request that
  is open, keep the row and drop only the finished number.
- Renumber **Order** from 1 so the first remaining item is the next one to take.
- Do not add a "done" section, and do not leave the finished item anywhere in this file.

When **Order** has no items left, delete this file. Do not move it to `completed/`. The
plan is finished only when the file is gone.

## How to take the next item

Take the item numbered 1. One pull request, then stop. Merge it and remove it here, or
leave a note on that row and move on only when this one is blocked on a decision.

When GitHub reports the branch conflicting, merge `origin/develop` into that `renovate/*`
branch and push the result to the same remote ref. The local pre-push hook rejects a
branch named `renovate/*`. From a typed local branch, push with
`git push origin HEAD:renovate/<name>`.

A pull request that edits `.github/workflows/` cannot be merged by a `gh` token that has
`repo` without `workflow`. Merge that one on the GitHub website, or run
`gh auth refresh -s workflow` first. #574 is in that group.

Do not tick boxes on the Dependency Dashboard.

## Hard order

These are requirements, not preferences.

| First | Then | Why |
| --- | --- | --- |
| 18.7 is on develop; start a database on it | #578 Postgres 19 | 19 is a major upgrade. Start a database on 18.7 before `pg_upgrade`. |
| #589 i18next 27 | #590 react-i18next 18 | react-i18next 18 requires `i18next` >= 27. |
| #574 Node 26 workflows | #577 Node 26 images | CI and the images should move together. Workflows first. |
| #584 OkHttp 5 | #565 core-ktx 1.19.1 | Same `build.gradle`. core-ktx 1.19.1 also needs a compile SDK and Gradle plugin bump, so it is its own change. |
| everything else | #591 lockfile maintenance | That branch rewrites both lockfiles. |

## Order

### Dev tools

Each of these can fail lint or unit tests. Fix that on the renovate branch, then merge.

1. **[#573](https://github.com/podverse/podverse/pull/573) jsdom 31.** Unit tests that need a DOM.
   Left for review on 5 December 2026. Conflicts with `develop` after #567 and #569.
   jsdom 31 moves focus asynchronously and ships `PointerEvent`, so the UI
   `activeElement` tests and the web drag tests need a local run before merge.
2. **[#576](https://github.com/podverse/podverse/pull/576) Vitest 5.** After jsdom.
3. **[#568](https://github.com/podverse/podverse/pull/568) `@next/bundle-analyzer` 16.** Dev
   tool. The diff drops the nested 15.5.29 copy. Confirm 16 resolves and its Next peer matches
   the Next version in the repo before merging.

### Root library majors

4. **[#571](https://github.com/podverse/podverse/pull/571) `http-proxy-agent` 9.** An override
   that forces the whole tree. Confirm callers still construct the agent the same way.
5. **[#575](https://github.com/podverse/podverse/pull/575) `teeny-request` 11.** Override used
   by `@google-cloud/storage`. After the agent bump.
6. **[#587](https://github.com/podverse/podverse/pull/587) `glob` 15.** Direct pin, and the
   override forces every consumer onto 15. Version 15 removes `globStream`. Search for that
   call before merging. Glob 14 is on develop. This bump replaces it with 15.
7. **[#580](https://github.com/podverse/podverse/pull/580) `@apidevtools/swagger-parser` 13.**
   Jumps from 10, pulls `js-yaml` 5, and wants Node >= 22.19. OpenAPI tooling only.

### i18n pair

8. **[#589](https://github.com/podverse/podverse/pull/589) i18next 27.**
9. **[#590](https://github.com/podverse/podverse/pull/590) react-i18next 18.** Only after #589
    is on develop. Then merge develop into this branch so the peer is satisfied.

### Mobile product

10. **[#583](https://github.com/podverse/podverse/pull/583) `@react-native-async-storage/async-storage` 3.**
    Stored device data goes through this module. Read the 3.x upgrade notes before merging.
11. **[#585](https://github.com/podverse/podverse/pull/585) expo-iap 6.** Purchase flow. Read the
    6.x upgrade notes and keep it off the async-storage review.
12. **[#584](https://github.com/podverse/podverse/pull/584) OkHttp 5.5.1.** One line in the
    media-engine Gradle file. Compile the Android module. Media3's OkHttp data source has to
    accept OkHttp 5.
13. **[#565](https://github.com/podverse/podverse/pull/565) `androidx.core:core-ktx` 1.19.1.**
    Do not merge the pin alone. 1.19.0 requires `compileSdk` 37 and Android Gradle Plugin 9.1
    or newer. The module is on `compileSdk` 36. Put the SDK and plugin bump on this branch,
    then compile.

### API, runtime, toolchain

14. **[#586](https://github.com/podverse/podverse/pull/586) Express 5.** One line, and a breaking
    server release (routing, path matching, query parsing). Give it its own pass through the API.
15. **[#574](https://github.com/podverse/podverse/pull/574) Node 26 in GitHub workflows.** Four
    workflow files. The merge needs the `workflow` scope.
16. **[#577](https://github.com/podverse/podverse/pull/577) Node 26 in Dockerfiles and jobs.**
    Immediately after #574. Images, the local extension Dockerfiles, and the superuser cron
    jobs. `.nvmrc` is a separate check: if this branch does not move it, move it in the same change.
17. **[#579](https://github.com/podverse/podverse/pull/579) TypeScript 5.9 → 7.** Touches
    package manifests across apps, packages, and tools. After the Node pair so a type error is
    the only new variable. No engines line was confirmed that forces Node 26 first; the order
    is so the two changes are not debugged together.

### Database major, then lockfiles

18. **[#578](https://github.com/podverse/podverse/pull/578) Postgres 19.** 18.7 is on develop.
    Start a database on 18.7 before this. This is `pg_upgrade`, new baselines, and a
    data-directory migration. Not a tag swap.
19. **[#591](https://github.com/podverse/podverse/pull/591) Lockfile maintenance.** Last.
    Rebase onto develop after the package bumps above, then merge. Doing it earlier guarantees
    another conflict on every later package pull request.
