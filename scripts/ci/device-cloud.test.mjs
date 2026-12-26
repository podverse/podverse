import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  discoverMobileFlows,
  evaluateCloudBusy,
  fetchActiveCloudWorkflowRuns,
  fetchDeviceCloudBuild,
  loadDeviceCloudManifest,
  parseTimeoutEnvFile,
  parseTimeoutOverrides,
  prepareMobileSuite,
  resolveBrowserTarget,
  resolveMobileTarget,
  runCli,
  runDeviceCloud,
  validateDeviceCloudManifest,
  validateFlowSelection,
} from './device-cloud.mjs';
import {
  evaluateAppCache,
  evaluateInternalBuildGate,
  selectEasBuildForFingerprint,
} from './mobile-internal-build.mjs';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(TEST_DIR, '../..');
const MANIFEST_PATH = path.join(TEST_DIR, 'device-cloud-manifest.json');
const E2E_MANIFEST_PATH = path.join(REPO_ROOT, 'scripts/testing/e2e-manifest.json');

function tempDir(t, prefix = 'device-cloud-test-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function writeFlowFixture(root, manifest, flows = ['hello-world.yaml']) {
  const flowRoot = path.join(root, manifest.mobile.flowRoot);
  fs.mkdirSync(path.join(flowRoot, 'shared'), { recursive: true });
  for (const flow of flows) fs.writeFileSync(path.join(flowRoot, flow), `appId: test\n`);
  fs.writeFileSync(
    path.join(flowRoot, 'shared', 'connect-dev-client-launcher.yaml'),
    'url: http://localhost:8081\nandroid: http://10.0.2.2:8081\n'
  );
}

function fakeProvider({ buildSequence = null, session = null, downloadErrorOn = null } = {}) {
  const calls = [];
  let pollIndex = 0;
  const buildStates = buildSequence ?? [
    { id: 'build-1', status: 'running', devices: [], sessions: [], durationSeconds: 0 },
    {
      id: 'build-1',
      status: 'passed',
      durationSeconds: 10,
      devices: [
        {
          device: 'iPhone 17 Pro-26',
          platform: 'ios',
          sessions: [{ id: 'session-1', status: 'passed', durationSeconds: 10 }],
        },
      ],
      sessions: [{ id: 'session-1', status: 'passed', durationSeconds: 10 }],
    },
  ];
  const sessionValue = session ?? {
    id: 'session-1',
    status: 'passed',
    durationSeconds: 10,
    flows: [
      {
        id: 'tc-1',
        name: 'hello-world',
        status: 'passed',
        rawStatus: 'passed',
        durationSeconds: 8,
        artifacts: {
          deviceLog: 'https://api.browserstack.com/device-log',
          screenshots: 'https://api.browserstack.com/screenshots',
          networkLog: 'https://api.browserstack.com/network-log',
        },
      },
    ],
  };
  return {
    calls,
    provider: {
      name: 'browserstack',
      async uploadApp({ filePath }) {
        calls.push({ method: 'uploadApp', filePath });
        return {
          url: 'bs://uploaded-app',
          id: 'uploaded-app',
          name: path.basename(filePath),
          uploadedAt: '2026-12-26T00:00:00Z',
          expiry: '2027-01-25T00:00:00Z',
        };
      },
      async uploadTestSuite({ filePath }) {
        calls.push({ method: 'uploadTestSuite', filePath });
        return {
          url: 'bs://uploaded-suite',
          id: 'uploaded-suite',
          name: path.basename(filePath),
          framework: 'maestro',
        };
      },
      async startTunnel({ binaryPath, localIdentifier }) {
        calls.push({ method: 'startTunnel', binaryPath, localIdentifier });
        return {
          async stop() {
            calls.push({ method: 'stopTunnel' });
          },
        };
      },
      async startBuild(request) {
        calls.push({ method: 'startBuild', request });
        return 'build-1';
      },
      async getBuild(buildId) {
        calls.push({ method: 'getBuild', buildId });
        const index = Math.min(pollIndex, buildStates.length - 1);
        pollIndex += 1;
        return { ...buildStates[index], id: buildId };
      },
      async getSession(buildId, sessionId) {
        calls.push({ method: 'getSession', buildId, sessionId });
        return sessionValue;
      },
      async cancelBuild(buildId) {
        calls.push({ method: 'cancelBuild', buildId });
      },
      async downloadArtifact(url) {
        calls.push({ method: 'downloadArtifact', url });
        if (downloadErrorOn && url.includes(downloadErrorOn)) {
          throw new Error('artifact HTTP 400');
        }
        return Buffer.from(`artifact:${url}`);
      },
    },
  };
}

test('device-cloud manifest is valid, declares mobile/browser capabilities, and matches selector caps', () => {
  const manifest = loadDeviceCloudManifest(MANIFEST_PATH);
  assert.equal(manifest.providers.browserstack.capabilities.mobile.framework, 'maestro');
  assert.equal(manifest.providers.browserstack.tunnelHost, 'bs-local.com');
  assert.equal(manifest.providers.expo.credentials.token, 'EXPO_TOKEN');
  assert.equal(manifest.devices['ios-standard'].device, 'iPhone 17 Pro-26');
  assert.equal(manifest.devices['android-standard'].device, 'Google Pixel 10 Pro-16.0');
  assert.equal(manifest.browsers['chromium-desktop'].browser, 'chromium');

  const selectorManifest = JSON.parse(fs.readFileSync(E2E_MANIFEST_PATH, 'utf8'));
  assert.deepEqual(manifest.caps, selectorManifest.caps);

  assert.throws(() => validateDeviceCloudManifest({ ...manifest, providers: {} }), /providers/);
  assert.throws(
    () =>
      validateDeviceCloudManifest({
        ...manifest,
        devices: {},
      }),
    /non-empty object/
  );
  assert.throws(
    () =>
      validateDeviceCloudManifest({
        ...manifest,
        devices: {
          ...manifest.devices,
          broken: { provider: 'missing', platform: 'ios', device: 'x' },
        },
      }),
    /unknown provider/
  );
});

test('resolves provider-neutral mobile and browser targets and rejects capabilities mismatches', () => {
  const manifest = loadDeviceCloudManifest(MANIFEST_PATH);
  const ios = resolveMobileTarget(manifest, {
    platform: 'ios',
    deviceRef: 'ios-standard',
  });
  assert.equal(ios.provider, 'browserstack');
  assert.equal(ios.device, 'iPhone 17 Pro-26');
  assert.equal(ios.deviceRef, 'ios-standard');

  assert.throws(
    () => resolveMobileTarget(manifest, { platform: 'android', deviceRef: 'ios-standard' }),
    /platform ios/
  );
  assert.throws(
    () => resolveMobileTarget(manifest, { platform: 'ios', deviceRef: 'missing' }),
    /Unknown device ref/
  );
  assert.throws(
    () => resolveMobileTarget(manifest, { platform: 'ios', device: 'raw-device' }),
    /provider is required/
  );
  const browser = resolveBrowserTarget(manifest, { browserRef: 'chromium-desktop' });
  assert.equal(browser.provider, 'browserstack');
  assert.equal(browser.capabilities.sessionType, 'automate');
  assert.throws(() => resolveBrowserTarget(manifest, { browserRef: 'webkit' }), /Unknown browser/);
});

test('discovers and validates cloud mobile flows with caps and exclusions', (t) => {
  const manifest = loadDeviceCloudManifest(MANIFEST_PATH);
  const root = tempDir(t);
  writeFlowFixture(root, manifest, [
    'hello-world.yaml',
    'api-health.yaml',
    'tablet.yaml',
    'perf-scroll.yaml',
  ]);
  assert.deepEqual(discoverMobileFlows({ root, manifest }), [
    'api-health.yaml',
    'hello-world.yaml',
  ]);
  assert.deepEqual(
    validateFlowSelection({ flows: ['hello-world', 'api-health.yaml'], root, manifest }),
    ['hello-world.yaml', 'api-health.yaml']
  );
  assert.throws(() => validateFlowSelection({ flows: ['tablet'], root, manifest }), /excluded/);
  assert.throws(
    () => validateFlowSelection({ flows: ['../hello-world'], root, manifest }),
    /top-level flow id/
  );
  assert.throws(
    () => validateFlowSelection({ flows: ['missing-flow'], root, manifest }),
    /does not exist/
  );
  assert.throws(
    () =>
      validateFlowSelection({
        flows: ['hello-world', 'api-health'],
        root,
        manifest: {
          ...manifest,
          caps: { ...manifest.caps, mobileFlowsPerPlatform: 1 },
        },
        enforceCaps: true,
      }),
    /cap is 1/
  );
});

test('parse timeout files and overrides safely', (t) => {
  const dir = tempDir(t);
  const file = path.join(dir, 'timeouts.env');
  fs.writeFileSync(file, '# comment\nTIMEOUT_FAST=5000\nTIMEOUT_SLOWEST=20000\n');
  assert.deepEqual(parseTimeoutEnvFile(file), {
    TIMEOUT_FAST: '5000',
    TIMEOUT_SLOWEST: '20000',
  });
  assert.deepEqual(parseTimeoutOverrides(['TIMEOUT_SLOWEST=120000']), {
    TIMEOUT_SLOWEST: '120000',
  });
  assert.throws(() => parseTimeoutOverrides(['TIMEOUT_SLOWEST=abc']), /milliseconds/);
  assert.throws(() => parseTimeoutOverrides(['BAD=1']), /Invalid timeout key/);
});

test('prepares a cloud suite copy with tunnel host rewrite and zip archive', (t) => {
  const manifest = loadDeviceCloudManifest(MANIFEST_PATH);
  const root = tempDir(t);
  writeFlowFixture(root, manifest, ['hello-world.yaml']);
  const workDir = tempDir(t, 'device-cloud-suite-work-');
  const zipCheck = spawnSync('zip', ['-v'], { encoding: 'utf8' });
  if (zipCheck.error) {
    t.skip('zip command is unavailable');
    return;
  }
  const prepared = prepareMobileSuite({
    root,
    manifest,
    providerEntry: { tunnelHost: 'bs-local.com' },
    workDir,
  });
  assert.equal(fs.existsSync(prepared.zipPath), true);
  const rewritten = fs.readFileSync(
    path.join(workDir, 'suite', 'shared', 'connect-dev-client-launcher.yaml'),
    'utf8'
  );
  assert.equal(rewritten.includes('http://bs-local.com:8081'), true);
  assert.equal(rewritten.includes('localhost:8081'), false);
  assert.equal(rewritten.includes('10.0.2.2:8081'), false);
});

test('busy gating detects active nightly and PR cloud runs and ignores current/completed runs', () => {
  const runs = [
    { id: 1, path: '.github/workflows/nightly-e2e.yml', status: 'in_progress' },
    { id: 2, path: '.github/workflows/nightly-e2e.yml', status: 'completed' },
    { id: 3, path: '.github/workflows/ci.yml', status: 'in_progress' },
    { id: 4, path: '.github/workflows/pr-e2e.yml', status: 'queued' },
  ];
  const busy = evaluateCloudBusy({ runs, currentRunId: '99' });
  assert.equal(busy.busy, true);
  assert.deepEqual(busy.activeRunIds, ['1', '4']);
  const current = evaluateCloudBusy({ runs, currentRunId: '1' });
  assert.deepEqual(current.activeRunIds, ['4']);
  assert.equal(
    evaluateCloudBusy({ runs, currentRunId: '1', workflows: ['nightly-e2e.yml'] }).busy,
    false
  );
});

test('busy check fetches workflow runs and tolerates a not-yet-created PR workflow', async () => {
  const requests = [];
  const runs = await fetchActiveCloudWorkflowRuns({
    repo: 'podverse/podverse',
    token: 'fixture-token-not-real',
    fetchImpl: async (url, init) => {
      requests.push({ url, init });
      if (url.includes('pr-e2e.yml')) {
        return { status: 404, ok: false, json: async () => ({}) };
      }
      return {
        status: 200,
        ok: true,
        json: async () => ({
          workflow_runs: [
            { id: 11, path: '.github/workflows/nightly-e2e.yml', status: 'in_progress' },
          ],
        }),
      };
    },
  });
  assert.equal(requests.length, 2);
  assert.equal(requests[0].init.headers.Authorization, 'Bearer fixture-token-not-real');
  assert.equal(runs.length, 1);
  await assert.rejects(
    () =>
      fetchActiveCloudWorkflowRuns({
        repo: 'podverse/podverse',
        token: 'fixture-token-not-real',
        fetchImpl: async () => ({
          status: 403,
          ok: false,
          json: async () => ({ message: 'secret-response-must-not-leak' }),
        }),
      }),
    (error) => {
      assert.equal(error.message.includes('403'), true);
      assert.equal(error.message.includes('secret-response-must-not-leak'), false);
      return true;
    }
  );
});

test('runs a provider-neutral mobile build, downloads artifacts, and writes normalized outputs', async (t) => {
  const manifest = loadDeviceCloudManifest(MANIFEST_PATH);
  const outputDir = tempDir(t);
  const { provider, calls } = fakeProvider({ downloadErrorOn: 'network-log' });
  let tick = 0;
  const outcome = await runDeviceCloud({
    manifest,
    provider,
    providerEntry: manifest.providers.browserstack,
    platform: 'ios',
    device: 'iPhone 17 Pro-26',
    appUrl: 'bs://app-1',
    suiteUrl: 'bs://suite-1',
    flows: ['hello-world.yaml'],
    local: true,
    localIdentifier: 'podverse-test-1',
    tunnelBinary: '/tmp/BrowserStackLocal',
    envVariables: { TIMEOUT_SLOWEST: '120000' },
    outputDir,
    sleep: async () => {},
    now: () => {
      tick += 1000;
      return tick;
    },
  });
  assert.equal(outcome.exitCode, 0);
  assert.equal(outcome.result.status, 'passed');
  assert.equal(outcome.result.counts.passed, 1);
  assert.equal(
    calls.some((call) => call.method === 'startBuild'),
    true
  );
  assert.equal(
    calls.some((call) => call.method === 'stopTunnel'),
    true
  );
  const start = calls.find((call) => call.method === 'startBuild').request;
  assert.equal(start.localIdentifier, 'podverse-test-1');
  assert.deepEqual(start.execute, ['hello-world.yaml']);
  assert.equal(start.envVariables.TIMEOUT_SLOWEST, '120000');

  const manifestJson = JSON.parse(fs.readFileSync(path.join(outputDir, 'manifest.json'), 'utf8'));
  assert.equal(manifestJson.job, 'mobile-ios');
  assert.equal(manifestJson.fragments[0].adapter, 'mobile-failures');
  assert.equal(manifestJson.fragments[0].suiteId, 'mobile-ios');
  assert.equal(manifestJson.fragments[0].path, 'reports/mobile/failures.json');
  const failures = JSON.parse(
    fs.readFileSync(path.join(outputDir, 'reports/mobile/failures.json'), 'utf8')
  );
  assert.equal(failures.slots['ios-phone'].runner, 'device-cloud');
  assert.equal(failures.slots['ios-phone'].counts.passed, 1);
  assert.equal(fs.existsSync(path.join(outputDir, 'device-cloud-result.json')), true);
  assert.equal(fs.existsSync(path.join(outputDir, 'reports/mobile/index.html')), true);
  const result = JSON.parse(
    fs.readFileSync(path.join(outputDir, 'device-cloud-result.json'), 'utf8')
  );
  assert.equal(result.flows[0].artifacts.deviceLog.includes('raw/flows/'), true);
  assert.equal(result.flows[0].artifacts.screenshots.includes('raw/flows/'), true);
  assert.equal(Object.hasOwn(result.flows[0].artifacts, 'networkLog'), false);
  assert.equal(fs.existsSync(path.join(outputDir, result.flows[0].artifacts.deviceLog)), true);
});

test('fetches an existing completed build by id and writes the same normalized outputs', async (t) => {
  const outputDir = tempDir(t);
  const { provider } = fakeProvider();
  let tick = 0;
  const result = await fetchDeviceCloudBuild({
    provider,
    providerName: 'browserstack',
    platform: 'ios',
    device: 'iPhone 17 Pro-26',
    buildId: 'build-1',
    outputDir,
    sleep: async () => {},
    now: () => {
      tick += 1000;
      return tick;
    },
  });
  assert.equal(result.status, 'passed');
  assert.equal(result.counts.passed, 1);
  assert.equal(fs.existsSync(path.join(outputDir, 'manifest.json')), true);
  assert.equal(fs.existsSync(path.join(outputDir, 'reports/mobile/failures.json')), true);
});

test('failed builds produce a failed normalized fragment and do not cancel a terminal build', async (t) => {
  const manifest = loadDeviceCloudManifest(MANIFEST_PATH);
  const outputDir = tempDir(t);
  const { provider, calls } = fakeProvider({
    buildSequence: [
      { id: 'build-1', status: 'failed', durationSeconds: 4, devices: [], sessions: [] },
    ],
  });
  const outcome = await runDeviceCloud({
    manifest,
    provider,
    providerEntry: manifest.providers.browserstack,
    platform: 'android',
    device: 'Google Pixel 10 Pro-16.0',
    appUrl: 'bs://app-1',
    suiteUrl: 'bs://suite-1',
    flows: ['hello-world.yaml'],
    local: false,
    outputDir,
    sleep: async () => {},
  });
  assert.equal(outcome.exitCode, 1);
  assert.equal(outcome.result.status, 'failed');
  assert.equal(outcome.result.counts.total, 1);
  assert.equal(outcome.result.counts.failed, 1);
  assert.equal(
    calls.some((call) => call.method === 'cancelBuild'),
    false
  );
  const manifestJson = JSON.parse(fs.readFileSync(path.join(outputDir, 'manifest.json'), 'utf8'));
  assert.equal(manifestJson.job, 'mobile-android');
  const failures = JSON.parse(
    fs.readFileSync(path.join(outputDir, 'reports/mobile/failures.json'), 'utf8')
  );
  assert.equal(failures.slots['android-phone'].failed[0].flow, 'Device-cloud run');
});

test('times out pending builds, cancels them, and still writes a failure fragment', async (t) => {
  const manifest = loadDeviceCloudManifest(MANIFEST_PATH);
  const outputDir = tempDir(t);
  const { provider, calls } = fakeProvider({
    buildSequence: [
      { id: 'build-1', status: 'queued', durationSeconds: 0, devices: [], sessions: [] },
    ],
  });
  let tick = 0;
  const outcome = await runDeviceCloud({
    manifest,
    provider,
    providerEntry: manifest.providers.browserstack,
    platform: 'ios',
    device: 'iPhone 17 Pro-26',
    appUrl: 'bs://app-1',
    suiteUrl: 'bs://suite-1',
    flows: ['hello-world.yaml'],
    local: false,
    outputDir,
    timeoutMs: 1,
    sleep: async () => {},
    now: () => {
      tick += 1000;
      return tick;
    },
  });
  assert.equal(outcome.exitCode, 1);
  assert.equal(outcome.result.status, 'failed');
  assert.equal(
    calls.some((call) => call.method === 'cancelBuild'),
    true
  );
  assert.equal(fs.existsSync(path.join(outputDir, 'manifest.json')), true);
});

test('internal build gate handles fingerprint matches, 7-day cooldown, and force', () => {
  const fingerprint = 'fp-current';
  const build = {
    id: 'build-1',
    status: 'FINISHED',
    platform: 'ios',
    buildProfile: 'internal',
    completedAt: '2026-12-20T00:00:00.000Z',
    artifacts: { buildUrl: 'https://example.invalid/app.ipa' },
  };
  const matched = evaluateInternalBuildGate({
    platform: 'ios',
    currentFingerprint: fingerprint,
    matchingBuilds: [{ ...build, fingerprintHash: fingerprint }],
    recentBuilds: [build],
    now: '2026-12-21T00:00:00.000Z',
  });
  assert.equal(matched.shouldBuild, false);
  assert.equal(matched.reason, 'fingerprint-match');

  const cooldown = evaluateInternalBuildGate({
    platform: 'ios',
    currentFingerprint: fingerprint,
    matchingBuilds: [],
    recentBuilds: [build],
    now: '2026-12-21T00:00:00.000Z',
  });
  assert.equal(cooldown.shouldBuild, false);
  assert.equal(cooldown.reason, 'cooldown-active');

  const forced = evaluateInternalBuildGate({
    platform: 'ios',
    currentFingerprint: fingerprint,
    matchingBuilds: [],
    recentBuilds: [build],
    now: '2026-12-21T00:00:00.000Z',
    force: true,
  });
  assert.equal(forced.shouldBuild, true);
  assert.equal(forced.reason, 'force-cooldown-bypass');

  const stale = evaluateInternalBuildGate({
    platform: 'ios',
    currentFingerprint: fingerprint,
    matchingBuilds: [],
    recentBuilds: [build],
    now: '2026-12-28T00:00:00.000Z',
  });
  assert.equal(stale.shouldBuild, true);
  assert.equal(stale.reason, 'needs-build');

  const newest = selectEasBuildForFingerprint(
    [
      { ...build, id: 'older', completedAt: '2026-12-01T00:00:00.000Z' },
      { ...build, id: 'newer', completedAt: '2026-12-20T00:00:00.000Z' },
      { ...build, id: 'android', platform: 'android' },
      { ...build, id: 'not-finished', status: 'ERRORED' },
    ],
    { platform: 'ios', fingerprint }
  );
  assert.equal(newest.id, 'newer');
  assert.equal(selectEasBuildForFingerprint([build], { platform: 'android', fingerprint }), null);
});

test('BrowserStack upload cache validates platform, fingerprint, and expiry', () => {
  const cache = {
    platform: 'ios',
    fingerprint: 'fp-1',
    appUrl: 'bs://app-1',
    uploadedAt: '2026-12-26T00:00:00Z',
    expiry: '2027-01-25T00:00:00Z',
    easBuildId: 'build-1',
  };
  assert.equal(
    evaluateAppCache(cache, {
      platform: 'ios',
      fingerprint: 'fp-1',
      now: '2026-12-27T00:00:00Z',
    }).usable,
    true
  );
  assert.equal(
    evaluateAppCache(cache, {
      platform: 'ios',
      fingerprint: 'fp-2',
      now: '2026-12-27T00:00:00Z',
    }).reason,
    'fingerprint-mismatch'
  );
  assert.equal(
    evaluateAppCache(cache, {
      platform: 'ios',
      fingerprint: 'fp-1',
      now: '2027-01-26T00:00:00Z',
    }).reason,
    'expired'
  );
  assert.equal(
    evaluateAppCache(null, {
      platform: 'ios',
      fingerprint: 'fp-1',
      now: '2026-12-27T00:00:00Z',
    }).reason,
    'missing'
  );
});

test('CLI plan resolves mobile and browser selections without provider calls', async () => {
  const mobile = await runCli([
    'plan',
    '--manifest',
    MANIFEST_PATH,
    '--root',
    REPO_ROOT,
    '--platform',
    'ios',
    '--device-ref',
    'ios-standard',
    '--flow',
    'hello-world',
  ]);
  assert.equal(mobile.exitCode, 0);
  const mobilePlan = JSON.parse(mobile.output);
  assert.equal(mobilePlan.provider, 'browserstack');
  assert.equal(mobilePlan.device, 'iPhone 17 Pro-26');
  assert.deepEqual(mobilePlan.flows, ['hello-world.yaml']);
  assert.equal(mobilePlan.tunnelHost, 'bs-local.com');

  const web = await runCli([
    'plan',
    '--manifest',
    MANIFEST_PATH,
    '--suite',
    'web',
    '--browser-ref',
    'chromium-desktop',
  ]);
  assert.equal(web.exitCode, 0);
  const webPlan = JSON.parse(web.output);
  assert.equal(webPlan.sessionType, 'automate');
  assert.equal(webPlan.browser, 'chromium');
});
