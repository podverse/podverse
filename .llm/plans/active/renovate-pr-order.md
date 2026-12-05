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

A pull request that edits `.github/workflows/` cannot be merged by the current `gh` token
(`repo` without `workflow`). Merge that one on the GitHub website, or run
`gh auth refresh -s workflow` first. #563 and #574 are in that group.

Do not tick boxes on the Dependency Dashboard.

## Hard order

These are requirements, not preferences.

| First | Then | Why |
| --- | --- | --- |
| #563 Postgres 18.7 | #578 Postgres 19 | 19 is a major upgrade. Land the 18.7 patch and start a database on it before `pg_upgrade`. |
| #589 i18next 27 | #590 react-i18next 18 | react-i18next 18 requires `i18next` >= 27. |
| #574 Node 26 workflows | #577 Node 26 images | CI and the images should move together. Workflows first. |
| #584 OkHttp 5 | #565 core-ktx 1.19.1 | Same `build.gradle`. core-ktx 1.19.1 also needs a compile SDK and Gradle plugin bump, so it is its own change. |
| #566 npm non-major | every later `package.json` pull request | #566 already conflicts with develop. Rebase it once, then let the later bumps sit on top. |
| everything else | #591 lockfile maintenance | That branch rewrites both lockfiles. |

## Order

### Patch and images

1. **[#563](https://github.com/podverse/podverse/pull/563) Postgres 18.3 → 18.7.** Reviewed.
   The baseline SQL matches develop aside from the dump header. An 18 data directory starts
   on 18.7 without `pg_upgrade`. Needs the workflow-scope merge above.
2. **[#561](https://github.com/podverse/podverse/pull/561) LND 0.19.3 → 0.21.8.** Local
   recipient nodes only. The branch already drops `--bitcoin.active` and sets `--nobootstrap`.
   Existing recipient volumes move forward and do not open on the old image.
3. **[#562](https://github.com/podverse/podverse/pull/562) OpenTelemetry collector 0.120 → 0.166.**
   The branch renames `hostmetrics` to `host_metrics` and `otlp/traces` to `otlp_grpc/traces`.
   Read the rest of the generated config against the 0.166 collector before merging. Rebuild
   the extension image.
4. **[#560](https://github.com/podverse/podverse/pull/560) Meilisearch 1.58 → 1.59.** One-way
   upgrade of `/meili_data`. Snapshot the volume first. Browse result counts stop at the
   engine default of 1000.
5. **[#557](https://github.com/podverse/podverse/pull/557) ActiveMQ Artemis 2.37 → 2.44.**
   2.40 replaces the web console. Jolokia drops an `https` Origin that arrives as HTTP, which
   is what a TLS-terminating proxy does. Check the alpha console path before rolling it.

### Non-major package bump

6. **[#566](https://github.com/podverse/podverse/pull/566) npm non-major.** Conflicts with
   develop. Merge develop first. The root side is patch pins (`sharp`, `glob` 14, `esbuild`,
   `prettier-plugin-sh`). The mobile side is the real review: React Native 0.88.1, Reanimated
   4.8, Worklets 0.14 (Reanimated's peer), gesture-handler 3.5, safe-area-context, and svg.

### Dev tools

Each of these can fail lint or unit tests. Fix that on the renovate branch, then merge.

7. **[#570](https://github.com/podverse/podverse/pull/570) eslint-plugin-simple-import-sort 12 → 14.**
   Version 13 reorders mixed import styles from the same module. Run lint. An autofix commit
   on the branch is expected.
8. **[#572](https://github.com/podverse/podverse/pull/572) inquirer 14.** Prompt API. Check
   the scripts that call it.
9. **[#567](https://github.com/podverse/podverse/pull/567) `@dotenvx/dotenvx` 2.** How env
   files load locally and in CI.
10. **[#569](https://github.com/podverse/podverse/pull/569) `@vitejs/plugin-react` 6.** Before
    Vitest, so the test runner bump is not also a plugin bump.
11. **[#573](https://github.com/podverse/podverse/pull/573) jsdom 31.** Unit tests that need a DOM.
12. **[#576](https://github.com/podverse/podverse/pull/576) Vitest 5.** After the Vite plugin and jsdom.
13. **[#568](https://github.com/podverse/podverse/pull/568) `@next/bundle-analyzer` 16.** Dev
    tool. The diff drops the nested 15.5.29 copy. Confirm 16 resolves and its Next peer matches
    the Next version in the repo before merging.

### Root library majors

14. **[#571](https://github.com/podverse/podverse/pull/571) `http-proxy-agent` 9.** An override
    that forces the whole tree. Confirm callers still construct the agent the same way.
15. **[#575](https://github.com/podverse/podverse/pull/575) `teeny-request` 11.** Override used
    by `@google-cloud/storage`. After the agent bump.
16. **[#587](https://github.com/podverse/podverse/pull/587) `glob` 15.** Direct pin, and the
    override forces every consumer onto 15. Version 15 removes `globStream`. Search for that
    call before merging. Do this after #566 so the glob 14 patch is not reverted.
17. **[#580](https://github.com/podverse/podverse/pull/580) `@apidevtools/swagger-parser` 13.**
    Jumps from 10, pulls `js-yaml` 5, and wants Node >= 22.19. OpenAPI tooling only.

### i18n pair

18. **[#589](https://github.com/podverse/podverse/pull/589) i18next 27.**
19. **[#590](https://github.com/podverse/podverse/pull/590) react-i18next 18.** Only after #589
    is on develop. Then merge develop into this branch so the peer is satisfied.

### Mobile product

20. **[#583](https://github.com/podverse/podverse/pull/583) `@react-native-async-storage/async-storage` 3.**
    Stored device data goes through this module. Read the 3.x upgrade notes before merging.
21. **[#585](https://github.com/podverse/podverse/pull/585) expo-iap 6.** Purchase flow. Read the
    6.x upgrade notes and keep it off the async-storage review.
22. **[#584](https://github.com/podverse/podverse/pull/584) OkHttp 5.5.1.** One line in the
    media-engine Gradle file. Compile the Android module. Media3's OkHttp data source has to
    accept OkHttp 5.
23. **[#565](https://github.com/podverse/podverse/pull/565) `androidx.core:core-ktx` 1.19.1.**
    Do not merge the pin alone. 1.19.0 requires `compileSdk` 37 and Android Gradle Plugin 9.1
    or newer. The module is on `compileSdk` 36. Put the SDK and plugin bump on this branch,
    then compile.

### API, runtime, toolchain

24. **[#586](https://github.com/podverse/podverse/pull/586) Express 5.** One line, and a breaking
    server release (routing, path matching, query parsing). Give it its own pass through the API.
25. **[#574](https://github.com/podverse/podverse/pull/574) Node 26 in GitHub workflows.** Four
    workflow files. Same workflow-scope merge as #563.
26. **[#577](https://github.com/podverse/podverse/pull/577) Node 26 in Dockerfiles and jobs.**
    Immediately after #574. Images, the local extension Dockerfiles, and the superuser cron
    jobs. `.nvmrc` is a separate check: if this branch does not move it, move it in the same change.
27. **[#579](https://github.com/podverse/podverse/pull/579) TypeScript 5.9 → 7.** Touches
    package manifests across apps, packages, and tools. After the Node pair so a type error is
    the only new variable. No engines line was confirmed that forces Node 26 first; the order
    is so the two changes are not debugged together.

### Database major, then lockfiles

28. **[#578](https://github.com/podverse/podverse/pull/578) Postgres 19.** Only after #563 is
    on develop and a database has started on 18.7. This is `pg_upgrade`, new baselines, and a
    data-directory migration. Not a tag swap.
29. **[#591](https://github.com/podverse/podverse/pull/591) Lockfile maintenance.** Last.
    Rebase onto develop after the package bumps above, then merge. Doing it earlier guarantees
    another conflict on every later package pull request.
