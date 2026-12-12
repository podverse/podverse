---
name: rate-limit-message
description: Use when Podverse shows a 429. The message comes from the shared rate-limit helper.
---

# Rate Limit Message Handling

## Instructions

- When an API call can return a 429 rate-limit response, use the shared helper in `apps/web/src/utils/rateLimit/rateLimitAlert.ts`.
- Prefer rendering the returned message in the UI instead of relying on alert dialogs when a component has a dedicated error/message area.
- Keep existing call sites working by using the helper’s optional `onMessage` and `suppressAlert` options when UI rendering is needed.

## Example

```ts
const handled = await handleRateLimitAlert(error, undefined, tMisc, {
  suppressAlert: true,
  onMessage: (message) => setStatusError(message),
});
```
