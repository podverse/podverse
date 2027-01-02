import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const scriptPath = fileURLToPath(new URL('./remove-network.sh', import.meta.url));
const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const makefilePath = join(repoRoot, 'makefiles/local/Makefile.local.infra.mk');

function setupStub() {
  const root = mkdtempSync(join(tmpdir(), 'podverse-remove-network-'));
  const binDir = join(root, 'bin');
  const log = join(root, 'docker.log');
  const countFile = join(root, 'inspect-f.log');
  mkdirSync(binDir);

  const dockerStub = `#!/usr/bin/env bash
set -u
printf 'docker %s\\n' "$*" >> "\${STUB_LOG:?}"
case "\${1:-} \${2:-}" in
  "network inspect")
    if [[ "\${STUB_NETWORK_EXISTS:-1}" != "1" ]]; then
      printf 'Error response from daemon: network not found\\n' >&2
      exit 1
    fi
    if [[ "\${3:-}" == "-f" ]]; then
      count=0
      if [[ -f "\${STUB_COUNT_FILE:?}" ]]; then
        count="$(cat "\${STUB_COUNT_FILE}")"
      fi
      count=$((count + 1))
      printf '%s\\n' "$count" > "\${STUB_COUNT_FILE}"
      if [[ "$count" -eq 1 ]]; then
        printf '%s' "\${STUB_ENDPOINTS_FIRST:-}"
      else
        printf '%s' "\${STUB_ENDPOINTS_NEXT:-\${STUB_ENDPOINTS_FIRST:-}}"
      fi
      exit 0
    fi
    exit 0
    ;;
  "network rm")
    if [[ "\${STUB_RM_FAILS:-0}" == "1" ]]; then
      printf 'Error response from daemon: error while removing network: network has active endpoints\\n' >&2
      exit 1
    fi
    exit 0
    ;;
esac
printf 'unexpected docker call: %s\\n' "$*" >&2
exit 99
`;
  writeFileSync(join(binDir, 'docker'), dockerStub);
  chmodSync(join(binDir, 'docker'), 0o755);

  const run = (env = {}) =>
    spawnSync('bash', [scriptPath, 'podverse_local_network'], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${binDir}:${process.env.PATH}`,
        STUB_LOG: log,
        STUB_COUNT_FILE: countFile,
        ...env,
      },
    });
  const dockerCalls = () =>
    existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').filter(Boolean) : [];

  return {
    run,
    dockerCalls,
    log,
    countFile,
    binDir,
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  };
}

test('remove-network skips removal when endpoints remain attached', () => {
  const ctx = setupStub();
  try {
    const result = ctx.run({
      STUB_ENDPOINTS_FIRST: 'org-sandbox-podverse-s1-685471fa10 podverse_e2e_mailpit ',
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Skipping Docker network removal/);
    assert.match(result.stdout, /podverse_local_network/);
    assert.match(result.stdout, /org-sandbox-podverse-s1-685471fa10/);
    assert.match(result.stdout, /podverse_e2e_mailpit/);
    assert.deepEqual(ctx.dockerCalls(), [
      'docker network inspect podverse_local_network',
      'docker network inspect -f {{range .Containers}}{{.Name}} {{end}} podverse_local_network',
    ]);
  } finally {
    ctx.cleanup();
  }
});

test('remove-network removes the network when no endpoints are attached', () => {
  const ctx = setupStub();
  try {
    const result = ctx.run();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, '');
    assert.deepEqual(ctx.dockerCalls(), [
      'docker network inspect podverse_local_network',
      'docker network inspect -f {{range .Containers}}{{.Name}} {{end}} podverse_local_network',
      'docker network rm podverse_local_network',
    ]);
  } finally {
    ctx.cleanup();
  }
});

test('remove-network is a no-op when the network does not exist', () => {
  const ctx = setupStub();
  try {
    const result = ctx.run({ STUB_NETWORK_EXISTS: '0' });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, '');
    assert.deepEqual(ctx.dockerCalls(), ['docker network inspect podverse_local_network']);
  } finally {
    ctx.cleanup();
  }
});

test('remove-network skips when an endpoint attaches before rm completes', () => {
  const ctx = setupStub();
  try {
    const result = ctx.run({
      STUB_RM_FAILS: '1',
      STUB_ENDPOINTS_FIRST: '',
      STUB_ENDPOINTS_NEXT: 'org-sandbox-podverse-s1-685471fa10 ',
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Skipping Docker network removal/);
    assert.match(result.stdout, /org-sandbox-podverse-s1-685471fa10/);
    assert.ok(
      ctx.dockerCalls().includes('docker network rm podverse_local_network'),
      ctx.dockerCalls().join('\n')
    );
  } finally {
    ctx.cleanup();
  }
});

test('remove-network still fails when rm fails without attached endpoints', () => {
  const ctx = setupStub();
  try {
    const result = ctx.run({
      STUB_RM_FAILS: '1',
      STUB_ENDPOINTS_FIRST: '',
      STUB_ENDPOINTS_NEXT: '',
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /network has active endpoints/);
  } finally {
    ctx.cleanup();
  }
});

test('local_network_remove make target uses the active-endpoint-safe script', () => {
  const makefile = readFileSync(makefilePath, 'utf8');
  assert.match(
    makefile,
    /local_network_remove:\n\t@\.\/scripts\/local-env\/remove-network\.sh podverse_local_network/
  );

  const ctx = setupStub();
  try {
    const result = spawnSync(
      'make',
      [
        '--no-print-directory',
        '-f',
        'makefiles/local/Makefile.local.infra.mk',
        'local_network_remove',
      ],
      {
        cwd: repoRoot,
        encoding: 'utf8',
        env: {
          ...process.env,
          PATH: `${ctx.binDir}:${process.env.PATH}`,
          STUB_LOG: ctx.log,
          STUB_COUNT_FILE: ctx.countFile,
          STUB_ENDPOINTS_FIRST: 'org-sandbox-podverse-s1-685471fa10 podverse_e2e_mailpit ',
        },
      }
    );
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Skipping Docker network removal/);
    assert.ok(ctx.dockerCalls().every((call) => call.startsWith('docker network inspect ')));
  } finally {
    ctx.cleanup();
  }
});
