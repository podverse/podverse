import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  buildCommentBody,
  postStickyComment,
  PrE2ECommentError,
  STICKY_MARKER,
} from './pr-e2e-comment.mjs';

const REPO = 'podverse/podverse';
const HEAD_SHA = 'a'.repeat(40);
const OTHER_SHA = 'b'.repeat(40);
const TOKEN = 'fixture-token-value';

function makeResponse(payload, status = 200) {
  const bodyText = payload === undefined ? '' : JSON.stringify(payload);
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => bodyText,
  };
}

function makeResult(overrides = {}) {
  return {
    schemaVersion: 1,
    repo: REPO,
    workflow: 'Manual PR/branch E2E',
    runId: '12345',
    runUrl: 'https://github.com/podverse/podverse/actions/runs/12345',
    target: {
      kind: 'pr',
      prNumber: 99,
      sha: HEAD_SHA,
      branch: 'feature/demo',
      ref: 'refs/heads/feature/demo',
      baseRef: 'develop',
      baseSha: OTHER_SHA,
    },
    selector: { mode: 'auto', status: 'selected', reason: '' },
    selection: {
      schemaVersion: 1,
      command: 'auto',
      status: 'selected',
      suites: [
        { suite: 'web', platform: null, selectors: ['apps/web/e2e/smoke.spec.ts'] },
        {
          suite: 'mobile',
          platform: 'ios',
          selectors: ['hello-world'],
        },
      ],
    },
    resolvedSuites: [
      {
        suite: 'web',
        suiteId: 'web',
        platform: null,
        selectors: ['apps/web/e2e/smoke.spec.ts'],
        runner: 'local-playwright',
        browser: 'Chromium (local Playwright)',
      },
      {
        suite: 'mobile',
        suiteId: 'mobile-ios',
        platform: 'ios',
        selectors: ['hello-world'],
        runner: 'device-cloud',
        device: 'iPhone 17 Pro-26',
        deviceRef: 'ios-standard',
      },
    ],
    outcome: { kind: 'run', reason: 'selected', message: '' },
    status: 'failed',
    counts: { total: 3, passed: 2, failed: 1, skipped: 0, quarantined: 0 },
    durationMs: 65000,
    suites: [
      {
        id: 'web',
        platform: 'linux',
        runner: 'github-actions',
        status: 'passed',
        counts: { total: 2, passed: 2, failed: 0, skipped: 0, quarantined: 0 },
        reports: ['reports/web/playwright.json'],
      },
      {
        id: 'mobile-ios',
        platform: 'ios',
        runner: 'github-actions',
        status: 'failed',
        counts: { total: 1, passed: 0, failed: 1, skipped: 0, quarantined: 0 },
        reports: ['reports/mobile/failures.json'],
      },
    ],
    failures: [
      {
        fingerprint: 'test-failure/mobile-ios/hello-world/abc123',
        suiteId: 'mobile-ios',
        platform: 'ios',
        testName: 'hello-world',
        file: 'apps/mobile/e2e/hello-world.yaml',
        errorType: 'assertion',
        message: `Assertion failed with token=${TOKEN} and ghp_${'a'.repeat(24)}`,
        quarantined: false,
      },
    ],
    links: {
      run: 'https://github.com/podverse/podverse/actions/runs/12345',
      artifacts: 'https://github.com/podverse/podverse/actions/runs/12345#artifacts',
      demo: 'https://github.com/podverse/podverse/actions/runs/12345#artifacts',
      demoPublished: false,
    },
    stale: false,
    currentHeadSha: null,
    ...overrides,
  };
}

test('builds one sticky comment with selection, devices, counts, failures, and fallback links', () => {
  const result = makeResult();
  const body = buildCommentBody(result);
  assert.ok(body.startsWith(STICKY_MARKER));
  assert.match(body, /## Manual PR\/branch E2E — failed/);
  assert.match(body, /feature\/demo/);
  assert.match(body, /iPhone 17 Pro-26/);
  assert.match(body, /Chromium \(local Playwright\)/);
  assert.match(body, /3 total · 2 passed · 1 failed/);
  assert.match(body, /1m 5s/);
  assert.match(body, /hello-world/);
  assert.match(body, /apps\/mobile\/e2e\/hello-world\.yaml/);
  assert.match(body, /Actions artifact bundle/);
  assert.match(body, /demo publisher not configured/);
  assert.match(body, /Actions artifacts/);
  assert.doesNotMatch(body, new RegExp(TOKEN));
  assert.doesNotMatch(body, /ghp_/);
  assert.match(body, /\[REDACTED\]/);

  const summary = buildCommentBody(result, { includeMarker: false });
  assert.equal(summary.startsWith(STICKY_MARKER), false);
});

test('marks a stale result when the PR head changed', () => {
  const body = buildCommentBody(
    makeResult({
      stale: true,
      currentHeadSha: OTHER_SHA,
    })
  );
  assert.match(body, /Stale result/);
  assert.match(body, /moved from/);
  assert.ok(body.includes(HEAD_SHA));
  assert.ok(body.includes(OTHER_SHA));
});

test('renders plan, no-tests, needs-explicit, rejected, and busy outcomes without raw logs', () => {
  const plan = buildCommentBody(
    makeResult({
      status: 'plan',
      selector: { mode: 'plan', status: 'selected', reason: '' },
      outcome: { kind: 'plan', reason: 'plan', message: '' },
      counts: null,
      suites: [],
      failures: [],
      selection: {
        schemaVersion: 1,
        command: 'plan',
        status: 'selected',
        suites: [{ suite: 'web', platform: null, selectors: ['apps/web/e2e/smoke.spec.ts'] }],
      },
      resolvedSuites: [
        {
          suite: 'web',
          suiteId: 'web',
          platform: null,
          selectors: ['apps/web/e2e/smoke.spec.ts'],
          runner: 'local-playwright',
          browser: 'Chromium (local Playwright)',
        },
      ],
    })
  );
  assert.match(plan, /## Manual PR\/branch E2E — plan/);
  assert.match(plan, /`plan` → `selected`/);

  const noTests = buildCommentBody(
    makeResult({
      status: 'no-tests',
      outcome: { kind: 'no-tests', reason: 'docs-only', message: '' },
      counts: null,
      suites: [],
      failures: [],
      selector: { mode: 'auto', status: 'no-tests', reason: 'docs-only' },
      selection: {
        schemaVersion: 1,
        command: 'auto',
        status: 'no-tests',
        reason: 'docs-only',
        suites: [],
      },
      resolvedSuites: [],
    })
  );
  assert.match(noTests, /## Manual PR\/branch E2E — no tests/);
  assert.match(noTests, /docs-only/);

  const needsExplicit = buildCommentBody(
    makeResult({
      status: 'needs-explicit',
      outcome: { kind: 'needs-explicit', reason: 'unmapped-path', message: 'Pick a selector' },
      counts: null,
      suites: [],
      failures: [],
      selection: {
        schemaVersion: 1,
        command: 'auto',
        status: 'needs-explicit',
        reason: 'unmapped-path',
        message: 'Pick a selector',
        candidates: [{ suite: 'web', platform: null, selectors: ['apps/web/e2e/smoke.spec.ts'] }],
      },
      resolvedSuites: [],
    })
  );
  assert.match(needsExplicit, /needs explicit selector/);
  assert.match(needsExplicit, /Pick a selector/);
  assert.match(needsExplicit, /Candidates \(not executed\)/);
  assert.match(needsExplicit, /apps\/web\/e2e\/smoke\.spec\.ts/);

  const rejected = buildCommentBody(
    makeResult({
      status: 'rejected',
      outcome: { kind: 'rejected', reason: 'unknown-command', message: 'Use plan or auto.' },
      counts: null,
      suites: [],
      failures: [],
      resolvedSuites: [],
    })
  );
  assert.match(rejected, /## Manual PR\/branch E2E — rejected/);

  const busy = buildCommentBody(
    makeResult({
      status: 'skipped',
      outcome: {
        kind: 'busy',
        reason: 'cloud-busy',
        message: 'Another CI cloud E2E run was active.',
        activeRuns: [
          {
            id: '555',
            workflow: 'nightly-e2e.yml',
            url: 'https://github.com/podverse/podverse/actions/runs/555',
            headBranch: 'develop',
          },
        ],
      },
      counts: null,
      suites: [],
      failures: [],
      resolvedSuites: [],
    })
  );
  assert.match(busy, /skipped \(cloud busy\)/);
  assert.match(busy, /nightly-e2e\.yml/);
  assert.match(busy, /actions\/runs\/555/);
});

test('posts a sticky comment when none exists and updates the existing bot comment', async () => {
  let nextId = 501;
  const requests = [];
  const comments = [];
  const fetchImpl = async (url, init) => {
    requests.push({ url, init });
    if (url.endsWith('/pulls/99')) {
      return makeResponse({ head: { sha: HEAD_SHA } });
    }
    if (url.includes('/issues/99/comments?per_page=100&page=1')) {
      return makeResponse(comments);
    }
    if (url.endsWith('/issues/99/comments') && init.method === 'POST') {
      const payload = JSON.parse(init.body);
      const created = {
        id: nextId++,
        body: payload.body,
        html_url: 'https://example.test/comment/1',
      };
      comments.push(created);
      return makeResponse(created);
    }
    if (url.includes('/issues/comments/') && init.method === 'PATCH') {
      const id = Number(url.split('/').pop());
      const payload = JSON.parse(init.body);
      const found = comments.find((comment) => comment.id === id);
      found.body = payload.body;
      return makeResponse(found);
    }
    return makeResponse({ message: 'Not Found' }, 404);
  };

  const first = await postStickyComment({
    repo: REPO,
    prNumber: 99,
    token: TOKEN,
    result: makeResult(),
    fetchImpl,
  });
  assert.equal(first.action, 'created');
  assert.equal(first.stale, false);
  assert.equal(requests[0].init.headers.Authorization, `Bearer ${TOKEN}`);
  const postRequest = requests.find((request) => request.init.method === 'POST');
  assert.equal(JSON.parse(postRequest.init.body).body, first.body);

  // Existing non-bot marker comments must not be updated by the sticky upsert.
  comments.length = 0;
  comments.push({
    id: 800,
    body: `${STICKY_MARKER}\nforged`,
    user: { login: 'actor' },
  });
  comments.push({
    id: 801,
    body: `${STICKY_MARKER}\nexisting bot comment`,
    user: { login: 'github-actions[bot]' },
  });
  const second = await postStickyComment({
    repo: REPO,
    prNumber: 99,
    token: TOKEN,
    result: makeResult({ runId: '12346' }),
    fetchImpl,
  });
  assert.equal(second.action, 'updated');
  assert.equal(second.id, 801);
  assert.ok(second.body.includes(STICKY_MARKER));
});

test('detects a moved PR head and marks the posted comment stale', async () => {
  const requests = [];
  const fetchImpl = async (url, init) => {
    requests.push({ url, init });
    if (url.endsWith('/pulls/99')) return makeResponse({ head: { sha: OTHER_SHA } });
    if (url.includes('/issues/99/comments?')) return makeResponse([]);
    if (url.endsWith('/issues/99/comments') && init.method === 'POST') {
      return makeResponse({
        id: 777,
        body: JSON.parse(init.body).body,
        html_url: 'https://example.test/comment/777',
      });
    }
    return makeResponse({}, 404);
  };
  const posted = await postStickyComment({
    repo: REPO,
    prNumber: 99,
    token: TOKEN,
    result: makeResult({ target: { ...makeResult().target, sha: HEAD_SHA } }),
    fetchImpl,
  });
  assert.equal(posted.stale, true);
  assert.equal(posted.currentHeadSha, OTHER_SHA);
  assert.match(posted.body, /Stale result/);
  assert.ok(posted.body.includes(HEAD_SHA));
  assert.ok(posted.body.includes(OTHER_SHA));
});

test('validates sticky comment inputs and surfaces safe API errors', async () => {
  await assert.rejects(
    () => postStickyComment({ repo: 'bad', prNumber: 1, token: TOKEN, result: makeResult() }),
    PrE2ECommentError
  );
  await assert.rejects(
    () => postStickyComment({ repo: REPO, prNumber: 0, token: TOKEN, result: makeResult() }),
    /positive PR number/
  );
  await assert.rejects(
    () => postStickyComment({ repo: REPO, prNumber: 1, token: '', result: makeResult() }),
    /token/
  );
  await assert.rejects(
    () =>
      postStickyComment({
        repo: REPO,
        prNumber: 1,
        token: TOKEN,
        result: makeResult(),
        fetchImpl: async () => makeResponse({ message: 'forbidden' }, 403),
      }),
    /HTTP 403/
  );
});
