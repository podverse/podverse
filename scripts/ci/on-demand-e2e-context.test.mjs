import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  fetchChangedFiles,
  parseSelectorInput,
  resolveOnDemandE2EContext,
  resolveTarget,
  validateTargetInputs,
} from './on-demand-e2e-context.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '../..');

function tempDir(t, prefix = 'on-demand-e2e-context-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function fakeFetch(routes) {
  const requests = [];
  const fetchImpl = async (url, init) => {
    requests.push({ url, init });
    for (const [suffix, response] of Object.entries(routes)) {
      if (url.endsWith(suffix)) {
        return typeof response === 'function' ? response(url, init) : jsonResponse(response);
      }
    }
    return jsonResponse({ message: 'Not Found' }, 404);
  };
  return { fetchImpl, requests };
}

test('parses plan, auto, and explicit selector input without shell execution', () => {
  assert.deepEqual(parseSelectorInput('  plan  '), { ok: true, mode: 'plan', tokens: ['plan'] });
  assert.deepEqual(parseSelectorInput('auto'), { ok: true, mode: 'auto', tokens: ['auto'] });
  assert.deepEqual(parseSelectorInput('web apps/web/e2e/smoke.spec.ts'), {
    ok: true,
    mode: 'explicit',
    tokens: ['web', 'apps/web/e2e/smoke.spec.ts'],
  });
  assert.deepEqual(parseSelectorInput('mobile ios hello-world api-health'), {
    ok: true,
    mode: 'explicit',
    tokens: ['mobile', 'ios', 'hello-world', 'api-health'],
  });

  for (const [input, reason] of [
    ['', 'empty-selector'],
    ['plan extra', 'unexpected-arguments'],
    ['full', 'unknown-command'],
    ['web', 'missing-selector'],
    ['web apps/web/e2e/smoke.spec.ts;rm', 'invalid-selector'],
    ['web ../apps/web/e2e/smoke.spec.ts', 'invalid-selector'],
    ['web --changed-files', 'invalid-selector'],
    ['mobile ios hello-world\nnext', 'unsafe-selector'],
    [`plan ${'a'.repeat(600)}`, 'selector-too-long'],
  ]) {
    const result = parseSelectorInput(input);
    assert.equal(result.ok, false, `expected rejection: ${JSON.stringify(input)}`);
    assert.equal(result.reason, reason);
  }
  assert.equal(parseSelectorInput(null).ok, false);
});

test('validates target inputs and rejects ambiguous, fork-unsafe, and non-branch refs', () => {
  assert.deepEqual(validateTargetInputs({ repo: 'podverse/podverse', pr: '123' }), {
    ok: true,
    repository: 'podverse/podverse',
    targetKind: 'pr',
    prNumber: 123,
  });
  assert.deepEqual(validateTargetInputs({ repo: 'podverse/podverse', ref: 'feature/foo' }), {
    ok: true,
    repository: 'podverse/podverse',
    targetKind: 'ref',
    branch: 'feature/foo',
  });
  assert.equal(validateTargetInputs({ repo: 'podverse/podverse' }).reason, 'missing-target');
  assert.equal(
    validateTargetInputs({ repo: 'podverse/podverse', pr: '1', ref: 'feature/foo' }).reason,
    'ambiguous-target'
  );
  assert.equal(validateTargetInputs({ repo: 'podverse/podverse', pr: '0' }).reason, 'invalid-pr');
  for (const ref of ['refs/tags/v1', 'refs/pull/1/head', 'a..b', 'bad branch', '../x', 'x.lock']) {
    assert.equal(
      validateTargetInputs({ repo: 'podverse/podverse', ref }).ok,
      false,
      `should reject ref ${ref}`
    );
  }
  assert.equal(
    validateTargetInputs({ repo: 'podverse/podverse', ref: 'refs/heads/develop' }).branch,
    'develop'
  );
});

test('resolves a same-repo PR head and base from the API and rejects forks', async () => {
  const pr = {
    number: 42,
    head: { sha: 'a'.repeat(40), ref: 'feature/demo', repo: { full_name: 'podverse/podverse' } },
    base: { sha: 'b'.repeat(40), ref: 'develop', repo: { full_name: 'podverse/podverse' } },
  };
  const { fetchImpl, requests } = fakeFetch({
    '/repos/podverse/podverse/pulls/42': pr,
  });
  const target = await resolveTarget({
    repo: 'podverse/podverse',
    pr: '42',
    token: 'fixture',
    fetchImpl,
  });
  assert.equal(target.ok, true);
  assert.equal(target.targetKind, 'pr');
  assert.equal(target.headSha, 'a'.repeat(40));
  assert.equal(target.baseSha, 'b'.repeat(40));
  assert.equal(target.headRef, 'feature/demo');
  assert.equal(target.baseRef, 'develop');
  assert.equal(target.sameRepo, true);
  assert.equal(requests[0].init.headers.Authorization, 'Bearer fixture');

  const forkFetch = fakeFetch({
    '/repos/podverse/podverse/pulls/42': {
      ...pr,
      head: { ...pr.head, repo: { full_name: 'attacker/podverse' } },
    },
  }).fetchImpl;
  const fork = await resolveTarget({
    repo: 'podverse/podverse',
    pr: '42',
    token: 'fixture',
    fetchImpl: forkFetch,
  });
  assert.equal(fork.ok, false);
  assert.equal(fork.reason, 'fork-pr');
  assert.match(fork.message, /same-repo/);
});

test('resolves a same-repo branch ref and rejects unknown refs', async () => {
  const { fetchImpl } = fakeFetch({
    '/git/ref/heads/feature/demo': {
      ref: 'refs/heads/feature/demo',
      object: { sha: 'c'.repeat(40), type: 'commit' },
    },
    '/git/ref/heads/develop': {
      ref: 'refs/heads/develop',
      object: { sha: 'd'.repeat(40), type: 'commit' },
    },
  });
  const target = await resolveTarget({
    repo: 'podverse/podverse',
    ref: 'feature/demo',
    defaultBranch: 'develop',
    token: 'fixture',
    fetchImpl,
  });
  assert.equal(target.ok, true);
  assert.equal(target.targetKind, 'ref');
  assert.equal(target.headSha, 'c'.repeat(40));
  assert.equal(target.baseSha, 'd'.repeat(40));
  assert.equal(target.baseRef, 'develop');

  const unknown = await resolveTarget({
    repo: 'podverse/podverse',
    ref: 'feature/missing',
    token: 'fixture',
    fetchImpl,
  });
  assert.equal(unknown.ok, false);
  assert.equal(unknown.reason, 'unknown-ref');
});

test('fetches PR changed files with pagination and ref comparisons', async () => {
  const pages = [];
  const prFetch = async (url) => {
    pages.push(url);
    if (url.endsWith('page=1')) {
      return jsonResponse(
        Array.from({ length: 100 }, (_, index) => ({ filename: `apps/web/src/a/${index}.ts` }))
      );
    }
    return jsonResponse([{ filename: 'docs/testing/ON-DEMAND-E2E.md' }]);
  };
  const files = await fetchChangedFiles({
    repo: 'podverse/podverse',
    target: {
      ok: true,
      targetKind: 'pr',
      prNumber: 7,
      headSha: 'a'.repeat(40),
      baseSha: 'b'.repeat(40),
    },
    token: 'fixture',
    fetchImpl: prFetch,
  });
  assert.equal(files.length, 101);
  assert.equal(pages.length, 2);
  assert.equal(files.includes('docs/testing/ON-DEMAND-E2E.md'), true);

  const refRows = await fetchChangedFiles({
    repo: 'podverse/podverse',
    target: {
      ok: true,
      targetKind: 'ref',
      headSha: 'a'.repeat(40),
      baseSha: 'b'.repeat(40),
    },
    token: 'fixture',
    fetchImpl: async () => jsonResponse({ files: [{ filename: 'apps/web/e2e/smoke.spec.ts' }] }),
  });
  assert.deepEqual(refRows, ['apps/web/e2e/smoke.spec.ts']);

  await assert.rejects(
    () =>
      fetchChangedFiles({
        repo: 'podverse/podverse',
        target: {
          ok: true,
          targetKind: 'ref',
          headSha: 'a'.repeat(40),
          baseSha: 'b'.repeat(40),
        },
        token: 'fixture',
        fetchImpl: async () =>
          jsonResponse({
            files: Array.from({ length: 300 }, (_, index) => ({ filename: `f${index}` })),
          }),
      }),
    /300 or more/
  );
});

test('resolves context, writes selector artifacts, and emits GitHub outputs', async (t) => {
  const outputDir = tempDir(t);
  const selection = {
    schemaVersion: 1,
    command: 'auto',
    status: 'selected',
    suites: [
      { suite: 'web', platform: null, selectors: ['apps/web/e2e/smoke.spec.ts'] },
      { suite: 'mobile', platform: 'ios', selectors: ['hello-world'] },
    ],
    matchedAreas: ['api-backend'],
    tags: ['smoke'],
  };
  let selectorCall = null;
  const { fetchImpl } = fakeFetch({
    '/repos/podverse/podverse/pulls/42': {
      number: 42,
      head: { sha: 'a'.repeat(40), ref: 'feature/demo', repo: { full_name: 'podverse/podverse' } },
      base: { sha: 'b'.repeat(40), ref: 'develop', repo: { full_name: 'podverse/podverse' } },
    },
    '/repos/podverse/podverse/pulls/42/files?per_page=100&page=1': [
      { filename: 'apps/web/src/components/Browse/x.tsx' },
    ],
  });
  const result = await resolveOnDemandE2EContext({
    repo: 'podverse/podverse',
    pr: '42',
    selector: 'auto',
    token: 'fixture',
    root: REPO_ROOT,
    outputDir,
    fetchImpl,
    runSelector: (args) => {
      selectorCall = args;
      return { status: 0, stdout: JSON.stringify(selection), stderr: '' };
    },
  });
  assert.equal(result.exitCode, 0);
  assert.equal(result.outputs.context_ok, 'true');
  assert.equal(result.outputs.same_repo, 'true');
  assert.equal(result.outputs.pr_number, '42');
  assert.equal(result.outputs.should_run, 'true');
  assert.equal(result.outputs.run_web, 'true');
  assert.equal(result.outputs.run_mobile, 'true');
  assert.equal(result.outputs.target_key, 'on-demand-42');
  assert.equal(selectorCall.selector.mode, 'auto');
  assert.equal(selectorCall.root, REPO_ROOT);
  assert.equal(fs.existsSync(path.join(outputDir, 'context.json')), true);
  assert.equal(fs.existsSync(path.join(outputDir, 'selection.json')), true);
  assert.equal(fs.existsSync(path.join(outputDir, 'outcome.json')), true);
  assert.equal(
    fs.readFileSync(path.join(outputDir, 'changed-files.txt'), 'utf8').trim(),
    'apps/web/src/components/Browse/x.tsx'
  );
  assert.equal(fs.existsSync(path.join(outputDir, 'selection.md')), true);

  // Explicit selection does not need changed-file lookup.
  let explicitFetches = 0;
  const explicit = await resolveOnDemandE2EContext({
    repo: 'podverse/podverse',
    pr: '42',
    selector: 'mobile ios hello-world',
    token: 'fixture',
    root: REPO_ROOT,
    outputDir: tempDir(t),
    fetchImpl: async (url) => {
      if (url.includes('/files')) explicitFetches += 1;
      return jsonResponse({
        number: 42,
        head: {
          sha: 'a'.repeat(40),
          ref: 'feature/demo',
          repo: { full_name: 'podverse/podverse' },
        },
        base: { sha: 'b'.repeat(40), ref: 'develop', repo: { full_name: 'podverse/podverse' } },
      });
    },
    runSelector: () => ({
      status: 0,
      stdout: JSON.stringify({
        schemaVersion: 1,
        command: 'explicit',
        status: 'selected',
        suites: [{ suite: 'mobile', platform: 'ios', selectors: ['hello-world'] }],
      }),
      stderr: '',
    }),
  });
  assert.equal(explicit.outputs.should_run, 'true');
  assert.equal(explicit.outputs.run_web, 'false');
  assert.equal(explicit.outputs.run_mobile, 'true');
  assert.equal(explicitFetches, 0);
});

test('plan and no-tests selections resolve without running, and plan uses no provider', async (t) => {
  const outputDir = tempDir(t);
  const { fetchImpl } = fakeFetch({
    '/repos/podverse/podverse/pulls/5': {
      number: 5,
      head: { sha: 'a'.repeat(40), ref: 'docs/demo', repo: { full_name: 'podverse/podverse' } },
      base: { sha: 'b'.repeat(40), ref: 'develop', repo: { full_name: 'podverse/podverse' } },
    },
    '/repos/podverse/podverse/pulls/5/files?per_page=100&page=1': [
      { filename: 'docs/testing/ON-DEMAND-E2E.md' },
    ],
  });
  const plan = await resolveOnDemandE2EContext({
    repo: 'podverse/podverse',
    pr: '5',
    selector: 'plan',
    token: 'fixture',
    root: REPO_ROOT,
    outputDir,
    fetchImpl,
    runSelector: () => ({
      status: 0,
      stdout: JSON.stringify({
        schemaVersion: 1,
        command: 'plan',
        status: 'no-tests',
        reason: 'docs-only',
        suites: [],
      }),
      stderr: '',
    }),
  });
  assert.equal(plan.outputs.should_run, 'false');
  assert.equal(plan.outputs.plan_only, 'true');
  assert.equal(plan.outputs.selection_status, 'no-tests');
  assert.equal(plan.outputs.selection_reason, 'docs-only');
});

test('rejects invalid selector and failing context without running jobs', async (t) => {
  const outputDir = tempDir(t);
  const { fetchImpl } = fakeFetch({
    '/repos/podverse/podverse/pulls/9': {
      number: 9,
      head: { sha: 'a'.repeat(40), ref: 'feature/demo', repo: { full_name: 'podverse/podverse' } },
      base: { sha: 'b'.repeat(40), ref: 'develop', repo: { full_name: 'podverse/podverse' } },
    },
  });
  const rejectedSelector = await resolveOnDemandE2EContext({
    repo: 'podverse/podverse',
    pr: '9',
    selector: 'full',
    token: 'fixture',
    root: REPO_ROOT,
    outputDir,
    fetchImpl,
  });
  assert.equal(rejectedSelector.exitCode, 0);
  assert.equal(rejectedSelector.outputs.context_ok, 'true');
  assert.equal(rejectedSelector.outputs.selection_status, 'rejected');
  assert.equal(rejectedSelector.outputs.should_run, 'false');
  assert.equal(rejectedSelector.outputs.run_mobile, 'false');

  const fork = await resolveOnDemandE2EContext({
    repo: 'podverse/podverse',
    pr: '9',
    selector: 'plan',
    token: 'fixture',
    root: REPO_ROOT,
    outputDir: tempDir(t),
    fetchImpl: async () =>
      jsonResponse({
        number: 9,
        head: { sha: 'a'.repeat(40), ref: 'feature/demo', repo: { full_name: 'fork/podverse' } },
        base: { sha: 'b'.repeat(40), ref: 'develop', repo: { full_name: 'podverse/podverse' } },
      }),
  });
  assert.equal(fork.exitCode, 1);
  assert.equal(fork.outputs.context_ok, 'false');
  assert.equal(fork.outputs.should_run, 'false');
  assert.equal(fork.context.reason, 'fork-pr');

  const missingTarget = await resolveOnDemandE2EContext({
    repo: 'podverse/podverse',
    selector: 'plan',
    token: 'fixture',
    root: REPO_ROOT,
  });
  assert.equal(missingTarget.exitCode, 1);
  assert.equal(missingTarget.context.reason, 'missing-target');
});

test('invokes the real 08a selector CLI for explicit web and mobile tokens', async (t) => {
  const { fetchImpl } = fakeFetch({
    '/repos/podverse/podverse/pulls/4': {
      number: 4,
      head: { sha: 'a'.repeat(40), ref: 'feature/demo', repo: { full_name: 'podverse/podverse' } },
      base: { sha: 'b'.repeat(40), ref: 'develop', repo: { full_name: 'podverse/podverse' } },
    },
  });
  const web = await resolveOnDemandE2EContext({
    repo: 'podverse/podverse',
    pr: '4',
    selector: 'web apps/web/e2e/smoke.spec.ts',
    token: 'fixture',
    root: REPO_ROOT,
    outputDir: tempDir(t),
    fetchImpl,
  });
  assert.equal(web.outputs.selection_status, 'selected');
  assert.equal(web.outputs.should_run, 'true');
  assert.equal(web.outputs.run_web, 'true');
  assert.equal(web.outputs.run_mobile, 'false');
  assert.deepEqual(web.selection.suites, [
    { suite: 'web', platform: null, selectors: ['apps/web/e2e/smoke.spec.ts'] },
  ]);

  const mobile = await resolveOnDemandE2EContext({
    repo: 'podverse/podverse',
    pr: '4',
    selector: 'mobile ios hello-world',
    token: 'fixture',
    root: REPO_ROOT,
    outputDir: tempDir(t),
    fetchImpl,
  });
  assert.equal(mobile.outputs.selection_status, 'selected');
  assert.equal(mobile.outputs.should_run, 'true');
  assert.equal(mobile.outputs.run_web, 'false');
  assert.equal(mobile.outputs.run_mobile, 'true');
  assert.deepEqual(mobile.selection.suites, [
    { suite: 'mobile', platform: 'ios', selectors: ['hello-world'] },
  ]);
});

test('reports selector CLI failures as rejected without throwing', async (t) => {
  const { fetchImpl } = fakeFetch({
    '/repos/podverse/podverse/pulls/3': {
      number: 3,
      head: { sha: 'a'.repeat(40), ref: 'feature/demo', repo: { full_name: 'podverse/podverse' } },
      base: { sha: 'b'.repeat(40), ref: 'develop', repo: { full_name: 'podverse/podverse' } },
    },
  });
  const result = await resolveOnDemandE2EContext({
    repo: 'podverse/podverse',
    pr: '3',
    selector: 'web apps/web/e2e/smoke.spec.ts',
    token: 'fixture',
    root: REPO_ROOT,
    outputDir: tempDir(t),
    fetchImpl,
    runSelector: () => ({
      status: 1,
      stdout: '{"status":"rejected","reason":"bad","message":"no"}',
      stderr: '',
    }),
  });
  assert.equal(result.exitCode, 0);
  assert.equal(result.outputs.selection_status, 'rejected');
  assert.equal(result.outputs.should_run, 'false');
  assert.equal(result.selection.reason, 'bad');
});
