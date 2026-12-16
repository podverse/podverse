import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import {
  resetUnreliableTypecheckCache,
  typecheckCacheIsUnreliable,
} from './prepare-composite-typecheck.mjs';

test('a finished build info with no stored diagnostics is reliable', () => {
  assert.equal(typecheckCacheIsUnreliable({ version: '7.0.2', fileNames: [] }), false);
  assert.equal(
    typecheckCacheIsUnreliable({
      semanticDiagnosticsPerFile: [[1, []]],
    }),
    false
  );
  assert.equal(typecheckCacheIsUnreliable({ affectedFilesPendingEmit: [] }), false);
});

test('stored semantic errors and a pending emit are unreliable', () => {
  assert.equal(
    typecheckCacheIsUnreliable({
      semanticDiagnosticsPerFile: [
        [2650, [{ code: 2322, category: 1 }]],
        [2655, []],
      ],
    }),
    true
  );
  assert.equal(typecheckCacheIsUnreliable({ affectedFilesPendingEmit: [[2649, 51]] }), true);
  assert.equal(typecheckCacheIsUnreliable(null), true);
  assert.equal(typecheckCacheIsUnreliable({ semanticDiagnosticsPerFile: {} }), true);
});

test('reset removes an unreliable cache and leaves a finished one', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'composite-typecheck-'));
  try {
    const finished = path.join(root, 'finished.tsbuildinfo');
    fs.writeFileSync(finished, JSON.stringify({ version: '7.0.2' }));
    assert.equal(resetUnreliableTypecheckCache(finished), false);
    assert.equal(fs.existsSync(finished), true);

    const stale = path.join(root, 'stale.tsbuildinfo');
    fs.writeFileSync(
      stale,
      JSON.stringify({
        semanticDiagnosticsPerFile: [[1, [{ code: 2322 }]]],
      })
    );
    assert.equal(resetUnreliableTypecheckCache(stale), true);
    assert.equal(fs.existsSync(stale), false);

    const broken = path.join(root, 'broken.tsbuildinfo');
    fs.writeFileSync(broken, '{');
    assert.equal(resetUnreliableTypecheckCache(broken), true);
    assert.equal(fs.existsSync(broken), false);

    assert.equal(resetUnreliableTypecheckCache(path.join(root, 'missing.tsbuildinfo')), false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
