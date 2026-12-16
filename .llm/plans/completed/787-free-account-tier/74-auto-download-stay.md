**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R54

## Runs after

10, 70

## Files

apps/mobile/src/downloads/autoDownloadPressAccess.ts
apps/mobile/src/downloads/autoDownloadPressAccess.test.ts
apps/mobile/src/screens/podcast/PodcastSettingsScreen.tsx
apps/mobile/src/screens/more/MoreSettingsDownloadsScreen.tsx
apps/mobile/src/components/channel/ChannelSettingsPane.tsx

## Tests

Add `apps/mobile/src/downloads/autoDownloadPressAccess.test.ts` for the cases under **What a press does**. No API integration test, Playwright spec, or Maestro flow. Leave `subscriptions-anonymous.yaml`, `podcast-episode.yaml`, and `settings-downloads.yaml` as they are. Signed out still gets the login dialog on the podcast auto-download row. A member still toggles the settings rows.

## Release scratchpad

## Album and artist auto-download asks for a membership first

- Surfaces: mobile
- Change: On album and artist settings, a signed-in account with no valid membership gets the membership dialog when they tap auto-download. A Trial or Premium member still gets the not-available-yet dialog. Podcast settings and the Downloads settings toggles already ask for a membership before they write.
- Who notices: a signed-in person whose Trial or Premium has ended, on an album or artist settings screen, when they tap auto-download.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## What stays a member write

`auto_download` stays `membership` in plan 10. Call `evaluateFeature('auto_download')`. Do not add a key.

`runAutoDownloadRegistration` in `apps/mobile/src/downloads/autoDownloadRegistration.ts` and `autoDownloadBackgroundPass.ts` already skip the pass unless that key is allowed, and registration sends an empty channel list when it is not. Do not edit those files. `SyncProvider.tsx` already checks the same key before enqueueing the job. Do not edit it.

Plan 26 keeps `PUT /auto-download/channels` on membership. Do not edit the API.

Plan 70 owns the dialog text and which screen the confirm button opens. This plan only calls `openGate` with a reason, or the existing not-available-yet dialog.

The catch-up row on Downloads settings (`more-settings-downloads-catch-up-limit`) writes a device pref and is not gated today. Do not gate it. Do not edit `MoreSettingsAutoDownloadCatchUpScreen.tsx`. Manual episode download and offline playback are plan 75. Do not gate them here. Check-feed on these screens stays the signed-out `needs_account` check it already has. Do not put `auto_download` on check-feed.

## What a press does

Add `autoDownloadPressAccess` in `apps/mobile/src/downloads/autoDownloadPressAccess.ts`.

```ts
export type AutoDownloadSurface = 'podcast_toggle' | 'settings_toggle' | 'album_artist_row';

export function autoDownloadPressAccess(input: {
  surface: AutoDownloadSurface;
  isSignedIn: boolean;
  isTierKnown: boolean;
  autoDownloadAllowed: boolean;
}): 'run' | 'login' | 'wait' | 'membership' | 'placeholder'
```

- Not signed in: `login` for every surface.
- Signed in, `isTierKnown` false: `wait`.
- `album_artist_row`, signed in, tier known, `autoDownloadAllowed` true: `placeholder`.
- `podcast_toggle` or `settings_toggle`, signed in, tier known, `autoDownloadAllowed` true: `run`.
- Any surface, signed in, tier known, `autoDownloadAllowed` false: `membership`.

`autoDownloadAllowed` is `evaluateFeature('auto_download').allowed`. `isTierKnown` is `useAccessTier().isTierKnown`.

On `login`, `openGate('needs_account')` and return. On `membership`, `openGate(membership.isExpired ? 'membership_expired' : 'needs_membership')` and return. On `wait`, return without a dialog and without a write. On `run`, keep the toggle the screen already performs. On `placeholder`, open the existing not-available-yet `ConfirmDialog`. Do not start a download and do not write a channel row.

## Call sites

`PodcastSettingsScreen` `requireAutoDownloadAccess`: use the function with `'podcast_toggle'`. `run` returns true. Every other result returns false. `login` and `membership` open the gate. `wait` does not. The toggles that already call `requireAutoDownloadAccess` stay on that helper. Do not change `handleCheckFeedForUpdates`.

`MoreSettingsDownloadsScreen` `requireAutoDownloadAccess`: the same, with `'settings_toggle'`. The auto-download default toggle and the cellular default toggle already use it. Do not add it to the catch-up row.

`ChannelSettingsPane` auto-download `onPress`: use the function with `'album_artist_row'` in place of the signed-in branch that always sets `autoDownloadNoticeVisible`. `placeholder` sets that flag. `login` and `membership` open the gate and do not show the not-available-yet dialog. `wait` does neither. Keep the dialog copy `misc.not_available_yet`. Do not change the notification switches on this pane. Those are plan 73.

## Tests

- Every surface, not signed in: `login`, including when `autoDownloadAllowed` is false.
- Every surface, signed in, tier unknown: `wait`, including when `autoDownloadAllowed` is false.
- `podcast_toggle` and `settings_toggle`, signed in, tier known, allowed: `run`.
- `album_artist_row`, signed in, tier known, allowed: `placeholder`.
- Every surface, signed in, tier known, not allowed: `membership`.

## Out of this plan

Do not edit `useFeatureGate.ts`, download enqueue, playback, catch-up, registration, the background pass, or string catalogs.
