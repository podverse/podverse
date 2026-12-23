# Alert triage read role

Copy [triage-read.yaml](triage-read.yaml) into the environment's GitOps manifests. Replace
`<namespace>` and `<bot-group>`. Argo CD applies that GitOps copy. This folder is not applied
from the monorepo.

The Role grants get, list, and watch on workloads, logs, and events in one namespace. It does
not grant secrets, configmaps, pod exec, or any write verb. The triage room's on-demand cluster
summary reads pods, events, workloads, jobs, and capped log tails locally only to count reasons
and error lines; no raw log text, event message, node name, IP, or secret reaches the model.

Podverse alpha uses namespace `podverse-alpha` and group `podverse-alpha-triage`.

The Podverse alpha site is [Agent alert triage](/docs/operations/observability/AGENT-ALERT-TRIAGE.md). Job behavior is in [podverse/bots](https://github.com/podverse/bots/blob/main/docs/triage.md). The tailnet tag `tag:podverse-alpha-triage-air` impersonates group `podverse-alpha-triage`.
