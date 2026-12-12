---
name: plan-github-issue
description: Read when a Podverse behavior change needs a GitHub issue, including search, create, and the comment after develop.
---

# GitHub issue for a behavior change

A bug fix, a feature, or any other functionality change has an issue before the first
product edit. The commit subject includes the number. Skip agent guidance, dependency
bumps, and refactors that leave behavior the same. A pasted issue (**abcissue**) is the
issue. Do not open a second one.

One behavior change uses one issue, including several plans for that change. Changes that
could ship separately each get their own issue. Record the issue under `## Issue` on the
plan. When the set has `00-REQUEST.md`, record it there too.

## Search

Before writing a plan, and again before the first product edit, search open issues
(`gh issue list`, then `gh issue view` on each match). Read the matches.

## Create

When no open issue covers the work, create one with `gh issue create`. Follow **github**
for the title and body. Read enough of the code that those claims are true.

File it before the first product edit. In the turn that writes a plan, file it once the
behavior to name is clear. When a saved plan has no issue, file it before product edits.
Operator approval of the plan is not a gate.

Open product questions stay questions. File once the behavior the issue should name is clear.

`gh issue create` is the only GitHub write this skill allows. Comment, close, and edit stay
with the operator.

## Commit subject

Every commit of this work includes `#<number>`. Prefer the end of the subject when it still
reads cleanly. Do not invent a number.

## After develop

Name the issue in the implementation summary, with the comment text. Saving that text does
not post it.

After the change is merged into `develop`, recommend that the operator post a short comment
and close the issue. A few sentences on what the reporter can do now. No file lists or plan
names. Do not run `gh issue comment` or `gh issue close`. The issue stays open until the
change is on `develop`.
