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

const helper = fileURLToPath(new URL('./test-service.sh', import.meta.url));
const resolveSlotEnv = fileURLToPath(new URL('../local-env/resolve-slot-env.sh', import.meta.url));

const DB_ENV_FIXTURE = `DB_APP_NAME="podverse_app"
DB_APP_OWNER_USER="podverse_app_owner"
DB_APP_OWNER_PASSWORD="owner-secret"
DB_APP_MIGRATOR_USER="podverse_app_migrator"
DB_APP_MIGRATOR_PASSWORD="migrator-secret"
DB_APP_READ_WRITE_USER="podverse_app_read_write"
DB_APP_READ_WRITE_PASSWORD="read-write-secret"
DB_APP_READ_USER="podverse_app_read"
DB_APP_READ_PASSWORD="read-secret"
DB_MANAGEMENT_NAME="podverse_management"
DB_MANAGEMENT_OWNER_USER="podverse_management_owner"
DB_MANAGEMENT_OWNER_PASSWORD="mgmt-owner-secret"
DB_MANAGEMENT_MIGRATOR_USER="podverse_management_migrator"
DB_MANAGEMENT_MIGRATOR_PASSWORD="mgmt-migrator-secret"
DB_MANAGEMENT_READ_WRITE_USER="podverse_management_read_write"
DB_MANAGEMENT_READ_WRITE_PASSWORD="mgmt-read-write-secret"
DB_MANAGEMENT_READ_USER="podverse_management_read"
DB_MANAGEMENT_READ_PASSWORD="mgmt-read-secret"
KEYVALDB_PASSWORD="valkey-secret"
ARTEMIS_USER="user"
ARTEMIS_PASSWORD="mq-secret"
`;

function setupRepoFixture() {
  const root = mkdtempSync(join(tmpdir(), 'podverse-test-service-repo-'));
  const binDir = join(root, 'bin');
  const log = join(root, 'stub.log');
  mkdirSync(binDir);
  mkdirSync(join(root, 'scripts', 'testing'), { recursive: true });
  mkdirSync(join(root, 'scripts', 'local-env'), { recursive: true });
  mkdirSync(join(root, 'scripts', 'database'), { recursive: true });
  mkdirSync(join(root, 'infra', 'config', 'local'), { recursive: true });

  const copiedHelper = join(root, 'scripts', 'testing', 'test-service.sh');
  const copiedResolve = join(root, 'scripts', 'local-env', 'resolve-slot-env.sh');
  writeFileSync(copiedHelper, readFileSync(helper, 'utf8'));
  writeFileSync(copiedResolve, readFileSync(resolveSlotEnv, 'utf8'));
  writeFileSync(join(root, 'infra', 'config', 'local', 'db.env'), DB_ENV_FIXTURE);
  writeFileSync(
    join(root, 'scripts', 'database', 'run-linear-migrations.sh'),
    `#!/usr/bin/env bash
{
  printf 'MIGRATION_USER=%s\\n' "\${DB_APP_MIGRATOR_USER:-}"
  printf 'MIGRATION_PASSWORD=%s\\n' "\${DB_APP_MIGRATOR_PASSWORD:-}"
  printf 'MIGRATION_MANAGEMENT_USER=%s\\n' "\${DB_MANAGEMENT_MIGRATOR_USER:-}"
  printf 'MIGRATION_MANAGEMENT_PASSWORD=%s\\n' "\${DB_MANAGEMENT_MIGRATOR_PASSWORD:-}"
} >> "\${STUB_LOG}"
exit 0
`
  );

  const writeStub = (name, body) => {
    const path = join(binDir, name);
    writeFileSync(path, `#!/usr/bin/env bash\n${body}\n`);
    chmodSync(path, 0o755);
  };
  writeStub(
    'psql',
    `{
      printf 'PSQL\\n'
      printf 'PGPASSWORD=%s\\n' "\${PGPASSWORD:-}"
      for arg in "$@"; do printf 'ARG:%s\\n' "$arg"; done
    } >> "\${STUB_LOG}"`
  );
  writeStub('docker', `printf 'DOCKER %s\\n' "$*" >> "\${STUB_LOG}"`);

  const run = (args, extraEnv = {}) =>
    spawnSync('bash', [copiedHelper, ...args], {
      cwd: root,
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${binDir}:${process.env.PATH}`,
        ORG_SANDBOX_CONTAINER: '1',
        WORKTREE_SLOT: '2',
        WORKTREE_DB_SUFFIX: '_s2',
        STUB_LOG: log,
        ...extraEnv,
      },
    });

  return {
    root,
    log,
    copiedResolve,
    run,
    readLog: () => (existsSync(log) ? readFileSync(log, 'utf8') : ''),
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  };
}

function setupStubs() {
  const root = mkdtempSync(join(tmpdir(), 'test-service-'));
  const binDir = join(root, 'bin');
  const dockerLog = join(root, 'docker.log');
  mkdirSync(binDir);
  const writeStub = (name, body) => {
    const path = join(binDir, name);
    writeFileSync(path, `#!/usr/bin/env bash\n${body}\n`);
    chmodSync(path, 0o755);
  };
  writeStub('docker', `printf '%s\\n' "$*" >> "${dockerLog}"`);
  writeStub('pg_isready', 'exit 0');
  writeStub('node', 'exit 0');
  writeStub('curl', 'exit 0');
  const run = (args, extraEnv = {}) =>
    spawnSync('bash', [helper, ...args], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${binDir}:${process.env.PATH}`,
        ORG_SANDBOX_CONTAINER: '1',
        WORKTREE_SLOT: '1',
        ...extraEnv,
      },
    });
  const dockerCalls = () =>
    existsSync(dockerLog) ? readFileSync(dockerLog, 'utf8').trim().split('\n') : [];
  return {
    root,
    run,
    dockerCalls,
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  };
}

test('container test-service actions never call docker and use shared backing services', () => {
  const ctx = setupStubs();
  try {
    const postgres = ctx.run(['postgres-up']);
    assert.equal(postgres.status, 0, postgres.stderr);
    assert.match(postgres.stdout, /Shared Postgres ready at podverse_local_db:5432/);

    const mailpit = ctx.run(['mailpit-up'], {
      MAILER_HOST: 'podverse_e2e_mailpit',
      MAILPIT_HTTP_HOST: 'podverse_e2e_mailpit',
    });
    assert.equal(mailpit.status, 0, mailpit.stderr);
    assert.match(mailpit.stdout, /E2E Mailpit ready at podverse_e2e_mailpit:8025/);

    const valkey = ctx.run(['valkey-up']);
    assert.equal(valkey.status, 0, valkey.stderr);
    assert.match(valkey.stdout, /Shared Valkey ready/);

    const clean = ctx.run(['clean']);
    assert.equal(clean.status, 0, clean.stderr);
    assert.match(clean.stdout, /Cleaned test databases/);

    const mq = ctx.run(['mq-provision']);
    assert.equal(mq.status, 0, mq.stderr);
    assert.match(mq.stdout, /no Docker socket inside org-sandbox/);
    assert.deepEqual(ctx.dockerCalls(), []);
  } finally {
    ctx.cleanup();
  }
});

test('host mq-provision preserves docker exec behavior', () => {
  const ctx = setupStubs();
  try {
    const result = ctx.run(['mq-provision'], {
      ORG_SANDBOX_CONTAINER: '0',
      CI: '1',
      TEST_MQ_CONTAINER: 'podverse_local_mq',
      TEST_MQ_USER: 'test',
      TEST_MQ_PASSWORD: 'test',
    });
    assert.equal(result.status, 0, result.stderr);
    assert.ok(ctx.dockerCalls().length > 0);
    assert.ok(ctx.dockerCalls().every((line) => line.startsWith('exec podverse_local_mq')));
  } finally {
    ctx.cleanup();
  }
});

test('resolve-slot-env emits container-safe backing hosts and translated MQ port in org-sandbox', () => {
  const result = spawnSync('bash', ['scripts/local-env/resolve-slot-env.sh'], {
    encoding: 'utf8',
    env: {
      ...process.env,
      ORG_SANDBOX_CONTAINER: '1',
      WORKTREE_SLOT: '2',
      TEST_MQ_PORT: '5684',
    },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /export TEST_DB_HOST='podverse_local_db'/);
  assert.match(result.stdout, /export TEST_KEYVALDB_HOST='podverse_local_keyvaldb'/);
  assert.match(result.stdout, /export TEST_MQ_HOST='podverse_local_mq'/);
  assert.match(result.stdout, /export TEST_MAILER_HOST='podverse_e2e_mailpit'/);
  assert.match(result.stdout, /export MAILPIT_HTTP_HOST='podverse_e2e_mailpit'/);
  assert.match(result.stdout, /export TEST_MQ_PORT='5672'/);
});

test('resolve-slot-env maps db.env owner credentials to the test Postgres superuser and role passwords', () => {
  const ctx = setupRepoFixture();
  try {
    const result = spawnSync('bash', [ctx.copiedResolve], {
      cwd: ctx.root,
      encoding: 'utf8',
      env: {
        ...process.env,
        ORG_SANDBOX_CONTAINER: '1',
        WORKTREE_SLOT: '2',
        WORKTREE_DB_SUFFIX: '_s2',
      },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /export TEST_PG_USER='podverse_app_owner'/);
    assert.match(result.stdout, /export TEST_PG_PASSWORD='owner-secret'/);
    assert.match(result.stdout, /export TEST_DB_APP_READ_PASSWORD='read-secret'/);
    assert.match(result.stdout, /export TEST_DB_APP_READ_WRITE_PASSWORD='read-write-secret'/);
    assert.match(result.stdout, /export TEST_DB_APP_MIGRATOR_PASSWORD='migrator-secret'/);
    assert.match(result.stdout, /export TEST_DB_MANAGEMENT_READ_PASSWORD='mgmt-read-secret'/);
    assert.doesNotMatch(result.stdout, /export TEST_PG_USER='postgres'/);
  } finally {
    ctx.cleanup();
  }
});

test('container test DB init connects as the db.env owner and creates roles with db.env passwords', () => {
  const ctx = setupRepoFixture();
  try {
    const app = ctx.run(['db-init']);
    assert.equal(app.status, 0, app.stderr);
    const management = ctx.run(['db-init-management']);
    assert.equal(management.status, 0, management.stderr);

    const log = ctx.readLog();
    const psqlCalls = log.split('PSQL\n').slice(1);
    assert.ok(psqlCalls.length > 0);
    assert.ok(
      psqlCalls.every(
        (call) =>
          call.includes('PGPASSWORD=owner-secret') && call.includes('ARG:podverse_app_owner')
      ),
      log
    );
    assert.match(log, /MIGRATION_USER=podverse_app_owner/);
    assert.match(log, /MIGRATION_PASSWORD=owner-secret/);
    assert.match(log, /MIGRATION_MANAGEMENT_USER=podverse_app_owner/);
    assert.match(log, /MIGRATION_MANAGEMENT_PASSWORD=owner-secret/);
    assert.match(log, /'read-secret'/);
    assert.match(log, /'read-write-secret'/);
    assert.match(log, /'migrator-secret'/);
    assert.match(log, /'mgmt-read-secret'/);
    assert.match(log, /'mgmt-read-write-secret'/);
    assert.match(log, /'mgmt-migrator-secret'/);
    assert.doesNotMatch(log, /^DOCKER /m);
  } finally {
    ctx.cleanup();
  }
});

function setupHostMailpitFixture({
  running = false,
  exists = false,
  attachedNetworks = [],
  networkExists = true,
} = {}) {
  const root = mkdtempSync(join(tmpdir(), 'test-service-mailpit-'));
  const binDir = join(root, 'bin');
  const dockerLog = join(root, 'docker.log');
  const networksFile = join(root, 'networks.txt');
  mkdirSync(binDir);
  writeFileSync(
    networksFile,
    attachedNetworks.length > 0 ? `${attachedNetworks.join('\n')}\n` : ''
  );
  const writeStub = (name, body) => {
    const path = join(binDir, name);
    writeFileSync(path, `#!/usr/bin/env bash\n${body}\n`);
    chmodSync(path, 0o755);
  };
  writeStub(
    'docker',
    `printf '%s\\n' "$*" >> '${dockerLog}'
if [[ "$1" == 'network' && "$2" == 'inspect' ]]; then
  exit ${networkExists ? 0 : 1}
fi
if [[ "$1" == 'ps' && "$2" == '-q' ]]; then
  ${running ? "printf 'running-id\\n'" : ':'}
  exit 0
fi
if [[ "$1" == 'ps' && "$2" == '-aq' ]]; then
  ${running || exists ? "printf 'container-id\\n'" : ':'}
  exit 0
fi
if [[ "$1" == 'inspect' ]]; then
  cat '${networksFile}'
  exit 0
fi
exit 0`
  );
  writeStub('curl', 'exit 0');
  writeStub('node', 'exit 0');
  const run = (extraEnv = {}) =>
    spawnSync('bash', [helper, 'mailpit-up'], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${binDir}:${process.env.PATH}`,
        ORG_SANDBOX_CONTAINER: '0',
        CI: '1',
        WORKTREE_SLOT: '0',
        ...extraEnv,
      },
    });
  const dockerCalls = () =>
    existsSync(dockerLog) ? readFileSync(dockerLog, 'utf8').trim().split('\n') : [];
  return {
    run,
    dockerCalls,
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  };
}

test('host mailpit-up creates the shared network and starts Mailpit on it with published ports', () => {
  const ctx = setupHostMailpitFixture({ networkExists: false });
  try {
    const result = ctx.run();
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Creating Docker network podverse_local_network/);
    assert.match(result.stdout, /E2E Mailpit ready/);

    const calls = ctx.dockerCalls();
    assert.ok(calls.includes('network inspect podverse_local_network'), calls.join('\n'));
    assert.ok(calls.includes('network create podverse_local_network'), calls.join('\n'));
    const runCall = calls.find((line) => line.startsWith('run '));
    assert.ok(runCall, calls.join('\n'));
    assert.match(runCall, /--name podverse_e2e_mailpit/);
    assert.match(runCall, /--network podverse_local_network/);
    assert.match(runCall, /-p 127\.0\.0\.1:1025:1025/);
    assert.match(runCall, /-p 127\.0\.0\.1:8025:8025/);
    assert.equal(
      calls.some((line) => line.startsWith('network connect ')),
      false
    );
  } finally {
    ctx.cleanup();
  }
});

test('host mailpit-up connects an existing running Mailpit container to the shared network', () => {
  const ctx = setupHostMailpitFixture({
    running: true,
    exists: true,
    attachedNetworks: ['bridge'],
  });
  try {
    const result = ctx.run();
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /E2E Mailpit already running/);
    assert.match(
      result.stdout,
      /Connecting podverse_e2e_mailpit to Docker network podverse_local_network/
    );

    const calls = ctx.dockerCalls();
    assert.ok(calls.includes('network inspect podverse_local_network'), calls.join('\n'));
    assert.equal(
      calls.some((line) => line.startsWith('network create ')),
      false
    );
    assert.ok(
      calls.includes('network connect podverse_local_network podverse_e2e_mailpit'),
      calls.join('\n')
    );
    assert.equal(
      calls.some((line) => line.startsWith('run ') || line.startsWith('start ')),
      false
    );
  } finally {
    ctx.cleanup();
  }
});

test('host mailpit-up skips network connect when Mailpit is already attached', () => {
  const ctx = setupHostMailpitFixture({
    running: true,
    exists: true,
    attachedNetworks: ['bridge', 'podverse_local_network'],
  });
  try {
    const result = ctx.run();
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /E2E Mailpit already running/);

    const calls = ctx.dockerCalls();
    assert.ok(calls.includes('network inspect podverse_local_network'), calls.join('\n'));
    assert.ok(
      calls.some((line) => line.startsWith('inspect ')),
      calls.join('\n')
    );
    assert.equal(
      calls.some(
        (line) => line.startsWith('network connect ') || line.startsWith('network create ')
      ),
      false
    );
  } finally {
    ctx.cleanup();
  }
});

test('host mailpit-up starts an existing stopped container and attaches it to the shared network', () => {
  const ctx = setupHostMailpitFixture({
    running: false,
    exists: true,
    attachedNetworks: ['bridge'],
  });
  try {
    const result = ctx.run();
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Starting existing E2E Mailpit container/);
    assert.match(
      result.stdout,
      /Connecting podverse_e2e_mailpit to Docker network podverse_local_network/
    );

    const calls = ctx.dockerCalls();
    const startIndex = calls.indexOf('start podverse_e2e_mailpit');
    const inspectIndex = calls.findIndex((line) => line.startsWith('inspect '));
    const connectIndex = calls.indexOf(
      'network connect podverse_local_network podverse_e2e_mailpit'
    );
    assert.ok(startIndex !== -1, calls.join('\n'));
    assert.ok(inspectIndex > startIndex, calls.join('\n'));
    assert.ok(connectIndex > inspectIndex, calls.join('\n'));
    assert.equal(
      calls.some((line) => line.startsWith('run ')),
      false
    );
  } finally {
    ctx.cleanup();
  }
});
