**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R10

## Runs after

10

## Files

apps/mobile/src/screens/person/personFollowAccess.ts
apps/mobile/src/screens/person/personFollowAccess.test.ts
apps/mobile/src/screens/person/PersonDetailScreen.tsx

## Tests

Add `apps/mobile/src/screens/person/personFollowAccess.test.ts` for the cases under **What a press does**. No API integration test, Playwright spec, or Maestro flow. Do not render `PersonDetailScreen`.

## Release scratchpad

## Following a person works without a membership

- Surfaces: mobile
- Change: On a person's page, follow works for a signed-in free account. Signed out still has to sign in. Unfollow stays available. Playlist follow is already specified elsewhere. A profile page on the phone has no follow control.
- Who notices: a signed-in person whose Trial or Premium has ended, when they follow someone from that person's page.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Person follow

Plan 10 adds `follow_person` at `account`. Call that exact key on follow. Do not pass it on unfollow. Unfollow stays the existing `reqAccountUnfollowPerson` call with no gate.

Add `personFollowAccess` in `apps/mobile/src/screens/person/personFollowAccess.ts`.

```ts
export function personFollowAccess(input: {
  isFollowed: boolean;
  isSignedIn: boolean;
  isTierKnown: boolean;
  followAllowed: boolean;
}): 'unfollow' | 'login' | 'wait' | 'follow' | 'membership'
```

- `isFollowed` true: `unfollow`. Ignore the tier.
- Not signed in: `login`. The screen already calls `openGate('needs_account')`. Keep that.
- Signed in, `isTierKnown` false: `wait`. Send the follow. A thrown denial goes through `handleGateError`. Do not call `openGate` before the request.
- Signed in, tier known, `followAllowed` true: `follow`.
- Signed in, tier known, `followAllowed` false: `membership`. `openGate` with `evaluateFeature('follow_person').reason`. Do not send the follow.

`followAllowed` is `evaluateFeature('follow_person').allowed`. `isSignedIn` is `status === 'authenticated'`. `isFollowed` is `person.is_followed === true`.

Wire the `follow` callback in `PersonDetailScreen` through this function before the request it makes today. `unfollow` keeps today's unfollow request. `wait` and `follow` keep today's follow request, `setAccount`, and `setPerson`. `membership` and `login` return before `setIsSavingFollow`.

The button label stays `features.subscribe` / `features.unsubscribe`. Do not add a string.

## Playlist follow is already specified

`PlaylistDetailScreen` calls `follow_playlist` from plan 43. Do not edit that file. Do not edit `playlistRepository.ts`. There is no other playlist follow call site.

## No account-follow control on the phone

`ProfileScreen` has share and the public profile. It does not call `reqAccountFollowAccount` or `reqAccountUnfollowAccount`. Web's profile header does. Do not add a follow button, a route, or a repository method on the phone in this set. A signed-in free account is allowed to follow an account on the API. The phone has nowhere to press it.

## Tests

- Followed, signed out: `unfollow`.
- Followed, signed in, tier known, `followAllowed` false: `unfollow`.
- Not followed, signed out: `login`.
- Not followed, signed in, tier unknown: `wait`.
- Not followed, signed in, tier known, `followAllowed` true, with the membership flag either way: `follow`. The function does not take a membership flag. One case with `followAllowed` true is enough.
- Not followed, signed in, tier known, `followAllowed` false: `membership`.

## Out of this plan

Do not edit `useFeatureGate.ts`, `FullPlayerScreen.tsx`, `subscribeSyncAccess.ts`, string catalogs, or `ProfileScreen.tsx`.
