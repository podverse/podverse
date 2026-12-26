import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  buildReportResult,
  createPrDemoReport,
  deriveOutcome,
  renderDemoHtml,
  resolveSelectionDisplay,
} from './publish-on-demand-demo.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '../..');
const DEVICE_CLOUD_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'scripts/ci/device-cloud-manifest.json'), 'utf8')
);
const SECRET = 'ghp_abcdefghijklmnopqrstuvwxyz123456';
const TOKEN = 'publisher-secret-token';

function tempDir(t, prefix = 'publish-on-demand-demo-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function writeJson(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function baseContext() {
  return {
    schemaVersion: 1,
    ok: true,
    repository: 'podverse/podverse',
    selectorMode: 'auto',
    target: {
      kind: 'pr',
      prNumber: 77,
      headSha: 'a'.repeat(40),
      headRef: 'feature/demo',
      targetRef: 'refs/heads/feature/demo',
      baseRef: 'develop',
      baseSha: 'b'.repeat(40),
      sameRepo: true,
    },
    outcome: { kind: 'run', reason: 'selected', message: '' },
  };
}

function baseSelection() {
  return {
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
}

function baseSummary() {
  return {
    schemaVersion: 1,
    repo: 'podverse/podverse',
    status: 'failed',
    tier: 'full',
    startedAt: '2026-12-25T00:00:00.000Z',
    finishedAt: '2026-12-25T00:00:12.000Z',
    branch: 'feature/demo',
    sha: 'a'.repeat(40),
    suites: [
      {
        id: 'web',
        platform: 'linux',
        runner: 'github-actions',
        status: 'passed',
        counts: { total: 2, passed: 2, failed: 0, skipped: 0, quarantined: 0 },
        durationMs: 2000,
        reports: ['reports/web/playwright.json'],
      },
      {
        id: 'mobile-ios',
        platform: 'ios',
        runner: 'github-actions',
        status: 'failed',
        counts: { total: 1, passed: 0, failed: 1, skipped: 0, quarantined: 0 },
        durationMs: 10000,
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
        message: `Assertion failed with token=${SECRET}`,
        quarantined: false,
      },
    ],
  };
}

test('maps selected suites to manifest devices and local Playwright browsers', () => {
  const resolved = resolveSelectionDisplay({
    selection: baseSelection(),
    deviceCloudManifest: DEVICE_CLOUD_MANIFEST,
  });
  assert.deepEqual(
    resolved.map((entry) => [entry.suite, entry.suiteId, entry.device || entry.browser]),
    [
      ['web', 'web', 'Chromium (local Playwright)'],
      ['mobile', 'mobile-ios', 'iPhone 17 Pro-26'],
    ]
  );
});

test('derives run, plan, no-tests, needs-explicit, rejected, busy, and failed outcomes', () => {
  const summary = baseSummary();
  assert.equal(deriveOutcome({ selection: baseSelection(), summary }).kind, 'run');
  assert.equal(
    deriveOutcome({
      selection: { ...baseSelection(), command: 'plan' },
      context: { ...baseContext(), selectorMode: 'plan' },
    }).kind,
    'plan'
  );
  assert.equal(
    deriveOutcome({
      selection: { status: 'no-tests', reason: 'docs-only', suites: [] },
    }).kind,
    'no-tests'
  );
  assert.equal(
    deriveOutcome({
      selection: { status: 'needs-explicit', reason: 'unmapped-path', suites: [] },
    }).kind,
    'needs-explicit'
  );
  assert.equal(
    deriveOutcome({
      selection: { status: 'rejected', reason: 'unknown-command', suites: [] },
    }).kind,
    'rejected'
  );
  const busy = deriveOutcome({
    selection: { status: 'selected', suites: [] },
    busy: { busy: true, activeRuns: [{ id: '5', workflow: 'nightly-e2e.yml' }] },
  });
  assert.equal(busy.kind, 'busy');
  assert.equal(busy.activeRuns.length, 1);
  assert.equal(
    deriveOutcome({
      selection: baseSelection(),
      gateResult: 'failure',
    }).kind,
    'failed'
  );
  assert.notEqual(
    deriveOutcome({
      selection: baseSelection(),
      gateResult: 'skipped',
      runResult: 'success',
    }).reason,
    'busy-check-failed'
  );
  const failedRun = deriveOutcome({
    selection: baseSelection(),
    gateResult: 'success',
    runResult: 'failure',
    runErrorMessage: 'Missing cloud credential configuration: EXPO_TOKEN.',
  });
  assert.equal(failedRun.kind, 'failed');
  assert.match(failedRun.message, /Missing cloud credential configuration/);

  const result = buildReportResult({
    context: baseContext(),
    selection: baseSelection(),
    summary,
    repo: 'podverse/podverse',
    runId: '100',
    runUrl: 'https://github.com/podverse/podverse/actions/runs/100',
    deviceCloudManifest: DEVICE_CLOUD_MANIFEST,
  });
  assert.equal(result.status, 'failed');
  assert.deepEqual(result.counts, { total: 3, passed: 2, failed: 1, skipped: 0, quarantined: 0 });
  assert.equal(result.durationMs, 12000);
  assert.equal(result.devices[0], 'iPhone 17 Pro-26');
  assert.equal(result.browsers[0], 'Chromium (local Playwright)');
  assert.equal(
    result.links.artifacts,
    'https://github.com/podverse/podverse/actions/runs/100#artifacts'
  );
  assert.doesNotMatch(JSON.stringify(result), new RegExp(SECRET));

  const busyResult = buildReportResult({
    context: baseContext(),
    selection: baseSelection(),
    busy: {
      busy: true,
      activeRuns: [{ id: '8', workflow: 'nightly-e2e.yml', url: 'https://example.test/8' }],
    },
    repo: 'podverse/podverse',
    runUrl: 'https://github.com/podverse/podverse/actions/runs/100',
  });
  assert.equal(busyResult.status, 'skipped');
  assert.equal(busyResult.outcome.kind, 'busy');
  assert.equal(busyResult.counts, null);

  const failedResult = buildReportResult({
    context: baseContext(),
    selection: baseSelection(),
    gateResult: 'failure',
    repo: 'podverse/podverse',
  });
  assert.equal(failedResult.status, 'failed');
  assert.equal(failedResult.failures[0].suiteId, 'on-demand-e2e');
});

test('builds a sanitized demo bundle with copied screenshots/videos and artifact fallback', async (t) => {
  const dir = tempDir(t);
  const runDir = path.join(dir, 'run');
  fs.mkdirSync(path.join(runDir, 'raw/flows/00-hello-world'), { recursive: true });
  fs.mkdirSync(path.join(runDir, 'logs'), { recursive: true });
  fs.writeFileSync(path.join(runDir, 'raw/flows/00-hello-world/screenshot.png'), 'png-bytes');
  fs.writeFileSync(path.join(runDir, 'raw/flows/00-hello-world/video.mp4'), 'mp4-bytes');
  fs.writeFileSync(path.join(runDir, 'logs/debug.log'), 'hidden log');
  const outside = path.join(dir, 'outside.png');
  fs.writeFileSync(outside, 'outside');
  try {
    fs.symlinkSync(outside, path.join(runDir, 'raw/link.png'));
  } catch {
    // Symlink creation may be refused on some platforms; the test still validates copy behavior.
  }
  const contextFile = path.join(dir, 'context.json');
  const selectionFile = path.join(dir, 'selection.json');
  const summaryFile = path.join(dir, 'test-run-summary.json');
  const summaryMd = path.join(dir, 'test-run-summary.md');
  writeJson(contextFile, baseContext());
  writeJson(selectionFile, {
    ...baseSelection(),
    message: `<script>alert('x')</script> ${SECRET}`,
  });
  writeJson(summaryFile, baseSummary());
  fs.writeFileSync(summaryMd, `# Summary\n${SECRET}\n`, 'utf8');
  const outDir = path.join(dir, 'report');
  const result = await createPrDemoReport({
    contextFile,
    selectionFile,
    summaryFile,
    summaryMarkdownFile: summaryMd,
    runDir,
    outDir,
    deviceCloudManifestFile: path.join(REPO_ROOT, 'scripts/ci/device-cloud-manifest.json'),
    repo: 'podverse/podverse',
    prNumber: 77,
    runId: '200',
    runUrl: 'https://github.com/podverse/podverse/actions/runs/200',
    workflow: 'On-demand E2E',
    publisherUrl: '',
    publisherToken: '',
  });
  assert.equal(result.result.links.demoPublished, false);
  assert.equal(
    result.result.links.demo,
    'https://github.com/podverse/podverse/actions/runs/200#artifacts'
  );
  assert.equal(result.assets.length, 2);
  assert.deepEqual(result.assets.map((asset) => asset.kind).sort(), ['image', 'video']);
  const html = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
  assert.match(html, /&#39;x&#39;|&lt;script&gt;/);
  assert.doesNotMatch(html, /<script>alert/);
  assert.doesNotMatch(html, new RegExp(SECRET));
  assert.match(html, /assets\/asset-001-screenshot\.png/);
  assert.match(html, /assets\/asset-002-video\.mp4/);
  assert.equal(fs.existsSync(path.join(outDir, 'assets/asset-001-screenshot.png')), true);
  assert.equal(fs.existsSync(path.join(outDir, 'assets/asset-002-video.mp4')), true);
  assert.equal(fs.existsSync(path.join(outDir, 'assets/asset-003-debug.log')), false);
  const saved = JSON.parse(fs.readFileSync(path.join(outDir, 'result.json'), 'utf8'));
  assert.equal(saved.status, 'failed');
  assert.equal(saved.links.demoPublished, false);
  // The selection message is redacted and did not leak the secret.
  assert.doesNotMatch(JSON.stringify(saved), new RegExp(SECRET));
});

test('publishes the sanitized bundle when a short-lived publisher is configured', async (t) => {
  const dir = tempDir(t);
  const contextFile = path.join(dir, 'context.json');
  const selectionFile = path.join(dir, 'selection.json');
  const summaryFile = path.join(dir, 'test-run-summary.json');
  writeJson(contextFile, baseContext());
  writeJson(selectionFile, baseSelection());
  writeJson(summaryFile, baseSummary());
  const uploads = [];
  const fetchImpl = async (url, init) => {
    uploads.push({ url, init });
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ url: 'https://demo.example.test/pr/77/run/1' }),
    };
  };
  const result = await createPrDemoReport({
    contextFile,
    selectionFile,
    summaryFile,
    outDir: path.join(dir, 'report'),
    deviceCloudManifestFile: path.join(REPO_ROOT, 'scripts/ci/device-cloud-manifest.json'),
    repo: 'podverse/podverse',
    prNumber: 77,
    runId: '201',
    runUrl: 'https://github.com/podverse/podverse/actions/runs/201',
    publisherUrl: 'https://publisher.example.test/upload',
    publisherToken: TOKEN,
    fetchImpl,
  });
  assert.equal(uploads.length, 1);
  assert.equal(uploads[0].url, 'https://publisher.example.test/upload');
  assert.equal(uploads[0].init.headers.Authorization, `Bearer ${TOKEN}`);
  assert.equal(uploads[0].init.method, 'POST');
  assert.ok(uploads[0].init.body instanceof FormData);
  assert.equal(result.result.links.demoPublished, true);
  assert.equal(result.result.links.demo, 'https://demo.example.test/pr/77/run/1');
  assert.doesNotMatch(JSON.stringify(result.result), new RegExp(TOKEN));
  assert.doesNotMatch(
    fs.readFileSync(path.join(dir, 'report/index.html'), 'utf8'),
    new RegExp(TOKEN)
  );
});

test('falls back to Actions artifact links when the publisher fails', async (t) => {
  const dir = tempDir(t);
  const contextFile = path.join(dir, 'context.json');
  const selectionFile = path.join(dir, 'selection.json');
  const summaryFile = path.join(dir, 'test-run-summary.json');
  writeJson(contextFile, baseContext());
  writeJson(selectionFile, baseSelection());
  writeJson(summaryFile, baseSummary());
  const result = await createPrDemoReport({
    contextFile,
    selectionFile,
    summaryFile,
    outDir: path.join(dir, 'report'),
    deviceCloudManifestFile: path.join(REPO_ROOT, 'scripts/ci/device-cloud-manifest.json'),
    repo: 'podverse/podverse',
    prNumber: 77,
    runId: '202',
    runUrl: 'https://github.com/podverse/podverse/actions/runs/202',
    publisherUrl: 'https://publisher.example.test/upload',
    publisherToken: TOKEN,
    fetchImpl: async () => ({ ok: false, status: 503, text: async () => 'unavailable' }),
  });
  assert.equal(result.result.links.demoPublished, false);
  assert.equal(result.publish.reason, 'http-error');
  assert.equal(
    result.result.links.demo,
    'https://github.com/podverse/podverse/actions/runs/202#artifacts'
  );
  assert.doesNotMatch(JSON.stringify(result.result), new RegExp(TOKEN));
});

test('renders sanitized HTML for non-run outcomes and missing artifacts', () => {
  const html = renderDemoHtml(
    buildReportResult({
      context: baseContext(),
      selection: { status: 'no-tests', reason: 'docs-only', suites: [] },
      repo: 'podverse/podverse',
      runUrl: 'https://github.com/podverse/podverse/actions/runs/303',
    })
  );
  assert.match(html, /no-tests|no tests/i);
  assert.match(html, /docs-only/);
  assert.doesNotMatch(html, /<script/i);
  assert.match(html, /Content-Security-Policy/);
});
