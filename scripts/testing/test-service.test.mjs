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
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const helper = fileURLToPath(new URL('./test-service.sh', import.meta.url));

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
