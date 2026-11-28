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
