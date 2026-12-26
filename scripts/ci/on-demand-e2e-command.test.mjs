import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  ALLOWED_REPO_PERMISSIONS,
  authorizeOnDemandE2E,
  evaluateOnDemandE2EInvocation,
  helpText,
  parseOnDemandE2EComment,
} from './on-demand-e2e-command.mjs';

const SCRIPT_PATH = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'on-demand-e2e-command.mjs'
);

test('parses whole trimmed plan and auto commands', () => {
  assert.deepEqual(parseOnDemandE2EComment('  /e2e plan  '), {
    ok: true,
    command: 'plan',
    explicit: null,
    explicitTokens: null,
  });
  assert.deepEqual(parseOnDemandE2EComment('/e2e   auto'), {
    ok: true,
    command: 'auto',
    explicit: null,
    explicitTokens: null,
  });
});

test('parses narrow explicit web, management-web, and mobile selectors', () => {
  assert.deepEqual(parseOnDemandE2EComment('/e2e web apps/web/e2e/smoke.spec.ts'), {
    ok: true,
    command: 'explicit',
    explicit: {
      suite: 'web',
      platform: null,
      selectors: ['apps/web/e2e/smoke.spec.ts'],
    },
    explicitTokens: ['web', 'apps/web/e2e/smoke.spec.ts'],
  });

  assert.deepEqual(
    parseOnDemandE2EComment(
      '/e2e management-web apps/management-web/e2e/smoke.spec.ts apps/management-web/e2e/admins-list.spec.ts'
    ).explicit,
    {
      suite: 'management-web',
      platform: null,
      selectors: [
        'apps/management-web/e2e/smoke.spec.ts',
        'apps/management-web/e2e/admins-list.spec.ts',
      ],
    }
  );

  assert.deepEqual(parseOnDemandE2EComment('/e2e mobile ios hello-world api-health').explicit, {
    suite: 'mobile',
    platform: 'ios',
    selectors: ['hello-world', 'api-health'],
  });

  assert.deepEqual(
    parseOnDemandE2EComment('/e2e mobile android hello-world hello-world').explicit,
    {
      suite: 'mobile',
      platform: 'android',
      selectors: ['hello-world'],
    }
  );
});

test('rejects unknown, malformed, extra, and unsafe comment forms', () => {
  const cases = [
    ['', 'empty'],
    ['hello', 'not-e2e'],
    ['/test', 'not-e2e'],
    ['/e2e', 'missing-command'],
    ['/e2e plan extra', 'unexpected-arguments'],
    ['/e2e auto full', 'unexpected-arguments'],
    ['/e2e full', 'unknown-command'],
    ['/e2e web', 'missing-selector'],
    ['/e2e web apps/web/e2e/../smoke.spec.ts', 'invalid-selector'],
    ['/e2e web apps/web/e2e/smoke.ts', 'invalid-selector'],
    ['/e2e web /apps/web/e2e/smoke.spec.ts', 'invalid-selector'],
    ['/e2e web apps/web/e2e/./smoke.spec.ts', 'invalid-selector'],
    ['/e2e management-web apps/web/e2e/smoke.spec.ts', 'invalid-selector'],
    ['/e2e web apps/management-web/e2e/smoke.spec.ts', 'invalid-selector'],
    ['/e2e web apps/web/e2e/smoke.spec.ts; rm -rf /', 'invalid-selector'],
    ['/e2e web apps/web/e2e/smoke.spec.ts && whoami', 'invalid-selector'],
    ['/e2e mobile', 'invalid-platform'],
    ['/e2e mobile windows hello-world', 'invalid-platform'],
    ['/e2e mobile ios', 'missing-selector'],
    ['/e2e mobile ios Hello_World', 'invalid-selector'],
    ['/e2e mobile ios hello-world;ls', 'invalid-selector'],
    ['/e2e plan\n/e2e auto', 'unsafe-characters'],
    ['/e2e\tplan', 'unsafe-characters'],
    [`/e2e plan ${'a'.repeat(500)}`, 'too-long'],
    [`/e2e plan ${Array.from({ length: 15 }, () => 'extra').join(' ')}`, 'too-many-tokens'],
  ];
  for (const [comment, reason] of cases) {
    const result = parseOnDemandE2EComment(comment);
    assert.equal(result.ok, false, `expected rejection: ${JSON.stringify(comment)}`);
    assert.equal(result.reason, reason, `comment: ${JSON.stringify(comment)}`);
  }
  assert.equal(parseOnDemandE2EComment(null).reason, 'invalid-input');
});

test('authorizes only same-repo active org members with admin, maintain, or write permission', () => {
  for (const permission of ALLOWED_REPO_PERMISSIONS) {
    const result = authorizeOnDemandE2E({ sameRepo: true, orgTeamActive: true, permission });
    assert.equal(result.allowed, true);
    assert.equal(result.reason, 'authorized');
  }

  assert.deepEqual(
    authorizeOnDemandE2E({ sameRepo: false, orgTeamActive: true, permission: 'write' }),
    {
      allowed: false,
      reason: 'fork-pr',
      message: 'On-demand /e2e runs require a same-repo PR branch.',
    }
  );
  assert.equal(
    authorizeOnDemandE2E({ sameRepo: true, orgTeamActive: false, permission: 'admin' }).reason,
    'org-team-membership'
  );
  for (const permission of ['read', 'none', 'triage', undefined]) {
    assert.equal(
      authorizeOnDemandE2E({ sameRepo: true, orgTeamActive: true, permission }).reason,
      'repo-permission'
    );
  }
  assert.equal(authorizeOnDemandE2E().reason, 'fork-pr');
});

test('evaluateOnDemandE2EInvocation separates grammar rejection from authorization rejection', () => {
  const invalid = evaluateOnDemandE2EInvocation({
    commentBody: '/e2e full',
    sameRepo: true,
    orgTeamActive: true,
    permission: 'write',
  });
  assert.equal(invalid.run, false);
  assert.equal(invalid.stage, 'parse');
  assert.equal(invalid.parsed.reason, 'unknown-command');
  assert.equal(invalid.auth, null);

  const unauthorized = evaluateOnDemandE2EInvocation({
    commentBody: '/e2e plan',
    sameRepo: false,
    orgTeamActive: true,
    permission: 'write',
  });
  assert.equal(unauthorized.run, false);
  assert.equal(unauthorized.stage, 'authorize');
  assert.equal(unauthorized.auth.reason, 'fork-pr');

  const allowed = evaluateOnDemandE2EInvocation({
    commentBody: '/e2e plan',
    sameRepo: true,
    orgTeamActive: true,
    permission: 'maintain',
  });
  assert.equal(allowed.run, true);
  assert.equal(allowed.stage, 'allowed');
  assert.equal(allowed.parsed.command, 'plan');
});

test('help output documents grammar, auth inputs, same-repo rule, and plan has no provider call', () => {
  const help = helpText();
  for (const expected of [
    '/e2e plan',
    '/e2e auto',
    '/e2e web',
    '/e2e management-web',
    '/e2e mobile',
    'Same-repo PR branch only',
    'active member of the configured Podverse org team or role',
    'admin, maintain, write',
    'Unauthorized comments are ignored or rejected without running jobs',
    'never executed as shell',
    '/e2e plan starts no stack, allocates no device, and calls no provider',
  ]) {
    assert.ok(help.includes(expected), `help missing: ${expected}`);
  }
});

test('CLI prints help, parses comments from text or file, and checks authorization', () => {
  const help = spawnSync(process.execPath, [SCRIPT_PATH, '--help'], { encoding: 'utf8' });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /\/e2e plan/);
  assert.match(help.stdout, /Same-repo PR branch only/);

  const parsed = spawnSync(process.execPath, [SCRIPT_PATH, 'parse', '--comment', '/e2e auto'], {
    encoding: 'utf8',
  });
  assert.equal(parsed.status, 0);
  assert.equal(JSON.parse(parsed.stdout).command, 'auto');

  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'on-demand-e2e-command-'));
  try {
    const commentFile = path.join(root, 'comment.txt');
    fs.writeFileSync(commentFile, '/e2e plan\n');
    const fromFile = spawnSync(
      process.execPath,
      [SCRIPT_PATH, 'parse', '--comment-file', commentFile],
      { encoding: 'utf8' }
    );
    assert.equal(fromFile.status, 0);
    assert.equal(JSON.parse(fromFile.stdout).command, 'plan');

    const invalid = spawnSync(
      process.execPath,
      [SCRIPT_PATH, 'parse', '--comment', '/e2e web ../escape.spec.ts'],
      { encoding: 'utf8' }
    );
    assert.equal(invalid.status, 1);
    assert.equal(JSON.parse(invalid.stdout).reason, 'invalid-selector');

    const allowed = spawnSync(
      process.execPath,
      [
        SCRIPT_PATH,
        'authorize',
        '--same-repo',
        'true',
        '--org-team-active',
        'true',
        '--permission',
        'write',
        '--actor',
        'operator',
      ],
      { encoding: 'utf8' }
    );
    assert.equal(allowed.status, 0);
    const allowedJson = JSON.parse(allowed.stdout);
    assert.equal(allowedJson.allowed, true);
    assert.equal(allowedJson.actor, 'operator');

    const denied = spawnSync(
      process.execPath,
      [
        SCRIPT_PATH,
        'authorize',
        '--same-repo',
        'false',
        '--org-team-active',
        'true',
        '--permission',
        'admin',
      ],
      { encoding: 'utf8' }
    );
    assert.equal(denied.status, 1);
    assert.equal(JSON.parse(denied.stdout).reason, 'fork-pr');

    const marker = path.join(root, 'should-not-exist');
    const unsafe = spawnSync(
      process.execPath,
      [SCRIPT_PATH, 'parse', '--comment', `/e2e plan $(touch ${marker})`],
      { encoding: 'utf8' }
    );
    assert.equal(unsafe.status, 1);
    assert.equal(fs.existsSync(marker), false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
