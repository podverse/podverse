import assert from 'node:assert/strict';
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import {
  isCommandLogBasename,
  listCommandLogs,
  slotHasUnrecognizedMaestroOutput,
  titleFromCommandLogRel,
} from './e2e-command-logs.mjs';
import { loadFlowsFromSlot } from './e2e-html-report.mjs';

const passedCommands = [
  {
    command: { launchAppCommand: {} },
    metadata: { status: 'COMPLETED', sequenceNumber: 0 },
  },
];

const failedCommands = [
  {
    command: { assertConditionCommand: { condition: { visible: { id: 'home-screen' } } } },
    metadata: {
      status: 'FAILED',
      sequenceNumber: 0,
      error: { message: 'Assertion is false: id: home-screen is visible' },
    },
  },
];

test('titleFromCommandLogRel accepts legacy and Maestro 2.12 layouts', () => {
  assert.equal(
    titleFromCommandLogRel('commands-(Home Media Types).json'),
    'Home Media Types'
  );
  assert.equal(
    titleFromCommandLogRel('2026-12-05_221122/Home Media Types/commands.json'),
    'Home Media Types'
  );
  assert.equal(titleFromCommandLogRel('commands.json'), null);
  assert.equal(isCommandLogBasename('commands.json'), true);
  assert.equal(isCommandLogBasename('commands-(X).json'), true);
  assert.equal(isCommandLogBasename('manifest.json'), false);
});

test('listCommandLogs and loadFlowsFromSlot read both layouts', () => {
  const root = mkdtempSync(join(tmpdir(), 'e2e-command-logs-'));
  try {
    const slot = join(root, 'ios-phone');
    mkdirSync(join(slot, '2026-12-05_221122', 'Home Media Types'), { recursive: true });
    writeFileSync(
      join(slot, '2026-12-05_221122', 'Home Media Types', 'commands.json'),
      JSON.stringify(failedCommands),
      'utf8'
    );
    writeFileSync(
      join(slot, 'commands-(Hello World).json'),
      JSON.stringify(passedCommands),
      'utf8'
    );

    const logs = listCommandLogs(slot);
    assert.equal(logs.length, 2);
    assert.deepEqual(
      logs.map((l) => l.title).sort(),
      ['Hello World', 'Home Media Types']
    );

    const flows = loadFlowsFromSlot(slot);
    assert.equal(flows.length, 2);
    const byTitle = Object.fromEntries(flows.map((f) => [f.title, f.status]));
    assert.equal(byTitle['Hello World'], 'passed');
    assert.equal(byTitle['Home Media Types'], 'failed');
    assert.equal(slotHasUnrecognizedMaestroOutput(slot), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('slotHasUnrecognizedMaestroOutput is true when screenshots exist without known logs', () => {
  const root = mkdtempSync(join(tmpdir(), 'e2e-command-logs-unrec-'));
  try {
    const slot = join(root, 'ios-phone');
    mkdirSync(join(slot, '2026-12-05_221122', 'Home Media Types', 'screenshots'), {
      recursive: true,
    });
    writeFileSync(
      join(slot, '2026-12-05_221122', 'Home Media Types', 'screenshots', 'step.png'),
      '',
      'utf8'
    );
    assert.equal(listCommandLogs(slot).length, 0);
    assert.equal(slotHasUnrecognizedMaestroOutput(slot), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
