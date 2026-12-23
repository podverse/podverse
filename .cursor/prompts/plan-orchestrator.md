# Plan orchestrator (trial)

The operator pastes one line:

```text
Orchestrate .llm/plans/active/<set>/ with .cursor/prompts/plan-orchestrator.md.
```

This chat runs the set's prompts as subagents, one fresh context each, and stops at the first
thing a person should look at. It does not edit code itself. Run the orchestrator on Cursor Grok 4.7,
medium, Fast off.

## Run

1. Read the set's `COPY-PASTA.md` and `00-EXECUTION-ORDER.md` only. The subagents read the
   numbered plans and the code.
2. For each unchecked prompt, in order, launch one `Task` subagent (`generalPurpose`, foreground)
   with:
   - **model** from the prompt's **Model:** (or legacy **Cursor model:**) and **Reasoning** line:
     Cursor Grok 4.7 → the `grok-4.7` slug for that reasoning without Fast, Gemini 4 Neon →
     `gemini-4-neon-high` (only when its prompt was authored with the operator's Gemini approval).
     When the prompt names another model, or that slug is not in this session's subagent model
     list, stop and ask; do not substitute a Fast or higher-reasoning slug.
   - **prompt**: the fenced block verbatim, then: "You run under an orchestrator; nobody can
     answer questions mid-turn. Return the files you changed, your self-check results, any
     blocker or open question, and anything a later prompt must know. Only the last prompt in
     the set returns operator verification commands."
   - Notes a later prompt is told to read ("Read 03's final message"): paste that subagent's
     returned notes into the later prompt.
3. Prompts the execution order lets run at the same time may launch together in one message
   only when `00-EXECUTION-ORDER.md` gives them disjoint files. Otherwise run them in sequence.
4. After each subagent, check `git status` against the prompt's stated scope, tick its
   checkbox in `COPY-PASTA.md`, and confirm its plan file moved to `completed/`.

## Stop and report

Stop the run, and do not start the next prompt, when a subagent:

- reports a blocker, an open question, or a self-check failure it could not fix
- changed files outside its prompt's scope
- is next in line and its prompt needs a person (tap, install, Metro switch) or says to stop
  the turn

## Final message

One line per prompt (done, or stopped and why). Then the cumulative verification commands from
the set's last prompt or Close, and the one diff the operator should review first.
