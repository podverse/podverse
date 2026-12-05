# Release scratchpad

Agents append unreleased change entries to one file per branch in this directory. The file
name is the branch name with `/` replaced by `-`, plus `.md`
(`feature/play-start-spinner` → `feature-play-start-spinner.md`).

`abcreleasenotes` reads every entry file here (and a leftover `../scratchpad.md` when it still
has text), writes the version release notes, and deletes the entry files it consumed. This
README stays. Feature work does not edit it.

The staging sync and store builds refuse while any entry file remains.
