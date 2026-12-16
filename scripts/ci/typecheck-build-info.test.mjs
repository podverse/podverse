import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { buildInfoStoresErrors, removeAppBuildInfoWithErrors } from './typecheck-build-info.mjs';

test('buildInfoStoresErrors is true only when a file entry lists diagnostics', () => {
  assert.equal(buildInfoStoresErrors({ version: '7.0.2' }), false);
  assert.equal(buildInfoStoresErrors({ semanticDiagnosticsPerFile: [12, [13, []]] }), false);
  assert.equal(buildInfoStoresErrors({ affectedFilesPendingEmit: [[1, 51]] }), false);
  assert.equal(
    buildInfoStoresErrors({ semanticDiagnosticsPerFile: [[2650, [{ code: 2322 }]]] }),
    true
  );
});

test('removeAppBuildInfoWithErrors deletes stale app caches and keeps clean ones', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'typecheck-build-info-'));
  try {
    const write = (app, text) => {
      fs.mkdirSync(path.join(root, 'apps', app), { recursive: true });
      fs.writeFileSync(path.join(root, 'apps', app, 'tsconfig.tsbuildinfo'), text);
    };
    write('clean', JSON.stringify({ affectedFilesPendingEmit: [[1, 51]] }));
    write('stale', JSON.stringify({ semanticDiagnosticsPerFile: [[1, [{ code: 7006 }]]] }));
    write('broken', '{');
    fs.mkdirSync(path.join(root, 'apps', 'none'), { recursive: true });

    const removed = removeAppBuildInfoWithErrors(root).sort();
    assert.deepEqual(removed, [
      path.join('apps', 'broken', 'tsconfig.tsbuildinfo'),
      path.join('apps', 'stale', 'tsconfig.tsbuildinfo'),
    ]);
    assert.equal(fs.existsSync(path.join(root, 'apps', 'clean', 'tsconfig.tsbuildinfo')), true);
    assert.deepEqual(removeAppBuildInfoWithErrors(path.join(root, 'missing')), []);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
