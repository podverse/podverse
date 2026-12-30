#!/usr/bin/env node
/**
 * Preflight for custom-themes Playwright configs (runs before webServer startup).
 * Fails fast with setup commands when Postgres/Valkey test ports are unreachable.
 */

import net from 'net';

const SANDBOX = process.env.ORG_SANDBOX_CONTAINER === '1';
const DB_HOST =
  process.env.TEST_DB_HOST ??
  process.env.DB_HOST ??
  (SANDBOX ? 'podverse_local_db' : 'localhost');
const DB_PORT = Number(process.env.TEST_DB_PORT ?? process.env.DB_PORT ?? '5432', 10);
const VALKEY_HOST =
  process.env.TEST_KEYVALDB_HOST ??
  process.env.KEYVALDB_HOST ??
  process.env.VALKEY_HOST ??
  (SANDBOX ? 'podverse_local_keyvaldb' : 'localhost');
const VALKEY_PORT = Number(
  process.env.TEST_KEYVALDB_PORT ?? process.env.KEYVALDB_PORT ?? process.env.VALKEY_PORT ?? '6379',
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

export default async function globalSetup() {
  const dbOk = await checkPort(DB_HOST, DB_PORT);
  const valkeyOk = await checkPort(VALKEY_HOST, VALKEY_PORT);

  if (dbOk && valkeyOk) {
    return;
  }

  const missing = [];
  if (!dbOk) {
    missing.push(`Postgres at ${DB_HOST}:${DB_PORT}`);
  }
  if (!valkeyOk) {
    missing.push(`Valkey at ${VALKEY_HOST}:${VALKEY_PORT}`);
  }

  const lines = [
    'Custom themes E2E cannot run. Missing test infrastructure:',
    ...missing.map((item) => `  - ${item}`),
    '',
    ...(SANDBOX
      ? [
          'This shell is inside an org-sandbox container. Shared backing services are owned by',
          'the host; start/restart them on the host (make local_infra_up or make e2e_deps) and',
          'confirm this container joined podverse_local_network. Do not start Docker here.',
        ]
      : ['From the monorepo root, run:', '  make test_deps', '  make e2e_seed']),
    '',
    'Remote/combo lanes also start podverse-test-assets on port 2111 via Playwright webServer.',
    'See: make help_test',
  ];

  throw new Error(lines.join('\n'));
}
