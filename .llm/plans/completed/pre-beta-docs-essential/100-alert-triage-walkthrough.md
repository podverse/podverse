**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# Keep the platform task pages and trim the alpha triage walkthrough

## Rows

R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36

## Runs after

none

## Files

- docs/operations/observability/AGENT-ALERT-TRIAGE-ALPHA-WALKTHROUGH.md

## Tests

none

## Release scratchpad

none

## Issue

none

Do not open a GitHub issue. This set does not get an issue, and nothing in these pages is a product defect to file.

## What this change is

One file. Drop the first-run log at the end of the alpha walkthrough, and split three places where the next step number is glued to the previous sentence. Do not reword any prompt, secret name, id, or step. Do not edit any other file.

`.cursor/skills/grok-bot-guide-sync/SKILL.md` requires both `AGENT-ALERT-TRIAGE.md` and `AGENT-ALERT-TRIAGE-ALPHA-WALKTHROUGH.md` to stay the from-scratch setup. This plan does not edit that skill. The walkthrough path does not change.

## Delete the trial log

In `docs/operations/observability/AGENT-ALERT-TRIAGE-ALPHA-WALKTHROUGH.md`, delete the heading `## Alpha trial results` and every line after it.

The section starts with "These are results from the first alpha runs, not extra setup steps." It lists GitHub issue numbers, a kubeconfig left under root on one run, and two `portainer` handoff counts. Those facts live on GitHub and in the bot's `handoffs.md`. They are not a step a later setup repeats, and the counts go out of date.

After the delete, the file ends with the last paragraph of `## Routine created`:

```markdown
Routine `podverse-alpha-triage` is on the Bot's Details tab. When to run is **Every hour**.
It has no webhook. Clicking the routine row does not open it.
```

Leave one trailing newline. Do not add a replacement section. Do not copy the kubeconfig sentence into `AGENT-ALERT-TRIAGE.md` or into an earlier walkthrough step. That sentence describes one run, not the procedure.

## Split glued step numbers

Three list items were joined onto the previous sentence. Break them back into list items. Keep every word. Do not rewrap any other paragraph.

1. Under `## Gate test: Tailscale userspace`, the sentence that ends `on the cloud computer.` is followed on the same line by `4. In the Tailscale admin console`. Put a blank line before `4.` so item 4 is its own list item. The sentence about removing `podverse-alpha-gate` stays item 4.

2. Under `## Gate test: workspace routine created`, this line starts the collapse:

`The unscheduled routine `gate-workspace-read` exists. 2. On the Bot's **Details** tab`

Split so the "exists" sentence stays under item 1, then items 2, 3, 4, and 5 are each their own list item:

- 2 starts at `On the Bot's **Details** tab`
- 3 starts at `Opening the routine shows`
- 4 starts at `Copy the routine's **header** field`
- 5 starts at `Delete the routine `gate-workspace-read``

Item 3 keeps both sentences (`There is no **Test** button.` and `**When to run** says it runs when a webhook fires.`). Item 4 keeps the POST, the `200`, and `gate-workspace-ok` in that same item.

3. Under `## GitHub App created`, the sentence that ends `the token was discarded.` is followed on the same line by `3. `podverse/podverse` has labels`. Put a blank line before `3.` so the labels sentence is item 3. Item 2 still ends at `the token was discarded.`

Indent continuation lines of those items with three spaces, matching the other numbered items in the file.

## Pages that stay

These are already the short page for a real task. Do not shorten, merge, or move them. Overlap between the index and a detail page is the one-paragraph orientation a reader needs when they land on the detail page. Do not delete those paragraphs.

- `docs/operations/platform/DOCS-OPERATIONS-PLATFORM.md` — map of Observability, Integrations, and Extensions (package, config path, env order, local commands).
- `docs/operations/observability/TRACING.md` — tracing env, in-process behavior, and optional OTLP export. The observability skill points here as the operator page.
- `docs/operations/observability/AGENT-ALERT-TRIAGE.md` — triage runbook, including the publish and comment scripts the bot copies. Already the short path for a new environment.
- `docs/operations/integrations/INTEGRATIONS-WEB.md` — Cloudflare Web Analytics env, runtime-config JSON, and the E2E commands.
- `docs/operations/extensions/EXTENSIONS-SIDECAR.md` — turn on the Prometheus sidecar (env files, ports, local Compose, SDK).
- `docs/operations/extensions/PROMETHEUS-METRICS-ENDPOINTS.md` — scrape jobs, label limits, and PromQL. A different task from enabling the sidecar. Keep both pages.

Checked markdown links in all seven owned files. Each repo path exists (`apps/web/sidecar/.env.example`, the env templates, the triage-read example, optional alerting, optional extension metrics, `REMOTE-K8S-GITOPS.md`, the extension Compose file, the Cloudflare E2E specs, and the two verify scripts). Anchors in the triage runbook match its headings. Do not rewrite links.

## Moves

No file move, merge, or deletion.

- Section only: `## Alpha trial results` is removed from `docs/operations/observability/AGENT-ALERT-TRIAGE-ALPHA-WALKTHROUGH.md`. The path stays `docs/operations/observability/AGENT-ALERT-TRIAGE-ALPHA-WALKTHROUGH.md`.

## Do not

- Do not edit `docs/operations/DOCS-OPERATIONS.md`, `README.md`, `AGENTS.md`, `docs/QUICKSTART.md`, `.cursor/`, or `docs/proposals/`.
- Do not edit `AGENT-ALERT-TRIAGE.md`. Its Related link to the walkthrough stays valid.
- Do not add the walkthrough to the platform index. Triage is not a fourth pillar. The operations index already links the runbook; the walkthrough stays linked from that runbook's Related section.
- Do not merge the sidecar page and the scrape page.
- Do not change code, env examples, or scripts.
