#!/usr/bin/env node
/**
 * Check that test requirements (Postgres and Valkey reachable at test ports) are met.
 * If not, print instructions (e.g. make test_deps) and exit 1.
 * Used as the first step of `npm run test:e2e:api` from repo root.
 *
 * `--playwright` also verifies the org-sandbox image-installed Chromium path when running
 * inside a container (PLAYWRIGHT_BROWSERS_PATH); host Playwright browsers are untouched.
 */

import fs from 'node:fs';

import { checkPort } from './testing/check-port.mjs';

const args = new Set(process.argv.slice(2));
const checkPlaywright = args.has('--playwright');
const sandbox = process.env.ORG_SANDBOX_CONTAINER === '1';

const DB_HOST =
  process.env.TEST_DB_HOST ??
  process.env.DB_HOST ??
  (sandbox ? 'podverse_local_db' : 'localhost');
const DB_PORT = Number(process.env.TEST_DB_PORT ?? process.env.DB_PORT ?? '5432', 10);
const VALKEY_HOST =
  process.env.TEST_KEYVALDB_HOST ??
  process.env.VALKEY_HOST ??
  (sandbox ? 'podverse_local_keyvaldb' : 'localhost');
const VALKEY_PORT = Number(
  process.env.TEST_KEYVALDB_PORT ?? process.env.VALKEY_PORT ?? process.env.KEYVALDB_PORT ?? '6379',
  10
);

function checkContainerPlaywright() {
  if (!checkPlaywright || !sandbox) {
    return null;
  }
  const browsersPath = process.env.PLAYWRIGHT_BROWSERS_PATH?.trim() || '';
  if (!browsersPath) {
    return (
      'PLAYWRIGHT_BROWSERS_PATH is not set in this org-sandbox container; expected /opt/ms-playwright.'
    );
  }
  if (!fs.existsSync(browsersPath) || !fs.statSync(browsersPath).isDirectory()) {
    return `the image-installed Playwright browser directory does not exist: ${browsersPath}`;
  }
  const chromiumEntries = fs
    .readdirSync(browsersPath)
    .filter((name) => name.startsWith('chromium'));
  if (chromiumEntries.length === 0) {
    return `no Chromium browser is installed under ${browsersPath}`;
  }
  return null;
}

async function main() {
  const dbOk = await checkPort(DB_HOST, DB_PORT);
  const valkeyOk = await checkPort(VALKEY_HOST, VALKEY_PORT);

  if (!dbOk || !valkeyOk) {
    const missing = [];
    if (!dbOk) missing.push(`Postgres at ${DB_HOST}:${DB_PORT}`);
    if (!valkeyOk) missing.push(`Valkey at ${VALKEY_HOST}:${VALKEY_PORT}`);

    console.error('Test requirements not met. The following are not reachable:');
    missing.forEach((m) => console.error('  - ' + m));
    console.error('');
    if (sandbox) {
      console.error('This shell is inside an org-sandbox container. Shared backing services are');
      console.error('owned by the host; start/restart them on the host (make local_infra_up or');
      console.error('make e2e_deps) and confirm this container joined podverse_local_network.');
      console.error('Do not start Docker from inside the sandbox.');
    } else {
      console.error('Run from repo root:');
      console.error('  make test_deps');
      console.error('');
      console.error(
        `This ensures shared Postgres (${DB_PORT}) and Valkey (${VALKEY_PORT}) are running, ` +
          "creates this worktree slot's test databases, and applies their schemas."
      );
      console.error('See: make help_test');
    }
    process.exit(1);
  }

  const playwrightError = checkContainerPlaywright();
  if (playwrightError) {
    console.error('Playwright browser requirement not met in org-sandbox:');
    console.error('  - ' + playwrightError);
    console.error('');
    console.error('Rebuild the org-sandbox image from org-shared (./sandbox/image/build.sh),');
    console.error('recreate this sandbox container, and rerun the make target. Do not install a');
    console.error(
      'host Playwright browser or add a Docker socket. See docs/development/CONTAINER-DEV-FLOW.md.'
    );
    process.exit(1);
  }
}

main();
