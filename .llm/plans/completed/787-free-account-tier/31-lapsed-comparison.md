**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R86

## Runs after

30, 100

Assemble also runs this plan after plan 100, which writes the catalog keys below. Do not run this plan in the same phase as plan 30 or as plan 100.

## Files

packages/helpers/src/lib/lapsedMembershipComparison.ts
packages/helpers/src/lib/lapsedMembershipComparison.test.ts
packages/helpers/src/index.ts
packages/helpers/src/lib/appRoutes.ts
apps/web/src/app/membership/lapsed/page.tsx
apps/web/src/lib/seo/routeSeoPolicy.ts
apps/web/src/lib/seo/routeSeoPolicy.test.ts
apps/web/src/app/robots.ts
apps/web/src/components/Banner/MembershipExpiredBanner.tsx
apps/mobile/src/components/feedback/MembershipExpiredBanner.tsx
apps/mobile/src/components/membership/LapsedComparisonTable.tsx
apps/mobile/src/screens/more/LapsedComparisonScreen.tsx
apps/mobile/src/navigation/index.tsx
apps/web/e2e/membership-lapsed-comparison.spec.ts
apps/web/e2e/membership-expiry-dismissal.spec.ts
apps/mobile/e2e/membership-lapsed-comparison.yaml

## Tests

Add `packages/helpers/src/lib/lapsedMembershipComparison.test.ts` as under **Row table**.

Add `apps/web/e2e/membership-lapsed-comparison.spec.ts` as under **Web Playwright**. Update the expiring-soon test in `apps/web/e2e/membership-expiry-dismissal.spec.ts` with the one assertion under that heading. No API integration test.

Add `apps/mobile/e2e/membership-lapsed-comparison.yaml` as under **Mobile flow**. One flow. The row booleans stay in the helper test. The flow proves More info opens the screen.

In `routeSeoPolicy.test.ts`, add `expect(classFor('/membership/lapsed')).toBe('noindex')` inside the existing noindex test.

## Release scratchpad

## Lapsed membership comparison

- Surfaces: web, mobile
- Change: After a membership expires, More info on the in-app renew banner opens a table with columns Expired membership and Active membership. The website page is /membership/lapsed. Only an expired account sees the table. Anyone else is sent to /membership. The public free-versus-premium table is unchanged. The expiring-soon notice does not link here.
- Who notices: a signed-in person whose Trial or Premium has expired.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Do not change the public table

Read `packages/helpers/src/lib/membershipFeatureComparison.ts` and leave it, its test, `apps/web/src/app/membership/MembershipComparison.tsx`, `useMembershipComparison.ts`, `apps/mobile/src/components/membership/MembershipFeatureTable.tsx`, `useMembershipComparisonDocument.ts`, and `apps/api/src/lib/membership/membershipComparisonCatalog.ts`. That table stays Free versus Premium. Do not add columns to it, do not change its booleans, and do not send this screen's rows through `buildMembershipComparisonDocument` or `reqMembershipComparisonGet`.

Do not edit the website toast. Its link stays `ROUTES.MEMBERSHIP`. Do not edit the queue or history banner, the rules, the skills, or any string catalog. Area J writes the sentences. Call the keys below. Until those keys exist, do not invent fallback English in the components.

Do not add `/membership/lapsed` to `moreTabLinkScreens`, `UNIVERSAL_LINK_PATH_PREFIXES`, or `mapIncomingPathToScopedPath`. A phone that opens that URL keeps today's fallthrough to Home, the same as `/membership`. The only phone entry is More info.

## Catalog keys

Area J writes these in the consumer originals (`en-US`, `es`, `fr`, `el-GR`). Do not edit the catalogs in this plan. Do not title-case the three chosen strings.

Chosen, exact:

| Key | English |
| --- | --- |
| `membership.lapsed_comparison.column_expired` | Expired membership |
| `membership.lapsed_comparison.column_active` | Active membership |
| `membership.lapsed_comparison.more_info` | More info |

Reuse, do not add:

| Key | Already |
| --- | --- |
| `membership.feature` | Feature |
| `misc.available` | Available |
| `membership.coming_soon` | passed through and unused, because the shared table requires the label |

Row labels. Title case. Web calls them on the `membership` namespace (`lapsed_comparison.rows.<id>`). Mobile calls the full key.

| id | expired | active | English |
| --- | --- | --- | --- |
| subscribe | true | true | Subscribe to Podcasts |
| follows | true | true | Follow People, Playlists, and Profiles |
| downloads | true | true | Download Episodes |
| queue_keep | true | true | See, Play, and Remove Queue and History |
| add_by_rss_phone | true | true | Add by RSS on the Phone |
| queue_add | false | true | Add to Queue and History |
| mark_played | false | true | Mark Episodes as Played |
| listening_sync | false | true | Listening Across Devices |
| add_by_rss_web | false | true | Add and Refresh Feeds on the Website |
| playlists | false | true | Create and Edit Playlists |
| clips | false | true | Create and Edit Clips |
| notifications | false | true | Notifications |
| auto_download | false | true | Auto-Download |
| api_keys | false | true | Developer API Keys |

The first five still work after expiry. The rest return with an active Trial or Premium. Active membership is Trial or Premium, so this table has no Directory Add by RSS row, no Premium-only mark, and no third cell. Checks or empty, the same as the public table. No legend and no asterisk. No cap numbers.

`queue_keep` is see, play, and remove of rows already saved. `queue_add` is adding. `listening_sync` is handoff, remote control, and playback-position sync. The on-device position is not a row. `add_by_rss_phone` is still allowed (the phone parses). `add_by_rss_web` is add and refresh on the website; existing feeds stay on the website without a row that would say they vanished. `playlists` is create, edit, and add. `clips` is create and edit. View, delete, and like for playlists, and delete for clips, are not separate rows.

The page title and the phone stack title are `membership.lapsed_comparison.column_expired`. Do not add a title key.

## Row table

New file `packages/helpers/src/lib/lapsedMembershipComparison.ts`. Relative imports use `.js`.

```ts
export type LapsedComparisonRowId =
  | 'subscribe'
  | 'follows'
  | 'downloads'
  | 'queue_keep'
  | 'add_by_rss_phone'
  | 'queue_add'
  | 'mark_played'
  | 'listening_sync'
  | 'add_by_rss_web'
  | 'playlists'
  | 'clips'
  | 'notifications'
  | 'auto_download'
  | 'api_keys';

export type LapsedComparisonRow = {
  id: LapsedComparisonRowId;
  expired: boolean;
  active: boolean;
};

export const LAPSED_MEMBERSHIP_COMPARISON_ROWS: readonly LapsedComparisonRow[]
```

The array is the table above, in that order. Export the constant and the types from `packages/helpers/src/index.ts`. Plan 30 already edits that file; add these exports beside those, do not drop them.

The test asserts length 14, unique ids, that order, `subscribe` true/true, `queue_add` false/true, `add_by_rss_web` false/true, `api_keys` false/true, and that every other row matches the table. Do not import `MEMBERSHIP_COMPARISON_FEATURES`.

## Route

In `packages/helpers/src/lib/appRoutes.ts`, add `MEMBERSHIP_LAPSED: '/membership/lapsed'` immediately after `MEMBERSHIP_RENEW`. `apps/web/src/constants/routes.ts` spreads `APP_ROUTES`, so `ROUTES.MEMBERSHIP_LAPSED` appears without an edit there.

In `apps/web/src/lib/seo/routeSeoPolicy.ts`, add `{ class: 'noindex', pathPattern: '/membership/lapsed' }` immediately after the `/membership/renew` entry. In `apps/web/src/app/robots.ts`, add `'/membership/lapsed'` immediately after `'/membership/renew'`. The page also calls `buildNoindexMetadata()`, the same as `apps/web/src/app/membership/renew/page.tsx`. Do not add the path to `apps/web/src/app/sitemap.ts`.

## Website page

`apps/web/src/app/membership/lapsed/page.tsx` is a server page. `export const dynamic = 'force-dynamic'`. `generateMetadata` returns `buildNoindexMetadata()`.

Load the account with `getSSRLoggedInAccount`, the same call `apps/web/src/app/membership/page.tsx` uses. `deriveMembershipState` and `getMembershipExpiryNotice`. If `status` is not `expired`, `redirect(APP_ROUTES.MEMBERSHIP)` from `next/navigation`. That covers signed out, a valid Trial, Premium, and expiring soon. Do not render the table on the way there. Do not send them to login. There is no loading branch: the server account is the account or null, and null is not expired.

When it is expired, copy the chrome from `apps/web/src/app/membership/renew/page.tsx`: `MainHeader`, `MainWrapper`, `MainSidebarLayout`, `MainColumnStack`. The header title is `column_expired`. The body is `FeatureComparison` from `@podverse/ui` (the shared component, not `apps/web/src/components/FeatureComparison/FeatureComparison.tsx`, which only accepts the Free versus Premium document). Pass:

- `className` from `comparisonTable` in `apps/web/src/styles/app/membership/Membership.module.scss`. Do not edit that file.
- `tiers`: `{ id: 'expired', name }` and `{ id: 'active', name }` using the two column keys, expired first.
- `features`: one row per `LAPSED_MEMBERSHIP_COMPARISON_ROWS`, `name` from `lapsed_comparison.rows.<id>`, `available: { expired: row.expired, active: row.active }`, no `comingSoon`.
- `labels.feature` from `membership.feature`, `labels.available` from `misc.available`, `labels.comingSoon` from `membership.coming_soon`, `labels.legends` an empty array.

`data-testid="lapsed-comparison-table"` on the wrapper around the table. Do not render `TrialLimitationsCollapsible`, a purchase button, or a link back that would be a second entry from another page. This page does not link to itself from `page.tsx` or `renew/page.tsx`.

The shared table's tier header has no `white-space: nowrap` and a fixed width, so "Expired membership" and "Active membership" wrap. Do not edit `packages/ui/src/components/layout/FeatureComparison/`.

## Website banner

`apps/web/src/components/Banner/MembershipExpiredBanner.tsx`, after plan 30's weekly dismissal. This banner already renders only for `expired`. In `.actions`, before the renew link, add a `Link` to `ROUTES.MEMBERSHIP_LAPSED` with `t('lapsed_comparison.more_info')` and `data-testid="membership-expired-banner-more-info"`. It does not dismiss and it does not go to renew. Leave the renew link and the dismiss button. Do not show More info anywhere else on the website.

## Phone strip

`apps/mobile/src/components/feedback/MembershipExpiredBanner.tsx`, after plan 30. Add a required `onMoreInfo: () => void` beside `onRenew`. When `notice.status === 'expired'`, render a `Pressable` between the message and the dismiss control:

- `accessibilityRole="button"`
- `accessibilityLabel` is `t('membership.lapsed_comparison.more_info')`
- `testID="membership-expired-banner-more-info"`
- `onPress` calls `onMoreInfo` only. It does not dismiss and it does not call `onRenew`.

The label is one line. `flexShrink: 0` on that control and on dismiss. The message stays `flex: 1` and `numberOfLines={1}`. Do not render More info when the notice is `expiring_soon`.

## Phone screen

`apps/mobile/src/components/membership/LapsedComparisonTable.tsx` follows `MembershipFeatureTable.tsx` for the row chrome (border, checkmark, `typography`) and does not call `useMembershipComparisonDocument`. Props are the translated feature label, the two column labels, the available label, and the rows with translated names and the two booleans. `testID="lapsed-comparison-table"`.

Tier column width is 128, not 92, so each header wraps to two lines on a phone rather than three. Header text is center aligned and has no `numberOfLines`. A checked cell uses `accessibilityLabel` of the available string, matching `TierMark`. An empty cell has no check.

`apps/mobile/src/screens/more/LapsedComparisonScreen.tsx`:

- `MobileScreenContainer` `testID="lapsed-comparison-screen"`.
- `useAuth()` for `status` and `account`. `useMembership()` for the notice.
- While `status === 'unknown'`, or `status === 'authenticated'` and `account === null`, render `LoadingSection` with `testID="lapsed-comparison-loading"`. Do not navigate. A null account is not a decision.
- When `status === 'anonymous'`, or the notice is not `expired`, `navigation.replace` to `MORE_STACK_ROUTES.MoreMembership` from an effect. Do not render the table.
- When the notice is `expired`, render `LapsedComparisonTable` only. No purchase button and no trial sheet.

## Navigator

`apps/mobile/src/navigation/index.tsx` is large. Edit these anchors only. Search for them; do not read the file through.

- `MORE_STACK_ROUTES`: add `MoreLapsedComparison: 'MoreLapsedComparison'` beside `MoreMembership`.
- `MoreStackParamList`: `MoreLapsedComparison: undefined` beside `MoreMembership`.
- Do not add it to `moreTabLinkScreens`.
- After `navigateToMembershipScreen`, add `navigateToLapsedComparisonScreen` with the same `rootNavigationRef.navigate` shape, `screen: MORE_STACK_ROUTES.MoreLapsedComparison`, and `initial: false`.
- The `MoreStack.Screen` for `MoreMembershipScreen`: add the next screen, component `LapsedComparisonScreen`, name `MoreLapsedComparison`, title `t('membership.lapsed_comparison.column_expired')`.
- Both `<MembershipExpiredBanner onRenew={navigateToMembershipScreen} />` sites (the phone scaffold near `GlobalActivityBar` and the tablet scaffold) gain `onMoreInfo={navigateToLapsedComparisonScreen}`.

Do not add a More menu row.

## Web Playwright

New `apps/web/e2e/membership-lapsed-comparison.spec.ts`. Copy the login helper from `membership-expiry-dismissal.spec.ts`. Do not change `e2e-user@example.com` (the dismissal spec mutates that account). Password is the one already in that helper.

- Signed out: `page.goto('/membership/lapsed')` ends on `/membership`. `lapsed-comparison-table` is absent. `capturePageLoad` the membership page.
- Active Trial: log in as `e2e-api-keys@example.com` (seeded about 30 days out; do not change the expiry). `goto('/membership/lapsed')` ends on `/membership`. The lapsed table is absent.
- Expired: log in as `e2e-api-keys-expired@example.com` (seeded expired yesterday; do not change the expiry). `goto('/')`. The banner `membership-expired-banner-more-info` is visible and its href is `/membership/lapsed`. The toaster has no link named More info, and its membership link is still `/membership`. Click More info. The URL is `/membership/lapsed`. The table shows Expired membership, Active membership, Subscribe to Podcasts, and Add to Queue and History. `capturePageLoad` with `scrollToElement` the table. Then `goto('/membership')` and assert the page has no `a[href="/membership/lapsed"]`.

Expiring soon uses the same redirect as any non-expired notice. Do not add a fourth test that rewrites an account into the warning window. In the existing expiring-soon test, assert the warning toast has no More info link.

## Mobile flow

`apps/mobile/e2e/membership-lapsed-comparison.yaml`. Same login as `membership-expiry-dismissal.yaml` (`e2e-api-keys-expired@example.com`, the password in `shared/login-seeded-user-ui.yaml`). `launch-and-connect` uses `clearState: true`, so a dismissal left by the other flow is gone.

- Wait for `membership-expired-banner`.
- Assert `membership-expired-banner-more-info`.
- `takeScreenshot`.
- Tap that id.
- Wait for `lapsed-comparison-screen` at `TIMEOUT_SLOW`.
- Assert `lapsed-comparison-table`, text `Expired membership`, text `Active membership`, text `Subscribe to Podcasts`.
- `takeScreenshot` of the table.
- Do not open this screen from More's membership row. That row stays the public table (`more-membership-feature-table`).
