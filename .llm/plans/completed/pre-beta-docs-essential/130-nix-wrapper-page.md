**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- `docs/development/tooling/CURSOR-NIX-WITH-ENV.md`

## Tests

none

## Release scratchpad

none

## Issue

none

## Moves

none. Same path. Inbound links stay.

## Leave these owned files alone

- `docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-BUILD-ORDER.md`
- `docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-IMPORT-SPECIFIERS.md`
- `docs/development/tooling/DOCS-DEVELOPMENT-TOOLING-NEXT-BUILD-WARNINGS.md`
- `docs/development/tooling/LOCKFILE-LINUX.md`
- `docs/development/security/NPM-AUDIT-ALLOWLIST.md`
- `docs/development/OPENAPI-PR-CHECKLIST.md`
- `docs/development/API-CLIENT-BOUNDARIES.md`

Do not edit `docs/development/DEVELOPMENT.md`, `README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `.cursor/`, or `docs/proposals/`.

## What to write

Replace `docs/development/tooling/CURSOR-NIX-WITH-ENV.md` with the page below. The current page contradicts `.cursor/rules/nix-terminal-wrapper.mdc`: it tells every agent command to go through `./scripts/nix/with-env`, and it includes a tutorial for copying the wrapper into another repository. The rule is the procedure. This page is the operator explanation QUICKSTART and `apps/mobile/APPS-MOBILE.md` already link.

Remove the whole "Setting this up in another repo" section, the copied wrapper script, and the copied Cursor rule. Do not mention that those sections existed.

The wrapper script stays `scripts/nix/with-env`. It resolves the repo root and runs `nix develop "$REPO_ROOT" -c "$@"`. Do not edit the script.

Write this file:

````markdown
# Cursor + Nix: flake tools and `scripts/nix/with-env`

Node, npm, make, and kubectl come from this repo's Nix flake. There is no global Node
on the path by design.

## Contributor terminal

After `direnv allow`, a normal terminal loads the flake from `.envrc`. Run `npm`, `node`,
and `make` directly. Commands written for an operator stay in that form.

## Agent shell

Cursor's agent shell often does not load direnv or the user shell profile. Follow the
always-applied rule
[nix-terminal-wrapper](/.cursor/rules/nix-terminal-wrapper.mdc).

From the repo root, once per agent shell:

```bash
eval "$(direnv export zsh)" && node --version
```

The shell keeps that environment. Later commands in the same shell run `node` and `npm`
directly.

If `node` is still missing after a `flake.lock` change, the direnv cache is stale. Run
that one command through the wrapper. The wrapper starts `nix develop` for the command:

```bash
./scripts/nix/with-env node --version
```

[scripts/nix/with-env](/scripts/nix/with-env) resolves the repo root from its own path and
runs `nix develop` there. Nix must be able to write `~/.cache/nix`.

[AGENTS.md](/AGENTS.md) points at the same rule.

## Troubleshooting

- **`nix: command not found`.** Nix is not installed, or it is not on the `PATH` of the
  shell that ran the command.
- **`attempt to write a readonly database`.** Nix cannot write its cache (often
  `~/.cache/nix`). Run the command in a shell where that cache is writable.
- **The wrapper cannot find the repo.** Run it from this checkout. The script finds the
  root from its own path. A Cursor workspace that is not this checkout will not resolve.
````

Wrap prose at 100 characters. Keep the fenced commands as shown.
