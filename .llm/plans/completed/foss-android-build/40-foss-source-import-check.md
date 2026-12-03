**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 40 — Source check for Firebase and store-billing imports

## Issue

https://github.com/podverse/podverse/issues/502 (#502)

## Rows

R34

## Runs after

20

## Goal

`npm --prefix apps/mobile run test` fails when app source pulls `@react-native-firebase/*` or
`expo-iap` into the shared module graph from anywhere except the files that already isolate
those packages. The check is a node unit test. It does not run Gradle and it does not read an APK.

## What the code does today

Checked on 1 December 2026.

- `apps/mobile/src/push/firebaseNativeModules.ts` is the only file that loads Firebase. It uses
  `require('@react-native-firebase/app')` and `require('@react-native-firebase/messaging')`.
  Nothing uses a static `import` of those packages.
- `apps/mobile/src/billing/playBillingClient.ts` and
  `apps/mobile/src/billing/storekitBillingClient.ts` are the only files with a value import from
  `expo-iap`. `apps/mobile/src/billing/normalizeStorePurchase.ts` uses `import type` only.
- `apps/mobile/src/billing/createBillingClient.ts` loads the two client files with
  `await import('./storekitBillingClient')` and `await import('./playBillingClient')` inside
  `loadStoreClient`. No file has a static `from './playBillingClient'` or
  `from './storekitBillingClient'`.
- `apps/mobile/fossNativeModules.js` and `apps/mobile/app.config.ts` name the Firebase packages
  in string arrays. They do not import them.
- `apps/mobile/vitest.config.ts` lists test files in an explicit `include` array.
  `fossNativeModules.test.ts` is one entry. Plan 20 adds `fdroid/expoNotificationsPatch.test.ts`
  directly after it. Mobile tests load CommonJS with `createRequire`, as that test does.
- Java and Kotlin under `apps/mobile/modules/podverse-media-engine` are not part of this check.
  The Android Auto descriptor string lives in that module's manifest. Plan 41's dex scan is what
  keeps that string from looking like a Play Services library.

## Decisions (settled; transcribe, do not reopen)

- **Value imports are the failure. Type-only imports are not.** `import type` and `export type`
  are erased and do not put the package in the Metro graph. A value `import`, `export … from`,
  `require()`, or `import()` of the packages is the check.
- **Gate files, exact:**
  - `src/push/firebaseNativeModules.ts` may `require` only
    `@react-native-firebase/app` and `@react-native-firebase/messaging`. A static `import` or
    `import()` of either package fails, in this file and everywhere else.
  - `src/billing/playBillingClient.ts` and `src/billing/storekitBillingClient.ts` may value-import
    `expo-iap`. They may not `require` it, and they may not import Firebase.
  - `src/billing/createBillingClient.ts` may load the two client modules only with `import()`.
    A static `from` of either client fails, including in this file.
  - `require('expo-iap')` and `import('expo-iap')` fail in every file.
- **A static import of a gate file is the same failure as a static import of the package.**
  Metro would follow it onto the startup path. Dynamic `import()` of `playBillingClient` or
  `storekitBillingClient` is allowed only in `createBillingClient.ts`.
- **The walk covers app source, including tests.** Fixture strings in the new test are built by
  concatenation so the file on disk does not contain a contiguous forbidden specifier.
- **No Java, Kotlin, XML, or Gradle in this check.** Plan 41 owns the compiled graph.

## Files

apps/mobile/fdroid/fossSourceImports.js
apps/mobile/fdroid/fossSourceImports.test.ts
apps/mobile/vitest.config.ts

## Steps

### 1. `apps/mobile/fdroid/fossSourceImports.js` (new, CommonJS)

Same module style as `apps/mobile/fossNativeModules.js`: `require`, JSDoc types,
`module.exports`. No TypeScript. Header comment: this module reports value imports and
`require` calls that pull Firebase or `expo-iap` in from outside the gate files. It reads
source text. It does not build an APK.

Export `classifySource(relativePath, source)` and `findForbiddenSourceImports(mobileRoot)`.
`findForbiddenSourceImports` calls `classifySource` once per file. `mobileRoot` is the absolute
path of `apps/mobile`. Return an array of `{ file, specifier, kind }`. `file` is relative to
`mobileRoot` with forward slashes. `kind` is `'import'`, `'require'`, or `'dynamic-import'`.
An empty array means the tree passes. Sort the array by `file`, then `specifier`, then `kind`.

**Walk.** Recurse from `mobileRoot`. Skip a directory named `node_modules`, `android`, `ios`,
`dist`, `.expo`, or `coverage`. Read files whose extension is `.ts`, `.tsx`, `.js`, `.jsx`,
`.mjs`, or `.cjs`. Skip nothing else: `fdroid/`, `plugins/`, `src/`, and the app root files
are all in the walk.

**Comment strip, then match.** Scan each file with a small state machine over the raw text:
double quotes, single quotes, template quotes, line comments, and block comments. Copy only the
code (strings stay, so a specifier inside a string is still visible). Do not treat `//` inside
a string as a comment.

On the stripped text:

- Split into statements on `;`.
- A statement that contains `from` followed by a quoted specifier is a static import or
  re-export. If the statement has `import type` or `export type` before that `from`, skip it.
  Otherwise `kind` is `'import'`.
- Separately, every `require('…')` or `require("…")` is `kind` `'require'`.
- Every `import('…')` or `import("…")` is `kind` `'dynamic-import'`. The pattern is `import`
  immediately followed by `(`, so a static `import {` does not match.

**Specifier classes.**

- Package `expo-iap`: the specifier is exactly `expo-iap`.
- Package Firebase: the specifier starts with `@react-native-firebase/`.
- Client module: the specifier is `playBillingClient` or `storekitBillingClient` with an
  optional leading relative prefix (`./`, `../`, or a longer path ending in `/`) and an
  optional extension `.js`, `.ts`, or `.tsx`.

**Allow.**

| File | Allowed |
| --- | --- |
| `src/push/firebaseNativeModules.ts` | `require` of `@react-native-firebase/app` and `@react-native-firebase/messaging` only |
| `src/billing/playBillingClient.ts` | static value import of `expo-iap` only |
| `src/billing/storekitBillingClient.ts` | static value import of `expo-iap` only |
| `src/billing/createBillingClient.ts` | `import()` of the two client modules only |

Everything else in those classes is a finding. A string that merely names a package, with no
`from`, `require(`, or `import(`, is not a finding.

Build the search fragments inside this file by concatenation (`'@react-native-firebase' + '/'`,
`'expo-' + 'iap'`, `'playBilling' + 'Client'`, `'storekitBilling' + 'Client'`) so a reader
grepping this file for a contiguous specifier does not mistake the checker for a violation.
The walk still reads this file; concatenation keeps it clean.

### 2. `apps/mobile/fdroid/fossSourceImports.test.ts` (new, vitest)

Node-only. Follow `apps/mobile/fossNativeModules.test.ts`: `createRequire` from `node:module`,
`node:path`, `__dirname`. Bind the export with the same style as that file (a type for the
function, and the one assertion `createRequire` needs, with the comment that `createRequire`
returns an untyped module).

`describe('free-software source import boundary', …)`:

- `it('accepts the app tree', …)`: call `findForbiddenSourceImports` with the `apps/mobile`
  directory (`path.join(__dirname, '..')`). Expect `[]`.
- `it('accepts a value import of expo-iap in the Play client file', …)`: pass the real text of
  `src/billing/playBillingClient.ts` by calling the walker (the tree test already does) and
  also call an exported `classifySource(relativePath, source)` on that same text with the real
  path. Expect no findings. Export `classifySource` from the CommonJS module for this and the
  cases below. `findForbiddenSourceImports` uses it per file.
- `it('rejects that same import from any other path', …)`: `classifySource` on the Play client
  text with path `src/screens/Bogus.tsx`. Expect one finding, specifier `expo-iap`, kind
  `'import'`.
- `it('accepts a type-only import anywhere', …)`: source built as
  `'import type { Purchase } from \'' + ('expo-' + 'iap') + '\';'`, path
  `src/billing/normalizeStorePurchase.ts`. Expect no findings.
- `it('rejects a require of Firebase outside the gate file', …)`: source
  `'require(\'' + ('@react-native-firebase' + '/app') + '\');'`, path `src/push/fcmTransport.ts`.
  Expect one finding, kind `'require'`.
- `it('rejects a static Firebase import inside the gate file', …)`: source
  `'import app from \'' + ('@react-native-firebase' + '/app') + '\';'`, path
  `src/push/firebaseNativeModules.ts`. Expect one finding, kind `'import'`.
- `it('rejects a static import of the Play client', …)`: source
  `'import { createPlayBillingClient } from \'./' + ('playBilling' + 'Client') + '\';'`, path
  `src/billing/createBillingClient.ts`. Expect one finding.
- `it('accepts a dynamic import of the Play client from createBillingClient', …)`: source
  `'await import(\'./' + ('playBilling' + 'Client') + '\');'`, path
  `src/billing/createBillingClient.ts`. Expect no findings.
- `it('rejects that dynamic import from any other file', …)`: same source, path
  `src/billing/other.ts`. Expect one finding, kind `'dynamic-import'`.
- `it('ignores a string that only names the package', …)`: source
  `'const names = [\'' + ('@react-native-firebase' + '/app') + '\'];'`, path
  `fossNativeModules.js`. Expect no findings.

Every fixture source in this test is built by concatenation, as those cases are. The test file
must not contain the contiguous text `from 'expo-iap'`, `from "expo-iap"`,
`require('@react-native-firebase`, or `from '@react-native-firebase`.

### 3. `apps/mobile/vitest.config.ts`

- In the `include` array, directly after the `'fdroid/expoNotificationsPatch.test.ts'` entry
  plan 20 adds (itself directly after `'fossNativeModules.test.ts'`), add
  `'fdroid/fossSourceImports.test.ts'`.
- In the header comment's module list, add one clause after plan 20's clause about the
  `expo-notifications` patch: the free-software source import boundary
  (`fdroid/fossSourceImports.test.ts`).

## Tests

- `apps/mobile/fdroid/fossSourceImports.test.ts` (new, vitest): the app tree has no forbidden
  value import, and fixture sources prove the gate paths, type-only imports, and dynamic
  imports.

No Maestro flow. Nothing on screen changes. The unit test is the check.

## Release scratchpad

none

## Out of scope

- The Gradle and APK scan, `DRIFT.md`, and the drift rule (plan 41).
- Unlinking `expo-iap` or Firebase. Plan 10 already does that for the free-software flavor.
- Any change to the billing or push call sites.
