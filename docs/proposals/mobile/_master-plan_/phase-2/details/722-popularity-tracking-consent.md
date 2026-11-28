# 722-popularity-tracking-consent

**Master step:** P2.1.8 / P2.1.10
**Status:** done

## Scope

Account-level, versioned Taste Profile consent for consumer web and mobile. Logged-in users
who have never decided, or who previously accepted an older agreement version, are blocked until
they choose Yes or No. A decline is sticky across later version bumps. Tracking is allowed only
when the last decision is accept of the current server version.

Anonymous visitors are never prompted and never tracked as unique listeners.

## Surfaces

- Consumer web: `/taste-profile` gate and Account settings
- Mobile: full-screen gate after login and More → Settings → Taste Profile
- API: `GET /legal/taste-profile-agreement` and `PATCH /account-settings/listen-stats` `{ accepted }`

## Follow-up

The choice screen that shipped here labels the rest of the text "Full Agreement" and sits that
control on the bottom edge of "Yes, Track Me". The buttons are still the short height. That
framing is wrong for this feature. The served text explains how Taste Profile works. The
legal notice belongs in the terms of service. The opt-in, the sticky decline, and the version
check above stay.

## Out of scope

- Management CMS for the explanation
- Changing how aggregated stats are computed
- Prompting signed-out visitors
