#!/usr/bin/env bash
# One-off Job that loads the Meilisearch indexes from the app database.
# The live worker-archive-all CronJob supplies the workers image, database env,
# directory-filter secret, and the app-migration wait. Run this after that
# CronJob has synced the release that mounts podverse-directory-filter-opaque.

set -euo pipefail

NAMESPACE="${K8S_NAMESPACE:-podverse-alpha}"
CRONJOB_NAME="worker-archive-all"
JOB_NAME="directory-filter-reconcile-manual-$(date +%s)"
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT

kubectl -n "$NAMESPACE" create job "$JOB_NAME" --from="cronjob/${CRONJOB_NAME}" --dry-run=client -o json >"$tmp"

node -e '
const fs = require("node:fs");
const path = process.argv[1];
const job = JSON.parse(fs.readFileSync(path, "utf8"));
const containers = job.spec && job.spec.template && job.spec.template.spec
  ? job.spec.template.spec.containers
  : null;
if (!Array.isArray(containers) || containers.length === 0) {
  process.stderr.write("worker-archive-all CronJob has no container\n");
  process.exit(1);
}
const command = containers[0].command;
if (!Array.isArray(command) || command.length === 0) {
  process.stderr.write("worker-archive-all container has no command\n");
  process.exit(1);
}
command[command.length - 1] = "directoryFilterReconcile";
containers[0].command = command;
fs.writeFileSync(path, JSON.stringify(job));
' "$tmp"

kubectl -n "$NAMESPACE" create -f "$tmp"

echo "Created job: ${JOB_NAME}"
echo "Next step: kubectl -n ${NAMESPACE} logs -f job/${JOB_NAME}"
