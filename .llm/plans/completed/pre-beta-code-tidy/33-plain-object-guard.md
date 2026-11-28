**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R7, R8, R9

## Runs after

none

## Files

- packages/helpers/src/lib/accountPlaybackStream.ts
- packages/helpers/src/lib/accountEventStream.ts

## Tests

Existing unit tests cover both parsers. Do not add a test and do not change assertions.

- `packages/helpers/src/lib/guards.test.ts` expects `isPlainObject({})` true and `isPlainObject([])` false.
- `packages/helpers/src/lib/accountPlaybackStream.test.ts` parses playback events and returns null for unknown names, invalid JSON, and empty data.
- `packages/helpers/src/lib/accountEventStream.test.ts` parses notification and session events and returns null for malformed JSON and unknown names.

No API integration, Playwright, or Maestro change. Event payloads stay the same.

## Release scratchpad

none

## Issue

none

## Change

`isRecord` in these two files is the same predicate as `isPlainObject` in `packages/helpers/src/lib/guards.ts`. Call `isPlainObject` and delete the local functions.

`guards.ts`:

```typescript
export const isObjectLike = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  isObjectLike(value) && !Array.isArray(value);
```

Each local function is:

```typescript
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
```

`accountPlaybackStream.ts` defines `isRecord` just after `toAccountPlaybackStreamEvent`'s catch, near the other private guards. `accountEventStream.ts` defines it just before `isFiniteNonNegativeInteger`.

For every value, including null, arrays, dates, and functions, `isPlainObject` and `isRecord` return the same boolean and narrow to `Record<string, unknown>`. Arrays stay rejected. That is why the move cannot change which playback snapshots, playback states, notification events, or session events are accepted.

Use `isPlainObject`. Do not use `isObjectLike`. `isObjectLike` returns true for arrays, and these parsers must keep rejecting arrays.

In each file, import `isPlainObject` from `./guards.js` on a value-import line. Keep existing `import type` lines separate. Replace every `isRecord(` call with `isPlainObject(`. Delete `function isRecord`.

## Do not

- Do not change the number guards in either file. They are not `isFiniteNumber`.
  - `accountPlaybackStream.ts`: `isNonNegativeSafeInteger` (`Number.isSafeInteger` and `>= 0`) and `isNonNegativeFiniteNumber` (`Number.isFinite` and `>= 0`).
  - `accountEventStream.ts`: `isFiniteNonNegativeInteger` (`Number.isInteger` and `>= 0`) and `isPositiveInteger`.
- Do not change event names, payload fields, or the null returns for invalid JSON.
- Do not edit `guards.ts`.
