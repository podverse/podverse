# 06 (future): Shared React Native, `@podverse/org-react-native`

Read `00-INDEX.md` first. This is a future plan. When you are given it, write a detailed plan
(or a small set) in its place, then stop for the operator. Do not implement.

## Start when

- Plan 03 is merged, so Podverse mobile reads `@podverse/org-tokens`.
- A second mobile app is planned (MetaBoost mobile is the likely first), or the operator asks to
  prepare for one.

## Why it is worth doing

Only Podverse has a mobile app today. A second app would otherwise copy Podverse's theme
plumbing and drift the way the two web UI packages did. The theme layer is small and has no
Podverse domain logic, so it is the natural first piece to share.

The detailed plan follows **Clean branches** in `00-INDEX.md` for every repo it edits: a new
worktree from `origin/develop`, and a pull request into `develop`. It does not edit the
primary checkout.

## Pieces, in order

1. **Theme runtime** from `PV_ROOT/podverse/apps/mobile/src/theme/`: `ThemeProvider`,
   `useTheme`, `createStyles`, `useThemedStyles`, `typography`, `spacing`, and responsive
   helpers. Podverse-only layout rules (the dark screen background rule in `createStyles.ts`)
   stay in Podverse as overrides through `extendTheme`.
2. **Primitives** with no app logic: text, pressable rows, dividers, spinners, icons wrapper.
   Same promotion criteria as plan 05.
3. **App starter guide** in `org-shared/docs/`: how a new Expo app wires org tokens, the theme
   runtime, i18n layering, and the E2E setup. It links Podverse's `apps/mobile/APPS-MOBILE.md`
   for patterns rather than copying them.

## Risks the detailed plan must address

- **Peer versions:** Expo SDK, React Native, and React must match across apps. Peer ranges stay
  narrow, and each app bumps them together with its Expo SDK.
- **Free-software builds:** Podverse ships an F-Droid flavor. The package must not pull in a
  dependency that breaks that build (see Podverse's `mobile-fdroid-drift` rule).
- **Standalone install:** Podverse mobile sits outside the root npm workspaces. Consume the
  package from npm, not a workspace link.
- **Metro and package exports:** confirm Metro resolves the package's `exports` without extra
  config.
