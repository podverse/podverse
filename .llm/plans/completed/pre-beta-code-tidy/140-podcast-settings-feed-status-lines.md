**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

# Podcast settings feed status lines

`PodcastSettingsScreen` builds its RSS parse-status lines with the same inputs, locale, and catalog keys as `useFeedParseStatusLines`. Call that hook. Leave the feed card, the button, and the notice text as they are.

## Rows

R40, R41, R42

## Runs after

none

## Files

- apps/mobile/src/screens/podcast/PodcastSettingsScreen.tsx

## Tests

No new test. No Maestro flow. The line text is already covered by `packages/helpers/src/lib/feed/buildFeedParseStatusLines.test.ts`. Do not change those assertions. The screen still renders the same strings in the same `Text` nodes.

## Release scratchpad

none

## Issue

none

## What stays on the screen

Do not replace the feed card with `ChannelFeedSettingsGroup`. That group puts an accent `SectionHeading` above a `SettingsGroup` and paints each line with `SettingsRowDescription`. This screen keeps a `Card` (`testID` `podcast-settings-feed-card`), an in-card heading, `Text` lines (`styles.feedStatusLine`), the secondary `Button` (`testID` `podcast-settings-check-feed`, `size="form"`), and the notice `Text` (`testID` `podcast-settings-feed-notice`).

Do not edit `useFeedParseStatusLines`, `ChannelSettingsPane`, or `ChannelFeedSettingsGroup`.

## Change

In `PodcastSettingsScreen`, `feedStatusLines` is the `useMemo` that calls `buildFeedParseStatusLines`. Replace that memo with `useFeedParseStatusLines`. Keep the call where the memo is, after the auto-download `useEffect` and before `handleCheckFeedForUpdates`, so it stays unconditional.

`const feed = channel?.feed ?? null` stays. Read the log beside it:

```ts
const feedLog = feed?.feed_log;
const feedStatusLines = useFeedParseStatusLines(
  feedLog === undefined
    ? null
    : {
        lastFailedParseTime: feedLog.last_failed_parse_time,
        lastFinishedParseTime: feedLog.last_finished_parse_time,
      }
);
```

That is the same mapping `ChannelSettingsPane` already passes. `DTOFeedLog` (`packages/helpers/src/dtos/feed/feedLog.ts`) types both timestamps as `string | null`, which is `FeedParseStatusInput`. A missing `feed_log` (`undefined`) still becomes `null`, and the hook returns `[]`.

Import `useFeedParseStatusLines` from `../../components/channel`.

Remove the now-unused pieces:

- `buildFeedParseStatusLines` and `formatDateTimeAbbrev` from the `@podverse/helpers` import. Drop that import if nothing else from it remains. `DTOChannel` stays on its `import type` line.
- `resolveSupportedLocale` and `../../i18n/locale`.
- `locale`. Change `const { i18n, t } = useTranslation()` to `const { t } = useTranslation()`. `i18n` is only used to build `locale`.

Keep the `useMemo` import. `authContext` and `styles` still use it.

Do not change `handleCheckFeedForUpdates`, the notification switches, or auto-download.
