---
name: hermes-guide-sync
description: Use when changing the Podverse triage job or the alpha listener job. Update the public job docs and the site docs in the same turn.
---

# Triage and listener guide sync

Use this when the work changes what the Podverse triage job or the alpha listener
job may do.

Job behavior is in the public repo `podverse/bots`. The Podverse repository is
the alpha site: hosts, the read-only Role example, deploy waits, and the
listener accounts. A change to what the job may do updates `podverse/bots` in
the same turn. Do not put runtime state in either place.

Hermes Agent runs the job. The room is a Matrix room in Element.
**hermes-one-job** is the rule that each job has its own profile and room.

In the same turn, update these so a person starting from nothing builds the
current job:

- [docs/operations/observability/AGENT-ALERT-TRIAGE.md](/docs/operations/observability/AGENT-ALERT-TRIAGE.md)
- [docs/operations/alpha-sim-users.md](/docs/operations/alpha-sim-users.md)
- [docs/operations/alpha-sim-bot-update.md](/docs/operations/alpha-sim-bot-update.md)

Rewrite earlier steps in place. A from-scratch reader should not see a
superseded prompt or a patch that only existed to correct the first version.
