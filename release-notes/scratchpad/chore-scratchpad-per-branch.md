## Release scratchpad is one file per branch

- Surfaces: ops
- Change: Unreleased change notes go in `release-notes/scratchpad/<type>-<slug>.md` from the
  branch name. Parallel feature branches no longer append to a shared `scratchpad.md`, so
  merging `develop` into a second worktree does not conflict on that file.
  `abcreleasenotes` reads every entry file (and a leftover `scratchpad.md`), writes the version
  notes, and deletes the files it consumed. `release-notes/scratchpad/README.md` stays. The
  staging sync and store builds refuse while any entry file remains.
- Who notices: operators cutting a staging sync or store build; agents writing release notes
- Operator steps: after this lands, new branches write only their own scratchpad file. Run
  `abcreleasenotes` once to clear any leftover `release-notes/scratchpad.md` entries, then ship.
