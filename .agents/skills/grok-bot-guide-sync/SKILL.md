---
name: grok-bot-guide-sync
description: Use when changing the Podverse triage bot or the alpha walkthrough. Update the from-scratch guide in the same turn.
---

# Triage bot guide sync

Use this when the work changes the Podverse triage bot, or when the reply tells the operator
how to change that bot (routine text, `/workspace` scripts, secrets, schedule, or follow-up
behavior). The message the operator pastes back into the bot is the chat delta. This skill is
the from-scratch docs.

Call it the triage bot. Say Grok Bot only for the Cursor product: its app, secrets, routines,
allowance, and the alpha walkthrough's setup clicks. The operator may say Grok Bot for either.

The triage bot only triages alerts. Its name is `Podverse alpha triage`. Another job gets its
own bot, and the reply tells the operator that name. The alpha sim bot is `Podverse alpha sim`.
A routine does not refresh `/workspace` scripts from GitHub. **grok-bot-one-job** is that rule.

## Docs are the from-scratch setup

Job behavior for the Hermes runner is in the public repo `podverse/bots`. These two files
are the live Grok routine. A change to what the bot may do updates `podverse/bots` in the
same turn. Do not put runtime state in either place.

In the same turn, update these so a person starting from nothing builds the current Grok
routine:

- [docs/operations/observability/AGENT-ALERT-TRIAGE.md](/docs/operations/observability/AGENT-ALERT-TRIAGE.md)
- [docs/operations/observability/AGENT-ALERT-TRIAGE-ALPHA-WALKTHROUGH.md](/docs/operations/observability/AGENT-ALERT-TRIAGE-ALPHA-WALKTHROUGH.md)

Rewrite earlier steps in place. A from-scratch reader should not see a superseded prompt, a
"later we changed this" section, or a patch that only existed to correct the first version.

## Chat prompts update the live bot

Prompts in the reply are for the bot that is already running. They can say to pause, edit, or
replace. They will differ from the guide. That is expected. Do not paste those delta prompts
into the guide.
