## Alpha sim accounts follow overlapping show groups

- Surfaces: alpha sim runner
- Change: The 20 alpha sim accounts follow partial, overlapping groups from a reviewed
  pool of 108 shows (podcasting, comedy, interviews, tech, history and science, and
  music albums plus artist feeds). Ten accounts bridge two groups and three follow
  music only. The first active day follows the whole assignment. Each later ISO week
  rotates one show in and one show out per group. The recommendations scorer is
  unchanged.
- Who notices: operators of the Podverse alpha sim bot, after they replace the runner
  files. Alpha recommendations can score album pairs as well as podcast pairs.
- Operator steps: after this is on develop, replace `planner.mjs`, `run-day.mjs`, and
  `profiles.json` on the Podverse alpha sim bot and leave `state.json` in place. The
  16:00 UTC schedule stays.
