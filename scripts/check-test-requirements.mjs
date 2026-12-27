#!/usr/bin/env node
/**
 * Check that test requirements (Postgres and Valkey reachable at test ports) are met.
 * If not, print instructions (e.g. make test_deps) and exit 1.
 * Used as the first step of `npm run test:e2e:api` from repo root.
 */

import net from 'net';

const DB_HOST = process.env.TEST_DB_HOST ?? process.env.DB_HOST ?? 'localhost';
const DB_PORT = Number(process.env.TEST_DB_PORT ?? process.env.DB_PORT ?? '5432', 10);
const VALKEY_HOST = process.env.TEST_KEYVALDB_HOST ?? process.env.VALKEY_HOST ?? 'localhost';
const VALKEY_PORT = Number(
  process.env.TEST_KEYVALDB_PORT ?? process.env.VALKEY_PORT ?? process.env.KEYVALDB_PORT ?? '6379',
  10
);

function checkPort(host, port) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    const timeout = 1000;
    socket.setTimeout(timeout);
    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('error', () => resolve(false));
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

async function main() {
  const dbOk = await checkPort(DB_HOST, DB_PORT);
  const valkeyOk = await checkPort(VALKEY_HOST, VALKEY_PORT);

  if (dbOk && valkeyOk) {
    return;
  }

  const missing = [];
  if (!dbOk) missing.push(`Postgres at ${DB_HOST}:${DB_PORT}`);
  if (!valkeyOk) missing.push(`Valkey at ${VALKEY_HOST}:${VALKEY_PORT}`);

  console.error('Test requirements not met. The following are not reachable:');
  missing.forEach((m) => console.error('  - ' + m));
  console.error('');
  console.error('Run from repo root:');
  console.error('  make test_deps');
  console.error('');
  console.error(
    `This ensures shared Postgres (${DB_PORT}) and Valkey (${VALKEY_PORT}) are running, creates this worktree slot's test databases, and applies their schemas.`
  );
  console.error('See: make help_test');
  process.exit(1);
}

main();
