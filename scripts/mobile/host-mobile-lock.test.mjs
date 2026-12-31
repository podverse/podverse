import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  acquireHostMobileLock,
  describeOwner,
  getHostMobileLockPath,
  releaseHostMobileLock,
} from './host-mobile-lock.mjs';

const lockScript = fileURLToPath(new URL('./host-mobile-lock.mjs', import.meta.url));

function tempDir() {
  return mkdtempSync(join(tmpdir(), 'podverse-host-mobile-lock-'));
}

test('acquire writes owner metadata and fails fast naming the live owner', () => {
  const dir = tempDir();
  const lockPath = join(dir, 'host-mobile.lock');
  try {
    const lease = acquireHostMobileLock({
      lockPath,
      worktree: '/worktrees/podverse_feat_mobile',
      branch: 'feat/mobile-lock',
      command: 'bash scripts/mobile/dev-local.sh',
      pid: process.pid,
    });
    const owner = JSON.parse(fs.readFileSync(join(lockPath, 'owner.json'), 'utf8'));
    assert.equal(owner.pid, process.pid);
    assert.equal(owner.worktree, '/worktrees/podverse_feat_mobile');
    assert.equal(owner.branch, 'feat/mobile-lock');
    assert.equal(owner.command, 'bash scripts/mobile/dev-local.sh');
    assert.ok(owner.createdAt);
    assert.ok(owner.token);

    assert.throws(
      () =>
        acquireHostMobileLock({
          lockPath,
          worktree: '/worktrees/podverse_feat_other',
          branch: 'fix/other',
          command: 'npm run mobile:e2e:test',
          pid: process.pid,
        }),
      (error) => {
        assert.equal(error.code, 'HOST_MOBILE_LOCK_BUSY');
        assert.match(error.message, /podverse_feat_mobile/);
        assert.match(error.message, /feat\/mobile-lock/);
        assert.match(error.message, new RegExp(`pid ${process.pid}`));
        assert.match(error.message, /bash scripts\/mobile\/dev-local\.sh/);
        return true;
      }
    );

    assert.equal(releaseHostMobileLock({ lockPath, token: lease.token }), true);
    assert.equal(fs.existsSync(lockPath), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('acquire reclaims a stale lock whose owning PID is dead', () => {
  const dir = tempDir();
  const lockPath = join(dir, 'host-mobile.lock');
  try {
    fs.mkdirSync(lockPath);
    fs.writeFileSync(
      join(lockPath, 'owner.json'),
      JSON.stringify({
        pid: 999999,
        createdAt: '2000-01-01T00:00:00.000Z',
        worktree: '/worktrees/stale',
        branch: 'feat/stale',
        command: 'bash scripts/mobile/dev-local.sh',
        token: 'stale-token',
      })
    );

    const lease = acquireHostMobileLock({
      lockPath,
      worktree: '/worktrees/fresh',
      branch: 'feat/fresh',
      command: 'bash scripts/mobile/e2e-test.sh',
      pid: process.pid,
    });
    const owner = JSON.parse(fs.readFileSync(join(lockPath, 'owner.json'), 'utf8'));
    assert.equal(owner.worktree, '/worktrees/fresh');
    assert.notEqual(owner.token, 'stale-token');
    releaseHostMobileLock({ lockPath, token: lease.token });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('release does not remove a lock held by a different token', () => {
  const dir = tempDir();
  const lockPath = join(dir, 'host-mobile.lock');
  try {
    const lease = acquireHostMobileLock({
      lockPath,
      worktree: '/worktrees/owner',
      branch: 'feat/owner',
      command: 'terminal',
      pid: process.pid,
    });
    assert.equal(releaseHostMobileLock({ lockPath, token: 'other-token' }), false);
    assert.equal(fs.existsSync(lockPath), true);
    assert.equal(releaseHostMobileLock({ lockPath, token: lease.token }), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('getHostMobileLockPath honors the override env var', () => {
  assert.equal(
    getHostMobileLockPath({ PODVERSE_HOST_MOBILE_LOCK_DIR: '/tmp/custom-lock-dir' }),
    '/tmp/custom-lock-dir/host-mobile.lock'
  );
});

test('CLI run holds the lock, forwards the child exit code, and releases on exit', () => {
  const dir = tempDir();
  const env = { ...process.env, PODVERSE_HOST_MOBILE_LOCK_DIR: dir };
  try {
    const result = spawnSync(
      process.execPath,
      [
        lockScript,
        'run',
        '--worktree',
        '/worktrees/cli',
        '--branch',
        'feat/cli',
        '--command',
        'test-child',
        '--',
        process.execPath,
        '-e',
        'process.exit(7)',
      ],
      { env, encoding: 'utf8' }
    );
    assert.equal(result.status, 7, result.stderr);
    assert.equal(fs.existsSync(join(dir, 'host-mobile.lock')), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('describeOwner includes worktree, branch, pid, and command', () => {
  const text = describeOwner({
    worktree: '/w/a',
    branch: 'feat/a',
    pid: 42,
    command: 'npm run mobile:dev',
  });
  assert.match(text, /worktree \/w\/a/);
  assert.match(text, /branch feat\/a/);
  assert.match(text, /pid 42/);
  assert.match(text, /npm run mobile:dev/);
});
