#!/usr/bin/env node
/**
 * Single-flight lock for Podverse lane-B host mobile runs (macOS simulators, emulators,
 * Metro, and local Maestro). Concurrency is 1 across all worktrees on the host.
 *
 * Uses the same atomic directory-lock pattern as org-shared/worktree-env:
 * `mkdir` creates the lock directory, `owner.json` records the owner, and a dead PIDs
 * lock is reclaimed with `process.kill(pid, 0)`.
 *
 * Lane A (container lint/type-check/Jest/Maestro YAML) and lane C (BrowserStack CI)
 * never invoke this script and are not blocked by it.
 */

import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const LOCK_DIRNAME = 'host-mobile.lock';
const OWNER_FILENAME = 'owner.json';
const STALE_UNOWNED_MS = 5_000;

export function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return Boolean(error && error.code === 'EPERM');
  }
}

export function getHostMobileLockDir(env = process.env) {
  if (env.PODVERSE_HOST_MOBILE_LOCK_DIR && env.PODVERSE_HOST_MOBILE_LOCK_DIR.trim() !== '') {
    return path.resolve(env.PODVERSE_HOST_MOBILE_LOCK_DIR.trim());
  }
  if (env.WORKTREE_STATE_DIR && env.WORKTREE_STATE_DIR.trim() !== '') {
    return path.resolve(env.WORKTREE_STATE_DIR.trim());
  }
  const xdg =
    env.XDG_CONFIG_HOME && env.XDG_CONFIG_HOME.trim() !== ''
      ? path.resolve(env.XDG_CONFIG_HOME.trim())
      : path.join(os.homedir(), '.config');
  return path.join(xdg, 'podverse-org');
}

export function getHostMobileLockPath(env = process.env) {
  return path.join(getHostMobileLockDir(env), LOCK_DIRNAME);
}

function readOwner(lockPath) {
  const ownerPath = path.join(lockPath, OWNER_FILENAME);
  try {
    const parsed = JSON.parse(fs.readFileSync(ownerPath, 'utf8'));
    if (!parsed || typeof parsed !== 'object') return { owner: null, corrupt: true };
    return { owner: parsed, corrupt: false };
  } catch (error) {
    if (error && error.code === 'ENOENT') return { owner: null, corrupt: false };
    return { owner: null, corrupt: true };
  }
}

function lockAgeMs(lockPath) {
  try {
    return Date.now() - fs.statSync(lockPath).mtimeMs;
  } catch {
    return Infinity;
  }
}

function tryReclaimStaleLock(lockPath) {
  const { owner, corrupt } = readOwner(lockPath);
  if (owner && Number.isInteger(owner.pid)) {
    if (isProcessAlive(owner.pid)) return false;
    fs.rmSync(lockPath, { recursive: true, force: true });
    return true;
  }
  if (corrupt) {
    if (lockAgeMs(lockPath) > STALE_UNOWNED_MS) {
      fs.rmSync(lockPath, { recursive: true, force: true });
      return true;
    }
    return false;
  }
  // Lock directory exists without owner.json: a concurrent acquire is in progress.
  if (lockAgeMs(lockPath) > STALE_UNOWNED_MS) {
    fs.rmSync(lockPath, { recursive: true, force: true });
    return true;
  }
  return false;
}

export function describeOwner(owner) {
  if (!owner) return 'an unknown process';
  const worktree = owner.worktree ? `worktree ${owner.worktree}` : 'unknown worktree';
  const branch = owner.branch ? ` (branch ${owner.branch})` : '';
  const pid = Number.isInteger(owner.pid) ? `pid ${owner.pid}` : 'unknown pid';
  const command = owner.command ? `, command: ${owner.command}` : '';
  return `${worktree}${branch}, ${pid}${command}`;
}

function conflictError(lockPath, owner) {
  const message = [
    `Host mobile lane is busy (single-flight concurrency 1).`,
    `Lock: ${lockPath}`,
    `Owner: ${describeOwner(owner)}.`,
    'Only one local host mobile simulator/emulator/Metro/Maestro run is allowed at a time.',
    'Stop the owning process or wait for it to exit. Container (lane A) and BrowserStack (lane C)',
    'work does not take this lock and can run concurrently.',
  ].join('\n');
  const error = new Error(message);
  error.code = 'HOST_MOBILE_LOCK_BUSY';
  error.owner = owner;
  return error;
}

export function resolveWorktreeBranch(worktree) {
  try {
    const result = spawnSync('git', ['-C', worktree, 'branch', '--show-current'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    if (result.status === 0) {
      const branch = String(result.stdout || '').trim();
      if (branch) return branch;
    }
    const detached = spawnSync('git', ['-C', worktree, 'rev-parse', '--short', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return detached.status === 0 ? String(detached.stdout || '').trim() : '';
  } catch {
    return '';
  }
}

export function acquireHostMobileLock({
  lockPath = getHostMobileLockPath(process.env),
  worktree = process.cwd(),
  branch,
  command = '',
  pid = process.pid,
} = {}) {
  const resolvedWorktree = path.resolve(worktree);
  const resolvedBranch = branch ?? resolveWorktreeBranch(resolvedWorktree);
  fs.mkdirSync(path.dirname(lockPath), { recursive: true });
  const token = crypto.randomUUID();
  const owner = {
    pid,
    createdAt: new Date().toISOString(),
    worktree: resolvedWorktree,
    branch: resolvedBranch,
    command,
    token,
    hostname: os.hostname(),
  };

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      fs.mkdirSync(lockPath);
      try {
        fs.writeFileSync(
          path.join(lockPath, OWNER_FILENAME),
          `${JSON.stringify(owner, null, 2)}\n`,
          {
            mode: 0o600,
          }
        );
      } catch (error) {
        fs.rmSync(lockPath, { recursive: true, force: true });
        throw error;
      }
      return { lockPath, owner, token };
    } catch (error) {
      if (!error || error.code !== 'EEXIST') throw error;
      const existing = readOwner(lockPath).owner;
      if (tryReclaimStaleLock(lockPath)) continue;
      const current = readOwner(lockPath).owner || existing;
      throw conflictError(lockPath, current);
    }
  }
  throw conflictError(lockPath, readOwner(lockPath).owner);
}

export function releaseHostMobileLock({ lockPath, token, pid } = {}) {
  if (!lockPath) return false;
  const { owner } = readOwner(lockPath);
  const owns =
    owner && ((token && owner.token === token) || (Number.isInteger(pid) && owner.pid === pid));
  if (owner && !owns) return false;
  try {
    fs.rmSync(lockPath, { recursive: true, force: true });
    return true;
  } catch {
    return false;
  }
}

export function parseRunArgs(argv) {
  const opts = { worktree: process.cwd(), command: '', branch: undefined, childArgv: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--') {
      opts.childArgv = argv.slice(i + 1);
      break;
    }
    if (arg === '--worktree') {
      opts.worktree = argv[++i];
      continue;
    }
    if (arg === '--command') {
      opts.command = argv[++i];
      continue;
    }
    if (arg === '--branch') {
      opts.branch = argv[++i];
      continue;
    }
    throw new Error(`Unknown option: ${arg}`);
  }
  if (!opts.worktree) throw new Error('--worktree is required');
  if (!opts.command) throw new Error('--command is required');
  if (opts.childArgv.length === 0) {
    throw new Error('run requires a command after --');
  }
  return opts;
}

export function runWithHostMobileLock({
  lockPath = getHostMobileLockPath(process.env),
  worktree = process.cwd(),
  branch,
  command,
  childArgv,
  env = process.env,
}) {
  // Re-entrant child scripts/hermetic container lanes do not take a second lock.
  const skipLock = env.PODVERSE_HOST_MOBILE_LOCK_HELD === '1' || env.ORG_SANDBOX_CONTAINER === '1';
  const lease = skipLock ? null : acquireHostMobileLock({ lockPath, worktree, branch, command });
  const [childCommand, ...childArgs] = childArgv;
  let released = false;
  const release = () => {
    if (released || !lease) return;
    released = true;
    releaseHostMobileLock({ lockPath: lease.lockPath, token: lease.token });
  };
  if (lease) process.once('exit', release);

  const child = spawn(childCommand, childArgs, {
    stdio: 'inherit',
    env: {
      ...env,
      PODVERSE_HOST_MOBILE_LOCK_HELD: '1',
      ...(lease
        ? {
            PODVERSE_HOST_MOBILE_LOCK_PATH: lease.lockPath,
            PODVERSE_HOST_MOBILE_LOCK_TOKEN: lease.token,
          }
        : {}),
    },
  });

  let lastForwardedAt = 0;
  const forwardSignal = (signal) => {
    const now = Date.now();
    if (now - lastForwardedAt < 200) return;
    lastForwardedAt = now;
    if (!child.killed) {
      try {
        child.kill(signal);
      } catch {
        // child already exited
      }
    }
  };
  const signalHandlers = new Map();
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    const handler = () => forwardSignal(signal);
    signalHandlers.set(signal, handler);
    process.on(signal, handler);
  }

  return new Promise((resolve, reject) => {
    const cleanup = () => {
      for (const [signal, handler] of signalHandlers) {
        process.off(signal, handler);
      }
      release();
    };
    child.on('error', (error) => {
      cleanup();
      reject(error);
    });
    child.on('exit', (code, signal) => {
      cleanup();
      if (typeof code === 'number') {
        resolve(code);
        return;
      }
      const signalNumber = signal ? os.constants.signals[signal] : undefined;
      resolve(signalNumber ? 128 + signalNumber : 1);
    });
  });
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (command !== 'run') {
    process.stderr.write(
      'Usage: host-mobile-lock.mjs run --worktree <path> [--branch <name>] --command <label> -- <command> [args...]\n'
    );
    process.exit(2);
  }
  const opts = parseRunArgs(rest);
  try {
    const code = await runWithHostMobileLock({
      worktree: opts.worktree,
      branch: opts.branch,
      command: opts.command,
      childArgv: opts.childArgv,
    });
    process.exitCode = code;
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
const isDirectInvocation = Boolean(invokedPath && fileURLToPath(import.meta.url) === invokedPath);
if (isDirectInvocation) {
  await main();
}
