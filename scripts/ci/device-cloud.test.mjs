import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  buildFailuresDocument,
  createNormalizedRunResult,
  DeviceCloudError,
  discoverMobileFlows,
  downloadFlowArtifacts,
  evaluateCloudBusy,
  fetchActiveCloudWorkflowRuns,
  fetchDeviceCloudArtifacts,
  loadDeviceCloudManifest,
  mobileShardJobName,
  parseShardSpec,
  parseTimeoutEnvFile,
  parseTimeoutOverrides,
  pollBuild,
  prepareMobileSuite,
  resolveBrowserTarget,
  resolveMobileE2eApiBaseUrl,
  resolveMobileTarget,
  runCli,
  runDeviceCloud,
  selectShard,
  validateDeviceCloudManifest,
  validateFlowSelection,
  validateSpecSelection,
  waitForProviderAvailability,
  writeDeviceCloudOutputs,
} from './device-cloud.mjs';
import {
  evaluateAppCache,
  evaluateInternalBuildGate,
  selectEasBuildForFingerprint,
} from './mobile-internal-build.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '../..');
const MANIFEST_PATH = path.join(REPO_ROOT, 'scripts/ci/device-cloud-manifest.json');
const MANIFEST = loadDeviceCloudManifest(MANIFEST_PATH);

function tempDir(t, prefix = 'device-cloud-test-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function cloneManifest() {
  return JSON.parse(JSON.stringify(MANIFEST));
}

test('manifest validates provider capabilities, devices, suites, and caps', () => {
  assert.equal(validateDeviceCloudManifest(cloneManifest()).schemaVersion, 1);
  const unknownDeviceProvider = cloneManifest();
  unknownDeviceProvider.devices['ios-standard'].provider = 'missing';
  assert.throws(
    () => validateDeviceCloudManifest(unknownDeviceProvider),
    /references unknown provider/
  );

  const badCap = cloneManifest();
  badCap.caps.mobileFlowsPerPlatform = 0;
  assert.throws(() => validateDeviceCloudManifest(badCap), /positive integer/);

  const badPlatform = cloneManifest();
  badPlatform.devices['ios-standard'].platform = 'windows';
  assert.throws(() => validateDeviceCloudManifest(badPlatform), /platform must be ios or android/);

  const badAdapter = cloneManifest();
  badAdapter.providers.browserstack.adapter = '';
  assert.throws(() => validateDeviceCloudManifest(badAdapter), /adapter/);
});

test('resolves standard mobile devices and browser targets from the manifest', () => {
  const ios = resolveMobileTarget(MANIFEST, { platform: 'ios' });
  assert.equal(ios.provider, 'browserstack');
  assert.equal(ios.deviceRef, 'ios-standard');
  assert.equal(ios.device, 'iPhone 17 Pro-26');
  assert.equal(ios.providerEntry.tunnelHost, 'bs-local.com');

  const android = resolveMobileTarget(MANIFEST, { platform: 'android' });
  assert.equal(android.deviceRef, 'android-standard');
  assert.equal(android.device, 'Google Pixel 10 Pro-16.0');

  assert.throws(() => resolveMobileTarget(MANIFEST, { platform: 'windows' }), DeviceCloudError);
  assert.throws(
    () => resolveMobileTarget(MANIFEST, { platform: 'ios', deviceRef: 'android-standard' }),
    /for platform android/
  );

  const web = resolveBrowserTarget(MANIFEST, { suite: 'web' });
  assert.equal(web.browserRef, 'chromium-desktop');
  assert.equal(web.provider, 'browserstack');
  assert.equal(web.capabilities.sessionType, 'automate');
});

test('discovers and validates mobile flow selections and enforce caps', () => {
  const all = discoverMobileFlows({ root: REPO_ROOT, manifest: MANIFEST });
  assert.ok(all.includes('hello-world.yaml'));
  assert.equal(all.includes('tablet.yaml'), false);
  assert.equal(all.includes('perf-scroll.yaml'), false);

  assert.deepEqual(
    validateFlowSelection({
      flows: ['hello-world', 'opml-journey.yaml', 'hello-world.yaml'],
      root: REPO_ROOT,
      manifest: MANIFEST,
      enforceCaps: true,
    }),
    ['hello-world.yaml', 'opml-journey.yaml']
  );
  assert.throws(
    () =>
      validateFlowSelection({
        flows: ['../hello-world'],
        root: REPO_ROOT,
        manifest: MANIFEST,
      }),
    /top-level flow id/
  );
  assert.throws(
    () =>
      validateFlowSelection({
        flows: ['tablet'],
        root: REPO_ROOT,
        manifest: MANIFEST,
      }),
    /excluded/
  );
  assert.throws(
    () =>
      validateFlowSelection({
        flows: ['does-not-exist'],
        root: REPO_ROOT,
        manifest: MANIFEST,
      }),
    /does not exist/
  );
  const overCap = all.slice(0, MANIFEST.caps.mobileFlowsPerPlatform + 1);
  assert.throws(
    () =>
      validateFlowSelection({
        flows: overCap,
        root: REPO_ROOT,
        manifest: MANIFEST,
        enforceCaps: true,
      }),
    /cap is/
  );
});

test('parses and applies disjoint balanced mobile shards', () => {
  assert.deepEqual(parseShardSpec('1/2'), { index: 1, total: 2 });
  assert.deepEqual(parseShardSpec('2/2'), { index: 2, total: 2 });
  assert.equal(parseShardSpec(undefined), null);
  assert.throws(() => parseShardSpec('0/2'), /positive integers/);
  assert.throws(() => parseShardSpec('3/2'), /exceeds total/);
  assert.throws(() => parseShardSpec('one/two'), /positive integers/);

  const flows = ['a.yaml', 'b.yaml', 'c.yaml', 'd.yaml', 'e.yaml'];
  const one = selectShard(flows, parseShardSpec('1/2'));
  const two = selectShard(flows, parseShardSpec('2/2'));
  assert.deepEqual(one, ['a.yaml', 'c.yaml', 'e.yaml']);
  assert.deepEqual(two, ['b.yaml', 'd.yaml']);
  assert.deepEqual([...one, ...two].sort(), [...flows].sort());
  assert.equal(new Set([...one, ...two]).size, flows.length);
  assert.deepEqual(selectShard(flows, parseShardSpec('1/1')), flows);
  assert.deepEqual(selectShard(flows, null), flows);
});

test('mobile shard jobs use unique manifest and artifact names', () => {
  assert.equal(mobileShardJobName('ios', null), 'mobile-ios');
  assert.equal(mobileShardJobName('ios', parseShardSpec('1/1')), 'mobile-ios');
  assert.equal(mobileShardJobName('ios', parseShardSpec('1/2')), 'mobile-ios-shard-1');
  assert.equal(mobileShardJobName('android', parseShardSpec('2/2')), 'mobile-android-shard-2');
});

test('validates web/management-web spec selections against suite roots and caps', (t) => {
  const root = tempDir(t);
  for (const [kind, suiteRoot, suffix] of [
    ['web', 'web/e2e', '.spec.ts'],
    ['management-web', 'mgmt/e2e', '.spec.ts'],
  ]) {
    fs.mkdirSync(path.join(root, suiteRoot), { recursive: true });
    for (const name of ['smoke', 'a', 'b']) {
      fs.writeFileSync(path.join(root, suiteRoot, `${name}${suffix}`), 'fixture\n');
    }
    assert.ok(kind);
  }
  const manifest = cloneManifest();
  manifest.suites.web.specRoot = 'web/e2e';
  manifest.suites['management-web'].specRoot = 'mgmt/e2e';
  manifest.caps.webSpecs = 2;

  assert.deepEqual(
    validateSpecSelection({
      root,
      manifest,
      suite: 'web',
      specs: ['web/e2e/b.spec.ts', 'smoke.spec.ts', 'web/e2e/b.spec.ts'],
      enforceCaps: true,
    }),
    ['web/e2e/b.spec.ts', 'web/e2e/smoke.spec.ts']
  );
  assert.deepEqual(
    validateSpecSelection({
      root,
      manifest,
      suite: 'management-web',
      specs: ['mgmt/e2e/a.spec.ts'],
      enforceCaps: true,
    }),
    ['mgmt/e2e/a.spec.ts']
  );
  assert.throws(
    () =>
      validateSpecSelection({
        root,
        manifest,
        suite: 'web',
        specs: ['a.spec.ts', 'b.spec.ts', 'smoke.spec.ts'],
        enforceCaps: true,
      }),
    /cap is 2/
  );
  assert.throws(
    () => validateSpecSelection({ root, manifest, suite: 'web', specs: ['../escape.spec.ts'] }),
    /repository-relative path/
  );
  assert.throws(
    () => validateSpecSelection({ root, manifest, suite: 'web', specs: ['web/e2e/hello.ts'] }),
    /must end with/
  );
});

test('parses timeout files and validates timeout overrides', (t) => {
  const dir = tempDir(t);
  const file = path.join(dir, 'timeouts.env');
  fs.writeFileSync(file, '# comment\nTIMEOUT_FAST=5000\nTIMEOUT_SLOWEST=20000\n');
  assert.deepEqual(parseTimeoutEnvFile(file), {
    TIMEOUT_FAST: '5000',
    TIMEOUT_SLOWEST: '20000',
  });
  assert.deepEqual(parseTimeoutEnvFile(path.join(dir, 'missing.env')), {});
  assert.deepEqual(parseTimeoutOverrides(['TIMEOUT_SLOWEST=120000']), {
    TIMEOUT_SLOWEST: '120000',
  });
  assert.throws(() => parseTimeoutOverrides(['TIMEOUT_BAD']), DeviceCloudError);
  assert.throws(() => parseTimeoutOverrides(['BAD=1']), DeviceCloudError);
  fs.writeFileSync(file, 'TIMEOUT_FAST=abc\n');
  assert.throws(() => parseTimeoutEnvFile(file), /milliseconds/);
});

test('resolves mobile cloud API base URL from tunnel host with override', () => {
  assert.equal(
    resolveMobileE2eApiBaseUrl({ providerEntry: MANIFEST.providers.browserstack }),
    'http://bs-local.com:4230/api/v2'
  );
  assert.equal(
    resolveMobileE2eApiBaseUrl({
      providerEntry: MANIFEST.providers.browserstack,
      override: 'https://api.example.test/api/v2/',
    }),
    'https://api.example.test/api/v2'
  );
  assert.throws(
    () => resolveMobileE2eApiBaseUrl({ providerEntry: {} }),
    /without a provider tunnelHost/
  );
  assert.throws(
    () =>
      resolveMobileE2eApiBaseUrl({
        providerEntry: MANIFEST.providers.browserstack,
        override: 'ftp://example.test/api/v2',
      }),
    /absolute http\(s\) URL/
  );
});

test('prepares a filtered cloud suite copy with tunnel-host dev-client URLs', (t) => {
  const root = tempDir(t);
  const workDir = tempDir(t, 'device-cloud-work-');
  const flowRoot = path.join(root, 'mobile-e2e');
  fs.mkdirSync(path.join(flowRoot, 'shared'), { recursive: true });
  fs.mkdirSync(path.join(flowRoot, 'scripts'), { recursive: true });
  fs.writeFileSync(path.join(flowRoot, 'hello-world.yaml'), 'appId: fixture\n');
  fs.writeFileSync(path.join(flowRoot, 'unselected.yaml'), 'appId: fixture\n');
  fs.writeFileSync(path.join(flowRoot, 'README.md'), 'docs only\n');
  fs.writeFileSync(
    path.join(flowRoot, 'shared', 'connect-dev-client-launcher.yaml'),
    [
      'ios: http://localhost:8081',
      'android: http://10.0.2.2:8081',
      'iosDeepLink: podverse-next://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081',
      'androidDeepLink: podverse-next://expo-development-client/?url=http%3A%2F%2F10.0.2.2%3A8081',
      '',
    ].join('\n')
  );
  fs.writeFileSync(path.join(flowRoot, 'shared', 'timeouts.env'), 'TIMEOUT_FAST=5000\n');
  fs.writeFileSync(path.join(flowRoot, 'scripts', 'helper.js'), 'console.log("fixture")\n');
  fs.writeFileSync(path.join(flowRoot, 'scripts', 'notes.txt'), 'exclude\n');
  const manifest = cloneManifest();
  manifest.suites.mobile.flowRoot = 'mobile-e2e';
  let zipCalled = false;
  const result = prepareMobileSuite({
    root,
    manifest,
    providerEntry: MANIFEST.providers.browserstack,
    workDir,
    flows: ['hello-world.yaml'],
    zipImpl: ({ zipPath }) => {
      zipCalled = true;
      fs.writeFileSync(zipPath, 'zip-bytes');
      return { status: 0 };
    },
  });
  assert.equal(zipCalled, true);
  assert.equal(result.tunnelHost, 'bs-local.com');
  assert.ok(fs.existsSync(result.zipPath));
  assert.equal(fs.existsSync(path.join(result.suiteDir, 'hello-world.yaml')), true);
  assert.equal(fs.existsSync(path.join(result.suiteDir, 'unselected.yaml')), false);
  assert.equal(fs.existsSync(path.join(result.suiteDir, 'README.md')), false);
  assert.equal(fs.existsSync(path.join(result.suiteDir, 'shared', 'timeouts.env')), false);
  assert.equal(fs.existsSync(path.join(result.suiteDir, 'scripts', 'helper.js')), true);
  assert.equal(fs.existsSync(path.join(result.suiteDir, 'scripts', 'notes.txt')), false);
  const rewritten = fs.readFileSync(
    path.join(result.suiteDir, 'shared', 'connect-dev-client-launcher.yaml'),
    'utf8'
  );
  assert.equal(rewritten.includes('localhost'), false);
  assert.equal(rewritten.includes('10.0.2.2'), false);
  assert.equal(rewritten.match(/http:\/\/bs-local\.com:8081/g).length, 2);
  assert.equal(rewritten.match(/http%3A%2F%2Fbs-local\.com%3A8081/g).length, 2);
});

test('evaluates cloud busy from active workflow runs and ignores the current run', () => {
  const result = evaluateCloudBusy({
    currentRunId: '100',
    runs: [
      {
        id: 100,
        path: '.github/workflows/nightly-e2e.yml',
        status: 'in_progress',
        html_url: 'https://example.test/100',
      },
      {
        id: 101,
        path: '.github/workflows/nightly-e2e.yml',
        status: 'queued',
        html_url: 'https://example.test/101',
        head_branch: 'develop',
      },
      {
        id: 102,
        path: '.github/workflows/on-demand-e2e.yml',
        status: 'completed',
        conclusion: 'success',
      },
      {
        id: 103,
        path: '.github/workflows/other.yml',
        status: 'in_progress',
      },
    ],
  });
  assert.equal(result.busy, true);
  assert.deepEqual(result.activeRunIds, ['101']);
  assert.equal(result.activeRuns[0].workflow, 'nightly-e2e.yml');
  assert.equal(result.activeRuns[0].headBranch, 'develop');
  assert.equal(
    evaluateCloudBusy({
      currentRunId: '100',
      runs: [{ id: 100, path: '.github/workflows/nightly-e2e.yml', status: 'in_progress' }],
    }).busy,
    false
  );
});

test('fetches active workflow runs via GitHub API, skipping an absent workflow', async () => {
  const requests = [];
  const fetchImpl = async (url, init) => {
    requests.push({ url, init });
    if (url.includes('on-demand-e2e.yml')) {
      return { status: 404, ok: false, json: async () => ({}) };
    }
    return {
      status: 200,
      ok: true,
      json: async () => ({
        workflow_runs: [
          { id: 7, path: '.github/workflows/nightly-e2e.yml', status: 'in_progress' },
        ],
      }),
    };
  };
  const runs = await fetchActiveCloudWorkflowRuns({
    repo: 'podverse/podverse',
    token: 'fixture-token',
    fetchImpl,
    apiBaseUrl: 'https://api.github.test',
  });
  assert.equal(runs.length, 1);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].url.includes('/actions/workflows/nightly-e2e.yml/runs'), true);
  assert.equal(requests[0].init.headers.Authorization, 'Bearer fixture-token');
  await assert.rejects(
    () =>
      fetchActiveCloudWorkflowRuns({
        repo: 'podverse/podverse',
        token: 't',
        fetchImpl: async () => ({ status: 500, ok: false, json: async () => ({}) }),
      }),
    /HTTP 500/
  );
  await assert.rejects(
    () =>
      fetchActiveCloudWorkflowRuns({
        repo: 'podverse/podverse',
        token: 't',
        fetchImpl: async () => ({ status: 200, ok: true, json: async () => ({}) }),
      }),
    /malformed JSON/
  );
  await assert.rejects(() => fetchActiveCloudWorkflowRuns({ repo: 'r', token: '' }), /token/);
});

test('local opt-in availability waits politely then fails with a clear busy message', async () => {
  let calls = 0;
  let now = 0;
  const sleeps = [];
  const provider = {
    async getPlan() {
      calls += 1;
      return calls < 3
        ? { running: 5, maxAllowed: 5, teamMaxAllowed: 5, available: false }
        : { running: 4, maxAllowed: 5, teamMaxAllowed: 5, available: true };
    },
  };
  const plan = await waitForProviderAvailability({
    provider,
    waitMs: 1000,
    pollMs: 100,
    now: () => now,
    sleep: async (ms) => {
      sleeps.push(ms);
      now += ms;
    },
  });
  assert.equal(plan.available, true);
  assert.equal(calls, 3);
  assert.deepEqual(sleeps, [100, 100]);

  await assert.rejects(
    () =>
      waitForProviderAvailability({
        provider: {
          async getPlan() {
            return { running: 5, maxAllowed: 5, teamMaxAllowed: 5, available: false };
          },
        },
        waitMs: 250,
        pollMs: 100,
        now: () => now,
        sleep: async () => {
          now += 100;
        },
      }),
    /No free provider parallel was available/
  );
  await assert.rejects(() => waitForProviderAvailability({ provider: {} }), /plan availability/);
});

test('polls a build to a terminal state and times out or cancels on signal', async () => {
  let call = 0;
  const provider = {
    async getBuild() {
      call += 1;
      return call < 3
        ? { id: 'b1', status: 'running' }
        : { id: 'b1', status: 'passed', sessions: [] };
    },
  };
  const build = await pollBuild({
    provider,
    buildId: 'b1',
    intervalMs: 10,
    timeoutMs: 1000,
    sleep: async () => {},
    now: () => 0,
    log: () => {},
  });
  assert.equal(build.status, 'passed');
  assert.equal(call, 3);

  await assert.rejects(
    () =>
      pollBuild({
        provider: {
          async getBuild() {
            return { id: 'b1', status: 'running' };
          },
        },
        buildId: 'b1',
        timeoutMs: 5,
        now: (() => {
          let value = 0;
          return () => (value += 10);
        })(),
        sleep: async () => {},
        log: () => {},
      }),
    /Timed out/
  );
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    () =>
      pollBuild({
        provider: {
          async getBuild() {
            return { id: 'b1', status: 'running' };
          },
        },
        buildId: 'b1',
        signal: controller.signal,
        now: () => 0,
        sleep: async () => {},
        log: () => {},
      }),
    /cancelled/
  );
});

test('pollBuild emits heartbeats on status changes and intervals with progress counts', async () => {
  let now = 0;
  let call = 0;
  const lines = [];
  const updates = [
    {
      status: 'running',
      sessions: [{ status: 'running' }, { status: 'running' }],
    },
    {
      status: 'running',
      sessions: [{ status: 'running' }, { status: 'running' }],
    },
    {
      status: 'queued',
      sessions: [{ status: 'running' }, { status: 'running' }],
    },
    {
      status: 'queued',
      sessions: [{ status: 'running' }, { status: 'passed' }],
      flows: [{ status: 'passed' }, { status: 'running' }],
    },
    {
      status: 'queued',
      sessions: [{ status: 'running' }, { status: 'passed' }],
      flows: [{ status: 'passed' }, { status: 'running' }],
    },
    {
      status: 'passed',
      sessions: [{ status: 'passed' }, { status: 'passed' }],
      flows: [{ status: 'passed' }, { status: 'passed' }],
    },
  ];
  const sleepTimes = [100, 200, 500, 1200, 1500];
  let sleepIndex = 0;
  const provider = {
    async getBuild() {
      const update = updates[Math.min(call, updates.length - 1)];
      call += 1;
      return { id: 'b1', ...update };
    },
  };
  const build = await pollBuild({
    provider,
    buildId: 'b1',
    intervalMs: 100,
    timeoutMs: 10000,
    heartbeatIntervalMs: 1000,
    now: () => now,
    sleep: async () => {
      now = sleepTimes[sleepIndex];
      sleepIndex += 1;
    },
    log: (line) => lines.push(line),
  });
  assert.equal(build.status, 'passed');
  assert.equal(lines.length, 4);
  assert.match(
    lines[0],
    /^\[\d{2}:\d{2}:\d{2} UTC\] HEARTBEAT elapsed=0s buildId=b1 status=running/
  );
  assert.match(lines[1], /elapsed=200ms|elapsed=0s/);
  assert.match(lines[1], /status=queued/);
  assert.match(lines[2], /elapsed=1s/);
  assert.match(lines[2], /sessions=1\/2 flows=1\/2/);
  assert.match(lines[3], /status=passed/);
  assert.match(lines[3], /sessions=2\/2 flows=2\/2/);
  assert.equal(
    lines.some((line) => /password|access.?key|secret/i.test(line)),
    false
  );
});

test('converts provider flows into normalized results with test and infra classification', () => {
  const passed = createNormalizedRunResult({
    providerName: 'browserstack',
    platform: 'ios',
    device: 'iPhone 17 Pro-26',
    build: { id: 'b1', status: 'passed', durationSeconds: 90 },
    sessions: [
      {
        id: 's1',
        flows: [
          {
            id: 't1',
            name: 'hello-world',
            status: 'passed',
            rawStatus: 'passed',
            durationSeconds: 80,
            artifacts: {},
          },
        ],
      },
    ],
  });
  assert.equal(passed.status, 'passed');
  assert.deepEqual(passed.counts, { total: 1, passed: 1, failed: 0, skipped: 0, quarantined: 0 });

  const failed = createNormalizedRunResult({
    providerName: 'browserstack',
    platform: 'ios',
    device: 'iPhone 17 Pro-26',
    build: { id: 'b2', status: 'failed', durationSeconds: 60 },
    sessions: [
      {
        id: 's2',
        flows: [
          {
            id: 't2',
            name: 'api-health',
            status: 'failed',
            rawStatus: 'timeout',
            durationSeconds: 60,
            artifacts: {},
          },
        ],
      },
    ],
  });
  assert.equal(failed.status, 'failed');
  assert.equal(failed.failures[0].errorType, 'timeout');
  assert.equal(failed.failures[0].category, 'test');

  const infra = createNormalizedRunResult({
    providerName: 'browserstack',
    platform: 'android',
    device: 'Google Pixel 10 Pro-16.0',
    errorMessage: 'BrowserStack start failed with HTTP 503',
  });
  assert.equal(infra.status, 'failed');
  assert.equal(infra.failures[0].errorType, 'infra');
  assert.equal(infra.failures[0].category, 'infra');
  const failuresDoc = buildFailuresDocument(infra);
  assert.equal(failuresDoc.slots['android-phone'].suiteId, 'mobile-android');
  assert.equal(failuresDoc.slots['android-phone'].failed[0].errorType, 'infra');
  assert.deepEqual(failuresDoc.slots['android-phone'].counts, {
    total: 1,
    passed: 0,
    failed: 1,
    skipped: 0,
    quarantined: 0,
  });

  const emptyPassed = createNormalizedRunResult({
    providerName: 'browserstack',
    platform: 'ios',
    device: 'iPhone 17 Pro-26',
    build: { id: 'b3', status: 'passed', durationSeconds: 1 },
    sessions: [],
  });
  assert.equal(emptyPassed.status, 'failed');
  assert.equal(emptyPassed.failures[0].category, 'infra');
});

test('writes report fragments accepted by the shared report normalizer', (t) => {
  const outDir = tempDir(t);
  const result = createNormalizedRunResult({
    providerName: 'browserstack',
    platform: 'ios',
    device: 'iPhone 17 Pro-26',
    build: { id: 'b-fail', status: 'failed', durationSeconds: 12 },
    sessions: [
      {
        id: 's1',
        flows: [
          {
            id: 't1',
            name: 'hello-world',
            status: 'failed',
            rawStatus: 'failed',
            durationSeconds: 12,
            artifacts: {},
          },
        ],
      },
    ],
  });
  const { manifest, failuresDocument } = writeDeviceCloudOutputs(outDir, result);
  assert.equal(manifest.job, 'mobile-ios');
  assert.equal(manifest.fragments[0].path, 'reports/mobile/failures.json');

  const shardOutDir = tempDir(t, 'device-cloud-shard-');
  const shardManifest = writeDeviceCloudOutputs(shardOutDir, result, {
    shard: parseShardSpec('2/2'),
  }).manifest;
  assert.equal(shardManifest.job, 'mobile-ios-shard-2');
  assert.equal(shardManifest.fragments[0].suiteId, 'mobile-ios');
  assert.equal(failuresDocument.slots['ios-phone'].failed[0].flow, 'hello-world');
  assert.ok(fs.existsSync(path.join(outDir, 'reports/mobile/index.html')));
  assert.ok(fs.existsSync(path.join(outDir, 'device-cloud-result.json')));

  const normalizer = path.join(REPO_ROOT, 'org-shared/scripts/testing/test-report/normalize.mjs');
  const summary = path.join(outDir, 'test-run-summary.json');
  const proc = spawnSync(
    process.execPath,
    [
      normalizer,
      '--tier',
      'full',
      '--repo',
      'podverse/podverse',
      '--ref',
      'refs/heads/develop',
      '--sha',
      'a'.repeat(40),
      '--workflow',
      'nightly-e2e',
      '--run-id',
      '1',
      '--run-url',
      'https://example.test/runs/1',
      '--branch',
      'develop',
      '--platform',
      'linux',
      '--runner',
      'github-actions',
      '--out',
      summary,
      '--fragment',
      `mobile-failures:mobile-ios:${path.join(outDir, 'reports/mobile/failures.json')}`,
    ],
    { encoding: 'utf8' }
  );
  assert.equal(proc.status, 0, proc.stderr);
  const doc = JSON.parse(fs.readFileSync(summary, 'utf8'));
  assert.equal(doc.suites[0].id, 'mobile-ios');
  assert.equal(doc.failures.length, 1);
  assert.match(doc.failures[0].fingerprint, /^test-failure\/mobile-ios\//);
});

test('runs provider-neutral orchestration, downloads artifacts, and always stops the tunnel', async (t) => {
  const root = tempDir(t);
  const outDir = path.join(root, 'out');
  const appFile = path.join(root, 'app.apk');
  const suiteZip = path.join(root, 'suite.zip');
  fs.writeFileSync(appFile, 'app');
  fs.writeFileSync(suiteZip, 'suite');
  const calls = [];
  const logs = [];
  let getBuildCalls = 0;
  let tunnelStopped = 0;
  const provider = {
    name: 'fixture',
    async uploadApp() {
      calls.push('uploadApp');
      return {
        url: 'bs://app-fixture',
        id: 'app-fixture',
        name: 'app.apk',
        uploadedAt: '2026-12-25T00:00:00Z',
        expiry: '2027-01-24T00:00:00Z',
      };
    },
    async uploadTestSuite() {
      calls.push('uploadTestSuite');
      return { url: 'bs://suite-fixture', id: 'suite-fixture' };
    },
    async startTunnel() {
      calls.push('startTunnel');
      return {
        stop: async () => {
          tunnelStopped += 1;
        },
      };
    },
    async startBuild(request) {
      calls.push(['startBuild', request.device, request.localIdentifier]);
      return 'build-1';
    },
    async getBuild() {
      getBuildCalls += 1;
      return getBuildCalls === 1
        ? { id: 'build-1', status: 'running', sessions: [] }
        : {
            id: 'build-1',
            status: 'passed',
            durationSeconds: 42,
            sessions: [{ id: 'session-1' }],
          };
    },
    async getSession() {
      calls.push('getSession');
      return {
        id: 'session-1',
        status: 'passed',
        flows: [
          {
            id: 'flow-1',
            name: 'hello-world',
            status: 'passed',
            rawStatus: 'passed',
            durationSeconds: 40,
            artifacts: { video: 'https://example.test/video#t=1,2' },
          },
        ],
      };
    },
    async downloadArtifact() {
      calls.push('downloadArtifact');
      return Buffer.from('artifact');
    },
    async cancelBuild() {
      calls.push('cancelBuild');
    },
  };
  const outcome = await runDeviceCloud({
    manifest: MANIFEST,
    provider,
    providerEntry: MANIFEST.providers.browserstack,
    platform: 'android',
    device: 'Google Pixel 10 Pro-16.0',
    providerName: 'fixture',
    root,
    appFile,
    suiteZip,
    flows: ['hello-world.yaml'],
    local: true,
    localIdentifier: 'ci-test-1',
    tunnelBinary: '/tmp/tunnel',
    outputDir: outDir,
    artifactMode: 'all',
    sleep: async () => {},
    now: () => 1000,
    log: (line) => logs.push(line),
  });
  assert.equal(outcome.exitCode, 0);
  assert.equal(outcome.result.status, 'passed');
  assert.equal(tunnelStopped, 1);
  assert.deepEqual(calls, [
    'uploadApp',
    'uploadTestSuite',
    'startTunnel',
    ['startBuild', 'Google Pixel 10 Pro-16.0', 'ci-test-1'],
    'getSession',
    'downloadArtifact',
  ]);
  assert.ok(logs.every((line) => /^\[\d{2}:\d{2}:\d{2} UTC\] /.test(line)));
  assert.ok(logs.some((line) => /APP upload start: file=app\.apk/.test(line)));
  assert.ok(
    logs.some((line) => /APP upload ready: id=app-fixture url=bs:\/\/app-fixture/.test(line))
  );
  assert.ok(logs.some((line) => /SUITE upload start: file=suite\.zip/.test(line)));
  assert.ok(logs.some((line) => /SUITE upload ready: id=suite-fixture/.test(line)));
  assert.ok(logs.some((line) => /TUNNEL ready: identifier=ci-test-1/.test(line)));
  assert.ok(
    logs.some((line) =>
      /BUILD start: buildId=build-1 platform=android device=Google Pixel 10 Pro-16\.0 flows=1/.test(
        line
      )
    )
  );
  assert.ok(logs.some((line) => /HEARTBEAT .*status=passed/.test(line)));
  assert.ok(logs.some((line) => /FLOWS collected: sessions=1 flows=1/.test(line)));
  assert.ok(logs.some((line) => /ARTIFACTS download start: flows=1/.test(line)));
  assert.ok(
    logs.some((line) => /ARTIFACTS download done: flows=1 files=1 mb=0\.00 errors=0/.test(line))
  );
  assert.ok(fs.existsSync(path.join(outDir, 'raw/flows/00-hello-world/video.mp4')));
  const saved = JSON.parse(fs.readFileSync(path.join(outDir, 'device-cloud-result.json'), 'utf8'));
  assert.equal(saved.app.url, 'bs://app-fixture');
  assert.equal(saved.flows[0].artifacts.video, 'raw/flows/00-hello-world/video.mp4');
});

test('cancels an in-flight build and writes an infra report on provider failure', async (t) => {
  const outDir = tempDir(t);
  let cancelled = 0;
  let tunnelStopped = 0;
  const provider = {
    name: 'fixture',
    async uploadApp() {
      return { url: 'bs://app-fixture' };
    },
    async startTunnel() {
      return {
        stop: async () => {
          tunnelStopped += 1;
        },
      };
    },
    async startBuild() {
      return 'build-fail';
    },
    async getBuild() {
      return { id: 'build-fail', status: 'running', sessions: [] };
    },
    async cancelBuild() {
      cancelled += 1;
    },
  };
  const outcome = await runDeviceCloud({
    manifest: MANIFEST,
    provider,
    providerEntry: MANIFEST.providers.browserstack,
    platform: 'ios',
    device: 'iPhone 17 Pro-26',
    providerName: 'fixture',
    appUrl: 'bs://app-fixture',
    suiteUrl: 'bs://suite-fixture',
    flows: ['hello-world.yaml'],
    local: true,
    localIdentifier: 'ci-test-2',
    tunnelBinary: '/tmp/tunnel',
    outputDir: outDir,
    pollIntervalMs: 1,
    timeoutMs: 5,
    sleep: async () => {},
    now: (() => {
      let value = 0;
      return () => (value += 10);
    })(),
    log: () => {},
  });
  assert.equal(outcome.exitCode, 1);
  assert.equal(cancelled, 1);
  assert.equal(tunnelStopped, 1);
  const saved = JSON.parse(fs.readFileSync(path.join(outDir, 'device-cloud-result.json'), 'utf8'));
  assert.equal(saved.status, 'failed');
  assert.equal(saved.failures[0].category, 'infra');
  assert.ok(fs.existsSync(path.join(outDir, 'manifest.json')));
});

test('preserves exposed provider error messages in normalized infra results', async (t) => {
  const outDir = tempDir(t);
  const provider = {
    name: 'fixture',
    async uploadApp() {
      const error = new Error(
        'BrowserStack POST request failed with HTTP 422 [BROWSERSTACK_INVALID_TEST_SUITE]'
      );
      error.expose = true;
      throw error;
    },
  };
  const outcome = await runDeviceCloud({
    manifest: MANIFEST,
    provider,
    providerEntry: MANIFEST.providers.browserstack,
    platform: 'ios',
    device: 'iPhone 17 Pro-26',
    providerName: 'fixture',
    appFile: '/tmp/placeholder-upload.ipa',
    suiteUrl: 'bs://suite-fixture',
    flows: ['hello-world.yaml'],
    local: false,
    outputDir: outDir,
    log: () => {},
  });
  assert.equal(outcome.exitCode, 1);
  assert.match(outcome.result.error, /HTTP 422/);
  assert.match(outcome.result.error, /BROWSERSTACK_INVALID_TEST_SUITE/);
  assert.equal(outcome.result.failures[0].errorType, 'infra');
});

test('fetches artifacts for a provider-neutral run id', async (t) => {
  const outDir = tempDir(t);
  const provider = {
    name: 'fixture',
    async getBuild() {
      return {
        id: 'build-2',
        status: 'passed',
        durationSeconds: 5,
        sessions: [{ id: 'session-2' }],
      };
    },
    async getSession() {
      return {
        id: 'session-2',
        flows: [
          {
            name: 'api-health',
            status: 'passed',
            rawStatus: 'passed',
            durationSeconds: 5,
            artifacts: { deviceLog: 'https://example.test/device.log' },
          },
        ],
      };
    },
    async downloadArtifact() {
      return Buffer.from('log');
    },
  };
  const document = await fetchDeviceCloudArtifacts({
    provider,
    providerName: 'fixture',
    buildId: 'build-2',
    outputDir: outDir,
    artifactMode: 'all',
  });
  assert.equal(document.flows[0].artifacts.deviceLog, 'raw/flows/00-api-health/device.log');
  assert.ok(fs.existsSync(path.join(outDir, 'device-cloud-fetch.json')));
});

test('failures-only artifact mode trims passed and skipped flows while keeping failed flows and metadata', async (t) => {
  const root = tempDir(t);
  const artifacts = {
    commandsLog: 'https://example.test/commands-log.json',
    maestroCommands: 'https://example.test/maestro-commands.json',
    deviceLog: 'https://example.test/device.log',
    maestroLog: 'https://example.test/maestro.log',
    screenshots: 'https://example.test/screenshots.zip',
    video: 'https://example.test/video.mp4',
    networkLog: 'https://example.test/network-log.json',
    crashLogs: 'https://example.test/crash-logs.json',
  };
  const fixtureFlows = [
    {
      id: 'flow-pass',
      name: 'passed-flow',
      status: 'passed',
      rawStatus: 'passed',
      durationSeconds: 12,
      artifacts: { ...artifacts },
    },
    {
      id: 'flow-skip',
      name: 'skipped-flow',
      status: 'skipped',
      rawStatus: 'skipped',
      durationSeconds: 0,
      artifacts: { ...artifacts },
    },
    {
      id: 'flow-fail',
      name: 'failed-flow',
      status: 'failed',
      rawStatus: 'failed',
      durationSeconds: 20,
      artifacts: { ...artifacts },
    },
  ];
  const runMode = async (artifactMode) => {
    const outDir = path.join(root, artifactMode ?? 'default');
    const provider = {
      name: 'fixture',
      async startBuild() {
        return 'build-artifacts';
      },
      async getBuild() {
        return {
          id: 'build-artifacts',
          status: 'failed',
          durationSeconds: 32,
          sessions: [{ id: 'session-artifacts' }],
        };
      },
      async getSession() {
        return {
          id: 'session-artifacts',
          status: 'failed',
          flows: fixtureFlows.map((flow) => ({ ...flow, artifacts: { ...flow.artifacts } })),
        };
      },
      async downloadArtifact(url) {
        return Buffer.from(url);
      },
    };
    const outcome = await runDeviceCloud({
      manifest: MANIFEST,
      provider,
      providerEntry: MANIFEST.providers.browserstack,
      platform: 'ios',
      device: 'iPhone 17 Pro-26',
      providerName: 'fixture',
      appUrl: 'bs://app-fixture',
      suiteUrl: 'bs://suite-fixture',
      flows: ['passed-flow.yaml'],
      local: false,
      outputDir: outDir,
      ...(artifactMode === undefined ? {} : { artifactMode }),
    });
    const saved = JSON.parse(
      fs.readFileSync(path.join(outDir, 'device-cloud-result.json'), 'utf8')
    );
    return { outDir, outcome, saved };
  };

  const failuresOnly = await runMode();
  assert.equal(failuresOnly.outcome.exitCode, 1);
  assert.equal(failuresOnly.saved.buildId, 'build-artifacts');
  assert.deepEqual(
    failuresOnly.saved.flows.map((flow) => ({
      id: flow.id,
      sessionId: flow.sessionId,
      name: flow.name,
      status: flow.status,
      durationSeconds: flow.durationSeconds,
    })),
    [
      {
        id: 'flow-pass',
        sessionId: 'session-artifacts',
        name: 'passed-flow',
        status: 'passed',
        durationSeconds: 12,
      },
      {
        id: 'flow-skip',
        sessionId: 'session-artifacts',
        name: 'skipped-flow',
        status: 'skipped',
        durationSeconds: 0,
      },
      {
        id: 'flow-fail',
        sessionId: 'session-artifacts',
        name: 'failed-flow',
        status: 'failed',
        durationSeconds: 20,
      },
    ]
  );
  assert.deepEqual(Object.keys(failuresOnly.saved.flows[0].artifacts), [
    'commandsLog',
    'crashLogs',
  ]);
  assert.deepEqual(Object.keys(failuresOnly.saved.flows[1].artifacts), [
    'commandsLog',
    'crashLogs',
  ]);
  assert.deepEqual(Object.keys(failuresOnly.saved.flows[2].artifacts), Object.keys(artifacts));
  assert.equal(
    fs.existsSync(path.join(failuresOnly.outDir, 'raw/flows/00-passed-flow/commands-log.json')),
    true
  );
  assert.equal(
    fs.existsSync(path.join(failuresOnly.outDir, 'raw/flows/00-passed-flow/video.mp4')),
    false
  );
  assert.equal(
    fs.existsSync(path.join(failuresOnly.outDir, 'raw/flows/01-skipped-flow/screenshots.zip')),
    false
  );
  assert.equal(
    fs.existsSync(path.join(failuresOnly.outDir, 'raw/flows/02-failed-flow/video.mp4')),
    true
  );
  assert.equal(
    fs.existsSync(path.join(failuresOnly.outDir, 'raw/flows/02-failed-flow/screenshots.zip')),
    true
  );
  assert.deepEqual(failuresOnly.saved.artifactErrors, []);

  const all = await runMode('all');
  for (const flow of all.saved.flows) {
    assert.deepEqual(Object.keys(flow.artifacts), Object.keys(artifacts));
  }
  assert.equal(fs.existsSync(path.join(all.outDir, 'raw/flows/00-passed-flow/video.mp4')), true);
  assert.equal(fs.existsSync(path.join(all.outDir, 'raw/flows/01-skipped-flow/device.log')), true);
  assert.deepEqual(all.saved.artifactErrors, []);
});

test('downloads artifacts with bounded concurrency and deterministic ordering and errors', async (t) => {
  const outDir = tempDir(t);
  const delays = new Map([
    ['https://example.test/video.mp4', 35],
    ['https://example.test/device.log', 25],
    ['https://example.test/network-log.json', 1],
    ['https://example.test/maestro-commands.json', 1],
    ['https://example.test/screenshots.zip', 2],
  ]);
  const failures = new Map([
    ['https://example.test/device.log', 'device boom'],
    ['https://example.test/network-log.json', 'optional boom'],
    ['https://example.test/maestro-commands.json', 'commands boom'],
  ]);
  let active = 0;
  let maxActive = 0;
  const downloaded = [];
  const provider = {
    async downloadArtifact(url) {
      downloaded.push(url);
      active += 1;
      maxActive = Math.max(maxActive, active);
      try {
        await new Promise((resolve) => setTimeout(resolve, delays.get(url) ?? 0));
        if (failures.has(url)) throw new Error(failures.get(url));
        return Buffer.from(url);
      } finally {
        active -= 1;
      }
    },
  };
  const flowRecords = [
    {
      name: 'first-flow',
      status: 'failed',
      sourceArtifacts: {
        video: 'https://example.test/video.mp4',
        deviceLog: 'https://example.test/device.log',
        networkLog: 'https://example.test/network-log.json',
      },
      artifacts: {},
    },
    {
      name: 'second-flow',
      status: 'failed',
      sourceArtifacts: {
        maestroCommands: 'https://example.test/maestro-commands.json',
        screenshots: 'https://example.test/screenshots.zip',
      },
      artifacts: {},
    },
  ];
  const errors = await downloadFlowArtifacts({
    provider,
    flowRecords,
    outputDir: outDir,
    artifactMode: 'all',
    concurrency: 3,
  });
  assert.equal(maxActive, 3);
  assert.equal(downloaded.length, 5);
  assert.deepEqual(Object.keys(flowRecords[0].artifacts), ['video']);
  assert.deepEqual(Object.keys(flowRecords[1].artifacts), ['screenshots']);
  assert.equal(flowRecords[0].artifacts.video, 'raw/flows/00-first-flow/video.mp4');
  assert.equal(flowRecords[1].artifacts.screenshots, 'raw/flows/01-second-flow/screenshots.zip');
  assert.deepEqual(errors, [
    { flow: 'first-flow', artifact: 'deviceLog', error: 'device boom' },
    { flow: 'second-flow', artifact: 'maestroCommands', error: 'commands boom' },
  ]);
  assert.equal(fs.existsSync(path.join(outDir, 'raw/flows/00-first-flow/video.mp4')), true);
  assert.equal(fs.existsSync(path.join(outDir, 'raw/flows/00-first-flow/device.log')), false);
  assert.equal(fs.existsSync(path.join(outDir, 'raw/flows/01-second-flow/screenshots.zip')), true);
  assert.equal(
    fs.existsSync(path.join(outDir, 'raw/flows/01-second-flow/maestro-commands.json')),
    false
  );
  await assert.rejects(
    () =>
      downloadFlowArtifacts({
        provider,
        flowRecords,
        outputDir: outDir,
        artifactMode: 'bogus',
      }),
    /must be failures-only or all/
  );
});

test('CLI rejects unknown artifact modes before loading provider credentials', async (t) => {
  const outDir = tempDir(t);
  await assert.rejects(
    () =>
      runCli([
        'fetch',
        '--manifest',
        MANIFEST_PATH,
        '--build-id',
        'build-1',
        '--output-dir',
        outDir,
        '--artifact-mode',
        'bogus',
      ]),
    /--artifact-mode must be failures-only or all/
  );
  await assert.rejects(
    () =>
      runCli([
        'run',
        '--manifest',
        MANIFEST_PATH,
        '--platform',
        'ios',
        '--flow',
        'hello-world',
        '--output-dir',
        outDir,
        '--artifact-mode',
        'bogus',
      ]),
    /--artifact-mode must be failures-only or all/
  );
});

test('CLI plan validates selections without network calls and rejects unknown options', async () => {
  const plan = await runCli([
    'plan',
    '--manifest',
    MANIFEST_PATH,
    '--platform',
    'ios',
    '--flow',
    'hello-world',
  ]);
  assert.equal(plan.exitCode, 0);
  const parsed = JSON.parse(plan.output);
  assert.deepEqual(parsed.flows, ['hello-world.yaml']);
  assert.equal(parsed.deviceRef, 'ios-standard');
  assert.equal(parsed.providerCallsDuringPlan, 0);

  const allFlows = discoverMobileFlows({ root: REPO_ROOT, manifest: MANIFEST });
  const firstShard = JSON.parse(
    (
      await runCli([
        'plan',
        '--manifest',
        MANIFEST_PATH,
        '--platform',
        'ios',
        '--all-flows',
        '--shard',
        '1/2',
      ])
    ).output
  );
  const secondShard = JSON.parse(
    (
      await runCli([
        'plan',
        '--manifest',
        MANIFEST_PATH,
        '--platform',
        'ios',
        '--all-flows',
        '--shard',
        '2/2',
      ])
    ).output
  );
  assert.deepEqual(firstShard.shard, { index: 1, total: 2 });
  assert.deepEqual(secondShard.shard, { index: 2, total: 2 });
  assert.equal(firstShard.flows.length + secondShard.flows.length, allFlows.length);
  assert.equal(new Set([...firstShard.flows, ...secondShard.flows]).size, allFlows.length);
  await assert.rejects(
    () =>
      runCli([
        'plan',
        '--manifest',
        MANIFEST_PATH,
        '--platform',
        'ios',
        '--all-flows',
        '--shard',
        '3/2',
      ]),
    /exceeds total/
  );

  const webPlan = await runCli([
    'plan',
    '--manifest',
    MANIFEST_PATH,
    '--suite',
    'web',
    '--spec',
    'apps/web/e2e/smoke.spec.ts',
  ]);
  const parsedWeb = JSON.parse(webPlan.output);
  assert.deepEqual(parsedWeb.specs, ['apps/web/e2e/smoke.spec.ts']);
  assert.equal(parsedWeb.browserRef, 'chromium-desktop');

  const all = discoverMobileFlows({ root: REPO_ROOT, manifest: MANIFEST });
  const overCap = all.slice(0, MANIFEST.caps.mobileFlowsPerPlatform + 1);
  await assert.rejects(
    () =>
      runCli([
        'plan',
        '--manifest',
        MANIFEST_PATH,
        '--platform',
        'ios',
        ...overCap.flatMap((flow) => ['--flow', flow.replace(/\.yaml$/, '')]),
      ]),
    /cap is/
  );
  await assert.rejects(
    () => runCli(['plan', '--manifest', MANIFEST_PATH, '--platform', 'ios', '--bogus', 'x']),
    /Unknown option/
  );
  await assert.rejects(
    () => runCli(['plan', '--manifest', MANIFEST_PATH, '--platform', 'ios']),
    /At least one mobile flow/
  );
});

test('CLI normalize converts a BrowserStack fixture without network calls', async (t) => {
  const dir = tempDir(t);
  const fixturePath = path.join(dir, 'fixture.json');
  const outDir = path.join(dir, 'out');
  const fixture = {
    build: {
      id: 'fixture-build',
      status: 'passed',
      duration: 10,
      devices: [
        {
          device: 'iPhone 17 Pro',
          os: 'ios',
          sessions: [{ id: 'fixture-session', status: 'passed', duration: 10 }],
        },
      ],
    },
    sessions: [
      {
        id: 'fixture-session',
        status: 'passed',
        duration: 10,
        device: 'iPhone 17 Pro',
        os: 'ios',
        testcases: {
          data: [
            {
              class: 'hello-world',
              testcases: [
                {
                  name: 'hello-world',
                  status: 'passed',
                  duration: 9,
                  id: 'fixture-test',
                  device_log: 'https://example.test/devicelog',
                  commands_log: 'https://example.test/commandslog',
                  maestro_commands: 'https://example.test/commandlog',
                  maestro_log: 'https://example.test/maestrolog',
                  screenshots: 'https://example.test/screenshots',
                  video: 'https://example.test/video#t=1,2',
                  crash_logs_count: 0,
                },
              ],
            },
          ],
        },
      },
    ],
  };
  fs.writeFileSync(fixturePath, JSON.stringify(fixture));
  const result = await runCli([
    'normalize',
    '--manifest',
    MANIFEST_PATH,
    '--provider',
    'browserstack',
    '--input',
    fixturePath,
    '--output-dir',
    outDir,
  ]);
  assert.equal(result.exitCode, 0);
  const parsed = JSON.parse(result.output);
  assert.equal(parsed.status, 'passed');
  assert.equal(parsed.platform, 'ios');
  assert.equal(parsed.device, 'iPhone 17 Pro');
  assert.ok(fs.existsSync(path.join(outDir, 'reports/mobile/failures.json')));
});

test('CLI run prints a compact credential-free summary and keeps full JSON in the artifact', async (t) => {
  const dir = tempDir(t);
  const outDir = path.join(dir, 'out');
  const adapterPath = path.join(dir, 'fixture-provider.mjs');
  fs.writeFileSync(
    adapterPath,
    `
export function createFixtureProvider({ env }) {
  if (!env.FIXTURE_ACCESS_KEY) throw new Error('missing fixture credential');
  let polls = 0;
  return {
    name: 'fixture',
    async startBuild(request) {
      globalThis.__fixtureStartBuildRequest = request;
      return 'build-cli-1';
    },
    async getBuild() {
      polls += 1;
      if (polls === 1) return { id: 'build-cli-1', status: 'running', sessions: [] };
      return {
        id: 'build-cli-1',
        status: 'failed',
        durationSeconds: 75,
        sessions: [{ id: 'session-1', status: 'passed' }],
      };
    },
    async getSession() {
      return {
        id: 'session-1',
        status: 'passed',
        flows: [
          {
            id: 'flow-1',
            name: 'hello-world',
            status: 'passed',
            rawStatus: 'passed',
            durationSeconds: 10,
            artifacts: {},
          },
          {
            id: 'flow-2',
            name: 'api-health',
            status: 'failed',
            rawStatus: 'failed',
            durationSeconds: 5,
            artifacts: {},
          },
        ],
      };
    },
    async cancelBuild() {},
  };
}
`
  );
  const manifest = cloneManifest();
  manifest.providers.browserstack.adapter = './fixture-provider.mjs';
  manifest.providers.browserstack.factory = 'createFixtureProvider';
  manifest.providers.browserstack.credentials = {
    username: 'FIXTURE_USERNAME',
    access_key: 'FIXTURE_ACCESS_KEY',
  };
  const manifestPath = path.join(dir, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));

  const secret = 'fixture-credential-secret-9911';
  const previousUser = process.env.FIXTURE_USERNAME;
  const previousKey = process.env.FIXTURE_ACCESS_KEY;
  process.env.FIXTURE_USERNAME = 'fixture-user';
  process.env.FIXTURE_ACCESS_KEY = secret;
  t.after(() => {
    if (previousUser === undefined) delete process.env.FIXTURE_USERNAME;
    else process.env.FIXTURE_USERNAME = previousUser;
    if (previousKey === undefined) delete process.env.FIXTURE_ACCESS_KEY;
    else process.env.FIXTURE_ACCESS_KEY = previousKey;
  });

  const stderrChunks = [];
  const originalStderrWrite = process.stderr.write;
  process.stderr.write = (chunk) => {
    stderrChunks.push(String(chunk));
    return true;
  };
  let result;
  try {
    result = await runCli([
      'run',
      '--manifest',
      manifestPath,
      '--platform',
      'ios',
      '--flow',
      'hello-world',
      '--app-url',
      'bs://app-fixture',
      '--suite-url',
      'bs://suite-fixture',
      '--local',
      'false',
      '--root',
      REPO_ROOT,
      '--output-dir',
      outDir,
      '--poll-interval-ms',
      '1',
      '--heartbeat-interval-ms',
      '10',
      '--timeout-ms',
      '1000',
      '--skip-artifacts',
    ]);
  } finally {
    process.stderr.write = originalStderrWrite;
  }

  const startRequest = globalThis.__fixtureStartBuildRequest;
  delete globalThis.__fixtureStartBuildRequest;
  assert.equal(result.exitCode, 1);
  assert.equal(startRequest.envVariables.E2E_API_BASE_URL, 'http://bs-local.com:4230/api/v2');
  assert.equal(startRequest.envVariables.TIMEOUT_SLOWEST, '20000');
  assert.match(
    result.output,
    /^DEVICE-CLOUD \| status=failed \| provider=browserstack \| platform=ios \| device=iPhone 17 Pro-26 \| build=build-cli-1 \| duration=75s/m
  );
  assert.match(result.output, /COUNTS \| total=2 passed=1 failed=1 skipped=0/);
  assert.match(result.output, /FAILED FLOWS \| api-health/);
  assert.equal(result.output.includes(secret), false);
  assert.equal(result.output.includes('"flows"'), false);
  assert.ok(result.output.length < 500);
  assert.throws(() => JSON.parse(result.output));

  const stderrText = stderrChunks.join('');
  assert.ok(stderrText.includes('APP cache hit'));
  assert.ok(stderrText.includes('SUITE reuse'));
  assert.ok(
    stderrText.includes(
      'BUILD start: buildId=build-cli-1 platform=ios device=iPhone 17 Pro-26 flows=1'
    )
  );
  assert.equal(stderrText.includes(secret), false);

  const savedText = fs.readFileSync(path.join(outDir, 'device-cloud-result.json'), 'utf8');
  const saved = JSON.parse(savedText);
  assert.equal(saved.flows.length, 2);
  assert.equal(saved.failures[0].flow, 'api-health');
  assert.equal(savedText.includes(secret), false);
});

test('fingerprint matching requires exact finished internal builds with artifacts', () => {
  const builds = [
    {
      id: 'old',
      status: 'FINISHED',
      platform: 'ios',
      buildProfile: 'internal',
      fingerprintHash: 'fp-1',
      completedAt: '2026-12-01T00:00:00Z',
      artifacts: { buildUrl: 'https://example.test/old.ipa' },
    },
    {
      id: 'new',
      status: 'FINISHED',
      platform: 'ios',
      buildProfile: 'internal',
      metadata: { fingerprintHash: 'fp-1' },
      completedAt: '2026-12-20T00:00:00Z',
      artifacts: { applicationArchiveUrl: 'https://example.test/new.ipa' },
    },
    {
      id: 'no-fingerprint',
      status: 'FINISHED',
      platform: 'ios',
      buildProfile: 'internal',
      completedAt: '2026-12-24T00:00:00Z',
      artifacts: { buildUrl: 'https://example.test/unknown.ipa' },
    },
    {
      id: 'running',
      status: 'IN_PROGRESS',
      platform: 'ios',
      buildProfile: 'internal',
      fingerprintHash: 'fp-1',
      artifacts: { buildUrl: 'https://example.test/running.ipa' },
    },
    {
      id: 'beta',
      status: 'FINISHED',
      platform: 'ios',
      buildProfile: 'beta',
      fingerprintHash: 'fp-1',
      artifacts: { buildUrl: 'https://example.test/beta.ipa' },
    },
    {
      id: 'android',
      status: 'FINISHED',
      platform: 'android',
      buildProfile: 'internal',
      fingerprintHash: 'fp-1',
      completedAt: '2026-12-25T00:00:00Z',
      artifacts: { buildUrl: 'https://example.test/android.apk' },
    },
  ];
  const selected = selectEasBuildForFingerprint(builds, {
    platform: 'ios',
    fingerprint: 'fp-1',
  });
  assert.equal(selected.id, 'new');
  assert.equal(selected.artifactUrl, 'https://example.test/new.ipa');
  assert.equal(
    selectEasBuildForFingerprint(builds, { platform: 'ios', fingerprint: 'fp-unknown' }),
    null
  );
  assert.equal(
    selectEasBuildForFingerprint(builds, { platform: 'android', fingerprint: 'fp-1' }).id,
    'android'
  );
});

test('internal build gate skips fingerprint matches, enforces 7-day cooldown, and honors force', () => {
  const now = new Date('2026-12-25T12:00:00Z');
  const matching = [
    {
      id: 'match',
      status: 'FINISHED',
      platform: 'ios',
      buildProfile: 'internal',
      fingerprintHash: 'fp-current',
      completedAt: '2026-12-10T00:00:00Z',
      artifacts: { buildUrl: 'https://example.test/match.ipa' },
    },
  ];
  const matched = evaluateInternalBuildGate({
    platform: 'ios',
    currentFingerprint: 'fp-current',
    matchingBuilds: matching,
    recentBuilds: matching,
    now,
  });
  assert.equal(matched.shouldBuild, false);
  assert.equal(matched.reason, 'fingerprint-match');

  const recentDifferent = [
    {
      id: 'recent',
      status: 'FINISHED',
      platform: 'ios',
      buildProfile: 'internal',
      fingerprintHash: 'fp-old',
      completedAt: '2026-12-22T12:00:00Z',
      artifacts: { buildUrl: 'https://example.test/recent.ipa' },
    },
  ];
  const cooldown = evaluateInternalBuildGate({
    platform: 'ios',
    currentFingerprint: 'fp-new',
    matchingBuilds: [],
    recentBuilds: recentDifferent,
    now,
  });
  assert.equal(cooldown.shouldBuild, false);
  assert.equal(cooldown.reason, 'cooldown-active');
  assert.equal(cooldown.nextAllowedAt, '2026-12-29T12:00:00.000Z');

  const forced = evaluateInternalBuildGate({
    platform: 'ios',
    currentFingerprint: 'fp-new',
    matchingBuilds: [],
    recentBuilds: recentDifferent,
    now,
    force: true,
  });
  assert.equal(forced.shouldBuild, true);
  assert.equal(forced.reason, 'force-cooldown-bypass');

  const stale = evaluateInternalBuildGate({
    platform: 'ios',
    currentFingerprint: 'fp-new',
    matchingBuilds: [],
    recentBuilds: [{ ...recentDifferent[0], completedAt: '2026-12-10T00:00:00Z' }],
    now,
  });
  assert.equal(stale.shouldBuild, true);
  assert.equal(stale.reason, 'needs-build');

  const noBuilds = evaluateInternalBuildGate({
    platform: 'android',
    currentFingerprint: 'fp-new',
    matchingBuilds: [],
    recentBuilds: [],
    now,
  });
  assert.equal(noBuilds.shouldBuild, true);
  assert.equal(noBuilds.reason, 'needs-build');
});

test('app upload cache checks platform, fingerprint, URL safety, and expiry', () => {
  const cache = {
    schemaVersion: 1,
    platform: 'ios',
    fingerprint: 'fp-1',
    appUrl: 'bs://app123',
    uploadedAt: '2026-12-20T00:00:00Z',
    expiry: '2027-01-19T00:00:00Z',
    easBuildId: 'build-1',
  };
  const now = new Date('2026-12-25T00:00:00Z');
  assert.equal(evaluateAppCache(cache, { platform: 'ios', fingerprint: 'fp-1', now }).usable, true);
  assert.equal(
    evaluateAppCache(cache, { platform: 'ios', fingerprint: 'fp-2', now }).reason,
    'fingerprint-mismatch'
  );
  assert.equal(
    evaluateAppCache(cache, { platform: 'android', fingerprint: 'fp-1', now }).reason,
    'platform-mismatch'
  );
  assert.equal(
    evaluateAppCache(cache, {
      platform: 'ios',
      fingerprint: 'fp-1',
      now: new Date('2027-01-20T00:00:00Z'),
    }).reason,
    'expired'
  );
  assert.equal(
    evaluateAppCache(
      { ...cache, appUrl: 'https://unsafe' },
      {
        platform: 'ios',
        fingerprint: 'fp-1',
        now,
      }
    ).reason,
    'invalid'
  );
  assert.equal(
    evaluateAppCache(null, { platform: 'ios', fingerprint: 'fp-1', now }).reason,
    'missing'
  );
});
