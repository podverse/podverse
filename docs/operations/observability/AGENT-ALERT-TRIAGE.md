# Alert triage

Podverse alpha uses the triage job in
[podverse/bots](https://github.com/podverse/bots/blob/main/docs/triage.md). That
repository describes the job. This file is this deployment's site. A clone of the
bots repository fills its own site file and does not use these hosts.

Hermes Agent runs the job on a computer the operator provides. The room is a
Matrix room in Element, in the Podverse bots space. The room title is Alpha -
Triage. Security notices for this app, and setup problems broader than this
job, go to the General room in that space. An error while this job is handling
an alert stays in the Alpha - Triage room. Those notices are not copied into another app's space.

The operator copies this table into the site file on the computer that runs the
bot. The alert topic URL is not in the table. It stays in that agent's environment.

| Field                 | Value                                       |
| --------------------- | ------------------------------------------- |
| product               | podverse                                    |
| env                   | alpha                                       |
| issue_repo            | podverse/podverse                           |
| namespace             | podverse-alpha                              |
| role_path             | infra/k8s/alpha/examples/alert-triage-read/ |
| web_origin            | https://alpha.podcastdj.com                 |
| api_origin            | https://api-alpha.podcastdj.com             |
| management_origin     | https://management.alpha.podcastdj.com      |
| management_api_origin | https://management-api.alpha.podcastdj.com  |

Public GitHub issues are alpha only, in `podverse/podverse`. They are opened by
the Podverse alpha triage GitHub App, with issues read and write on that
repository only. A personal GitHub account does not open them. Beta and
production never get a GitHub issue. A finding there stays in
`private-findings.md` on the operator's computer.

The read-only Role example is
`infra/k8s/alpha/examples/alert-triage-read/`. It grants get, list, and watch
in namespace `podverse-alpha` to group `podverse-alpha-triage`. It does not
grant secrets, configmaps, pod exec, or any write verb. The tailnet tag
`tag:podverse-alpha-triage-air` impersonates that group. Argo CD applies the
GitOps copy of that example. This repository's copy is not applied.

Each job has its own Hermes profile and its own Element room. This job only
triages alerts. The copied runner files on the operator's computer are the
version that runs. A schedule does not replace them from GitHub.

The Podverse rooms can read and search `podverse/podverse` from a full read-only
checkout on the operator's computer, branch `develop`, kept current by the
operator. The checkout uses a separate read-only deploy key that cannot push.
The model does not get a shell or a write path. They can also look up one public
`podverse/podverse` issue by number through a read-only lookup that keeps the
GitHub App token outside the model. Alpha - Triage can request an on-demand
cluster summary through the same Tailscale/read-only Role flow: fixed fields,
counts and reason codes only, no raw logs, event messages, node names, IPs,
hostnames, images, commands, mounts, env, or secrets. The summary fails closed
if the redaction scan matches.

## Deploy waits

For Podverse alpha, these expected deploy waits are not faults. Do not open an
issue, and do not propose automatic migrations or silencing `ArgoAppDegraded`:

- `api`, `management-api`, `web`, or `management-web` is Degraded only while new
  pods are running `wait-app-migrations`, `wait-management-migrations`,
  `wait-api-version-contract`, or `wait-management-api-version-contract`, and
  older pods for that Deployment are still Ready. The operator runs the matching
  migrate Job (`ops-db-migrate-app` or `ops-db-migrate-management`) as part of
  the deploy. The version-contract waits clear after that API is up.
- A single restart of a `web` or `management-web` container whose log shows
  `ECONNREFUSED 127.0.0.1:3001` while loading the instrumentation hook
  (runtime-config sidecar not listening yet). More than one restart is a real
  failure.

Open an issue when a migrate Job failed, or when the app is Degraded for a
reason other than those init containers.

## Related

- [Alert triage read role](/infra/k8s/alpha/examples/alert-triage-read/README.md)
- [Optional alerting (ntfy)](/infra/k8s/alpha/examples/optional-alerting/README.md)
- [Remote Kubernetes (GitOps)](/docs/development/k8s/REMOTE-K8S-GITOPS.md)
