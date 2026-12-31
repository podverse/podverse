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

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const appDir = join(repoRoot, 'apps/management-api');
const packageJson = JSON.parse(readFileSync(join(appDir, 'package.json'), 'utf8'));

const STUB = `#!/usr/bin/env bash
set -euo pipefail
name="\${0##*/}"
if [[ "$name" == "nodemon" ]]; then
  for ((i = 0; i < 200; i++)); do
    if [[ -f "$STUB_LOG.tsc" && -f "$STUB_LOG.tsc-alias" ]]; then
      break
    fi
    sleep 0.01
  done
fi
printf '%s\\t%s\\t%s\\t%s\\n' "$name" "\${API_PORT:-}" "\${ORG_SANDBOX_CONTAINER:-}" "$*" >> "$STUB_LOG"
: > "$STUB_LOG.$name"
`;

function setupStubs() {
  const root = mkdtempSync(join(tmpdir(), 'podverse-mgmt-api-dev-'));
  const binDir = join(root, 'bin');
  const log = join(root, 'invocations.log');
  mkdirSync(binDir);

  for (const name of ['tsc', 'tsc-alias', 'node', 'nodemon']) {
    const stubPath = join(binDir, name);
    writeFileSync(stubPath, STUB);
    chmodSync(stubPath, 0o755);
  }

  const run = (scriptName, env = {}) =>
    spawnSync('bash', ['-c', packageJson.scripts[scriptName]], {
      cwd: appDir,
      encoding: 'utf8',
      env: {
        PATH: `${binDir}:${process.env.PATH}`,
        HOME: root,
        STUB_LOG: log,
        ...env,
      },
    });

  const invocations = () => {
    if (!existsSync(log)) {
      return [];
    }
    return readFileSync(log, 'utf8')
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [command, apiPort, sandbox, ...args] = line.split('\t');
        return { command, apiPort, sandbox, args: args.join('\t') };
      });
  };

  return {
    run,
    invocations,
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  };
}

test('management-api dev scripts use the sandbox wrapper and leave production direct', () => {
  assert.equal(packageJson.scripts.dev, 'bash ../../scripts/dev/management-api-dev.sh dev');
  assert.equal(
    packageJson.scripts['dev:watch'],
    'bash ../../scripts/dev/management-api-dev.sh watch'
  );
  assert.equal(packageJson.scripts.start, 'node ./dist/index.js');
  assert.equal(packageJson.scripts.build, 'npm run lint && tsc && tsc-alias');
  assert.equal(
    packageJson.scripts['build:prod'],
    'tsc -p tsconfig.prod.json && tsc-alias -p tsconfig.prod.json'
  );
});

test('sandbox dev maps MANAGEMENT_API_PORT onto API_PORT for tsc, tsc-alias, and node', () => {
  const ctx = setupStubs();
  try {
    const result = ctx.run('dev', {
      ORG_SANDBOX_CONTAINER: '1',
      API_PORT: '13100',
      MANAGEMENT_API_PORT: '13110',
    });
    assert.equal(result.status, 0, result.stderr);

    const invocations = ctx.invocations();
    assert.deepEqual(
      invocations.map(({ command }) => command),
      ['tsc', 'tsc-alias', 'node']
    );
    for (const invocation of invocations) {
      assert.equal(invocation.apiPort, '13110', `${invocation.command} API_PORT`);
      assert.equal(invocation.sandbox, '1');
    }
    assert.equal(invocations[2].args, './dist/index.js');
  } finally {
    ctx.cleanup();
  }
});

test('sandbox dev:watch exports MANAGEMENT_API_PORT to both watchers and nodemon', () => {
  const ctx = setupStubs();
  try {
    const result = ctx.run('dev:watch', {
      ORG_SANDBOX_CONTAINER: '1',
      API_PORT: '13100',
      MANAGEMENT_API_PORT: '13110',
    });
    assert.equal(result.status, 0, result.stderr);

    const invocations = ctx.invocations();
    assert.deepEqual(invocations.map(({ command }) => command).sort(), [
      'nodemon',
      'tsc',
      'tsc-alias',
    ]);
    for (const invocation of invocations) {
      assert.equal(invocation.apiPort, '13110', `${invocation.command} API_PORT`);
    }

    const byCommand = new Map(invocations.map((invocation) => [invocation.command, invocation]));
    assert.equal(byCommand.get('tsc').args, '--build --watch --preserveWatchOutput');
    assert.equal(byCommand.get('tsc-alias').args, '--watch');
    assert.match(byCommand.get('nodemon').args, /--watch dist/);
    assert.match(byCommand.get('nodemon').args, /dist\/index\.js$/);
  } finally {
    ctx.cleanup();
  }
});

test('host dev keeps the caller API_PORT even when MANAGEMENT_API_PORT is set', () => {
  const ctx = setupStubs();
  try {
    const result = ctx.run('dev', {
      ORG_SANDBOX_CONTAINER: '0',
      API_PORT: '3100',
      MANAGEMENT_API_PORT: '13110',
    });
    assert.equal(result.status, 0, result.stderr);
    for (const invocation of ctx.invocations()) {
      assert.equal(invocation.apiPort, '3100', `${invocation.command} API_PORT`);
    }
  } finally {
    ctx.cleanup();
  }
});

test('sandbox dev without MANAGEMENT_API_PORT leaves API_PORT unchanged', () => {
  const ctx = setupStubs();
  try {
    const result = ctx.run('dev', {
      ORG_SANDBOX_CONTAINER: '1',
      API_PORT: '13100',
    });
    assert.equal(result.status, 0, result.stderr);
    for (const invocation of ctx.invocations()) {
      assert.equal(invocation.apiPort, '13100', `${invocation.command} API_PORT`);
    }
  } finally {
    ctx.cleanup();
  }
});
