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
| #574 Node 26 workflows | #577 Node 26 images | CI and the images should move together. Workflows first. |
| #584 OkHttp 5 | #565 core-ktx 1.19.1 | Same `build.gradle`. core-ktx 1.19.1 also needs a compile SDK and Gradle plugin bump, so it is its own change. |
| everything else | #591 lockfile maintenance | That branch rewrites both lockfiles. |

## Order

### Root library majors

1. **[#571](https://github.com/podverse/podverse/pull/571) `http-proxy-agent` 9.** An override
   that forces the whole tree. Confirm callers still construct the agent the same way.
   **Blocked on an operator decision (5 Dec).** Do not merge as built. Renovate's lockfile
   deletes the hoisted `http-proxy-agent` 7.0.2 that `@apimatic/proxy` (PayPal SDK) requires;
   loading `@paypal/paypal-server-sdk` then throws `Cannot find module 'http-proxy-agent'`.
   A full Linux lockfile regen restores 7.0.2 but npm still does not apply the 9.1.0 override
   to `teeny-request`, so the bump is a no-op. `teeny-request` 10 and 11 both declare
   `http-proxy-agent ^7`, and 9 is ESM-only. Recommended: close #571 and either drop the
   nested `teeny-request > http-proxy-agent` override or tell Renovate to ignore
   `http-proxy-agent` >= 8.
2. **[#580](https://github.com/podverse/podverse/pull/580) `@apidevtools/swagger-parser` 13.**
   Jumps from 10, pulls `js-yaml` 5, and wants Node >= 22.19. OpenAPI tooling only.
   **Blocked on an operator decision (5 Dec).** Do not merge as built. `loadOpenApiSpec`
   calls `SwaggerParser.parse` on `PODVERSE_API_BASE_URL + /docs.yaml` with no resolver
   options. v12+ defaults `safeUrlResolver` on, and v16 of the ref parser then refuses
   hostnames that are localhost or that resolve to a private address. That covers the
   local default (`http://localhost:3000/api/v2`), the local container
   (`http://podverse_local_api:3000/api/v2`), and the cluster env
   (`http://podverse-api:3000/api/v2` in `infra/k8s/base/mcp/source/mcp.env`).
   `loadLiveRegistry` swallows that error. List tools comes back empty and a tool call
   returns the release-gate wait sentence. The process stays up.
   The file-path unit test still passes, and Node 24 already meets `>=22.19`. `js-yaml`
   5 is only the ref parser's dependency. Recommended: keep this open until
   `loadOpenApiSpec` loads that URL with the app's own fetch (then dereference the
   object), or explicitly allows that host.

### Mobile product

3. **[#585](https://github.com/podverse/podverse/pull/585) expo-iap 6.** Purchase flow.
   **Left for review (5 Dec).** 6.0.0 is OpenIAP Client Protocol 1.0 with native
   `openiap-apple` and `openiap-google` 4.0. The billing clients already send the
   `apple` / `google` request shape. Later 6.x notes change `verifyPurchase` and add
   `PurchaseInProgress`. Not compiled here.
4. **[#584](https://github.com/podverse/podverse/pull/584) OkHttp 5.5.1.** One line in the
   media-engine Gradle file. **Left for review (5 Dec).** `media3-datasource-okhttp` 1.4.1
   is built against OkHttp 4.12. Binary compatibility with 5.5.1 was not confirmed, and the
   Android module was not compiled.
5. **[#565](https://github.com/podverse/podverse/pull/565) `androidx.core:core-ktx` 1.19.1.**
   **Left for review (5 Dec).** Do not merge the pin alone. 1.19.0 requires `compileSdk` 37
   and Android Gradle Plugin 9.1 or newer. The module is on `compileSdk` 36. That toolchain
   bump is its own change.

### API, runtime, toolchain

6. **[#574](https://github.com/podverse/podverse/pull/574) Node 26 in GitHub workflows.** Four
   workflow files. The merge needs the `workflow` scope. **Left for review (5 Dec).** Node
   moves as one change: `.nvmrc`, Dockerfiles, CI, and manifests. This pull request only
   edits workflows. `.nvmrc` is still 24.
7. **[#577](https://github.com/podverse/podverse/pull/577) Node 26 in Dockerfiles and jobs.**
   Immediately after #574. **Left for review (5 Dec).** Images and the superuser cron jobs
   move to `node:26`. `.nvmrc` and the Nix flake do not. Keep it with #574.
8. **[#579](https://github.com/podverse/podverse/pull/579) TypeScript 5.9 → 7.** Touches
   package manifests across apps, packages, and tools, resolving 7.0.2. **Left for review
   (5 Dec).** A compiler major needs a type-check pass before merge. After the Node pair so
   a type error is the only new variable.

### Database major, then lockfiles

9. **[#578](https://github.com/podverse/podverse/pull/578) Postgres 19.** 18.7 is on develop.
   **Left for review (5 Dec).** The diff only swaps image tags to `postgres:19.0`. There is
   no `pg_upgrade` and no regenerated baseline. Start a database on 18.7 before that work.
10. **[#591](https://github.com/podverse/podverse/pull/591) Lockfile maintenance.** Last.
    **Left for review (5 Dec).** The root lockfile refresh resolves `puppeteer-core` from
    26.0.0 down to 25.19.0. `http-proxy-agent` stays at 7.0.2. Rebase after any package
    bump above, then decide whether that downgrade is acceptable.
