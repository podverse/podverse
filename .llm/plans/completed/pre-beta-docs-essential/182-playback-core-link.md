**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Playback-core matrix link

`packages/playback-core/PACKAGES-PLAYBACK-CORE.md` is the short path for shared playback and livestream policy. Leave that prose. Fix the one cross-tree link that does not resolve from this file.

## Rows

R7, R18, R19, R20, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

170

Plan 170 keeps the matrix at `apps/web/src/components/MediaPlayer/MEDIA-PLAYER-DECISION-MATRIX.md`. Do not start until that path is confirmed.

## Files

- packages/playback-core/PACKAGES-PLAYBACK-CORE.md

## Tests

none

Documentation only. No product behavior change, so there is no unit, API, Playwright, or Maestro change.

## Release scratchpad

none

## Issue

none

This set reorganizes documentation and leaves behavior the same. Do not open an issue.

## Moves

none. This page stays at `packages/playback-core/PACKAGES-PLAYBACK-CORE.md`.

## Edit

In `## References`, replace the matrix line:

```markdown
- Web decision matrix: `apps/web/src/components/MediaPlayer/MEDIA-PLAYER-DECISION-MATRIX.md`
```

with a repo-root link:

```markdown
- Web decision matrix: [MEDIA-PLAYER-DECISION-MATRIX.md](/apps/web/src/components/MediaPlayer/MEDIA-PLAYER-DECISION-MATRIX.md)
```

The current text is a relative path. From `packages/playback-core/` it does not point at the web file.

Leave the proposal link. The file exists at `docs/proposals/mobile/app-development-process/DOCS-MOBILE-PROCESS-PLAYBACK-QUEUE-PARITY.md`. Do not edit `docs/proposals/`.

Leave the livestream sections, `## What lives here`, `## What does not live here`, `## Dependencies`, and `## Commands`. Do not shorten them.
