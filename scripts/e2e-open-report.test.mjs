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

const helper = fileURLToPath(new URL('./e2e-open-report.sh', import.meta.url));

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'e2e-open-report-'));
  const binDir = join(root, 'bin');
  const openLog = join(root, 'open.log');
  const reportPath = join(root, 'index.html');
  mkdirSync(binDir);
  const fakeOpen = join(binDir, 'open');
  writeFileSync(fakeOpen, '#!/usr/bin/env bash\nprintf "%s\\n" "$1" >> "$OPEN_LOG"\n');
  chmodSync(fakeOpen, 0o755);
  writeFileSync(reportPath, '<!doctype html><title>E2E report</title>\n');
  const run = (openReport, target = reportPath) => {
    const env = { ...process.env, PATH: `${binDir}:${process.env.PATH}`, OPEN_LOG: openLog };
    if (openReport === undefined) {
      delete env.E2E_OPEN_REPORT;
    } else {
      env.E2E_OPEN_REPORT = openReport;
    }
    return spawnSync('bash', [helper, target], { env, encoding: 'utf8' });
  };
  const openedPaths = () =>
    existsSync(openLog)
      ? readFileSync(openLog, 'utf8')
          .split('\n')
          .filter((line) => line !== '')
      : [];
  return {
    reportPath,
    run,
    openedPaths,
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  };
}

test('does not open a report without explicit opt-in', () => {
  const ctx = setup();
  try {
    for (const value of [undefined, '', '0', 'false']) {
      const result = ctx.run(value);
      assert.equal(result.status, 0);
    }
    assert.deepEqual(ctx.openedPaths(), []);
  } finally {
    ctx.cleanup();
  }
});

test('opens the report only when E2E_OPEN_REPORT opts in', () => {
  const ctx = setup();
  try {
    const result = ctx.run('1');
    assert.equal(result.status, 0);
    assert.deepEqual(ctx.openedPaths(), [ctx.reportPath]);
    assert.match(result.stdout, /Opened E2E report:/);

    assert.equal(ctx.run('true').status, 0);
    assert.deepEqual(ctx.openedPaths(), [ctx.reportPath, ctx.reportPath]);
  } finally {
    ctx.cleanup();
  }
});

test('ignores a missing report path even when opted in', () => {
  const ctx = setup();
  try {
    const result = ctx.run('1', join(ctx.reportPath, 'missing.html'));
    assert.equal(result.status, 0);
    assert.deepEqual(ctx.openedPaths(), []);
  } finally {
    ctx.cleanup();
  }
});
