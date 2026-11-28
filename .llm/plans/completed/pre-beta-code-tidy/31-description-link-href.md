**Cursor model:** Cursor Grok 4.7 · **Reasoning:** extra high

## Rows

R7, R8, R9

## Runs after

none

## Files

- packages/helpers/src/lib/descriptionMarkdown.ts
- packages/helpers/src/lib/descriptionDocument.ts

## Tests

Existing unit tests cover both call paths. Do not add a test, do not edit `descriptionIngest.test.ts`, and do not change assertions.

- `packages/helpers/src/lib/descriptionDocument.test.ts` — `drops a javascript href but keeps the rest of the tree` goes through `readDescriptionDocument` and the HTML tree in `descriptionDocument.ts`.
- `packages/helpers/src/lib/descriptionIngest.test.ts` — `unwraps unsafe href protocols and keeps allowed links` stores `mailto:test@example.com` and `https://example.com`, and drops `javascript:` and `data:`. That path serializes markdown in `descriptionMarkdown.ts`.

The test helper `isAllowedStoredHref` in `descriptionIngest.test.ts` stays. It checks stored output from outside the production function.

No API integration, Playwright, or Maestro change. Stored description text must stay the same.

## Release scratchpad

none

## Issue

none

## Change

`isAllowedLinkHref` is the same function in two files. Keep one copy, in `descriptionMarkdown.ts`, and call it from `descriptionDocument.ts`.

Both bodies are:

```typescript
const isAllowedLinkHref = (href: string): boolean => {
  const trimmed = href.trim();
  if (trimmed.length === 0) {
    return false;
  }
  const lower = trimmed.toLowerCase();
  return lower.startsWith('http://') || lower.startsWith('https://') || lower.startsWith('mailto:');
};
```

`descriptionMarkdown.ts` uses it when parsing a markdown link (around the `[label](href)` branch) and when serializing an `a` node (`if (!isAllowedLinkHref(node.href))`). `descriptionDocument.ts` uses it in `finishFrame` when `frame.kind === 'a'`.

`descriptionDocument.ts` already value-imports `parseDescriptionMarkdown` from `./descriptionMarkdown.js`. `descriptionMarkdown.ts` only type-imports `DescriptionNode` from `./descriptionDocument.js`. Exporting the helper from `descriptionMarkdown.ts` does not add a runtime import back into `descriptionDocument.ts`.

In `descriptionMarkdown.ts`, replace the private const with this export. Keep the body exactly, including trim, the empty check, and the three prefixes:

```typescript
/** http(s) and mailto links in stored descriptions, matched by prefix after trim. */
export const isAllowedDescriptionLinkHref = (href: string): boolean => {
  const trimmed = href.trim();
  if (trimmed.length === 0) {
    return false;
  }
  const lower = trimmed.toLowerCase();
  return lower.startsWith('http://') || lower.startsWith('https://') || lower.startsWith('mailto:');
};
```

Update the two call sites in `descriptionMarkdown.ts` to `isAllowedDescriptionLinkHref`.

In `descriptionDocument.ts`, add `isAllowedDescriptionLinkHref` to the existing value import from `./descriptionMarkdown.js`. Delete the local `isAllowedLinkHref`. Call `isAllowedDescriptionLinkHref` from `finishFrame`.

Do not re-export `isAllowedDescriptionLinkHref` from `descriptionDocument.ts` or from `packages/helpers/src/index.ts`. `descriptionMarkdown.ts` is not on the package barrel. The helper stays internal.

## Do not call getSafeLinkHref

`getSafeLinkHref` in `packages/helpers/src/lib/safeLinkHref.ts` is a different contract. It allows `tel`, same-site paths, `?` query, `#` hash, and scheme-less relative paths. It rejects a malformed `https://` URL. The description check allows `https://` by prefix and rejects `tel` and relative paths. Switching descriptions to `getSafeLinkHref` would change what is stored and what the rich tree keeps. Leave `safeLinkHref.ts` and `packages/helpers/src/lib/person/creditUrl.ts` alone. `personCreditHttpUrl` allows only http(s) and returns a parsed `href`.

## Do not

- Do not change markdown syntax, HTML tag allowlists, preview length, or truncation.
- Do not edit `descriptionIngest.ts` or `descriptionIngest.test.ts`.
- Do not add `tel` or relative URLs to the description check.
