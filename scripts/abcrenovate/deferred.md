# abcrenovate deferred branches

Each `##` heading is a Renovate branch name. While that heading is present,
`./scripts/abcrenovate/run.sh` skips that pull request: no agent, no comment, no
close. The open pull request is the tracking. Delete the heading when the
blocker is gone so the next run can pick the pull request up again.

## renovate/major-typescript

`tsc` is TypeScript 7 through the `@typescript/native` alias, including in
`apps/mobile`. The package named `typescript` stays on `@typescript/typescript6`
until `typescript-eslint` accepts 7, because TypeScript 7.0 ships no compiler API.
Skip a pull request on this branch when it would point `typescript` at TypeScript 7.
Delete this heading when `npm view typescript-eslint@latest peerDependencies` allows `7`.
