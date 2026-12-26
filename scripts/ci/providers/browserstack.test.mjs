import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { test } from 'node:test';

import {
  BROWSERSTACK_API_BASE,
  BrowserStackError,
  browserstackTunnelArgs,
  buildMaestroStartRequest,
  createBrowserStackProvider,
  extractArtifactLinks,
  mapRunStatus,
  normalizeBuild,
  normalizeSession,
  parseAppUploadResponse,
  parseBrowserStackDate,
  parseBuildStartResponse,
  parseSuiteUploadResponse,
  readCredentials,
  startBrowserStackTunnel,
} from './browserstack.mjs';

const FAKE_ENV = {
  BROWSERSTACK_USERNAME: 'fixture-user-not-real',
  BROWSERSTACK_ACCESS_KEY: 'fixture-key-not-real',
};

const APP_UPLOAD_FIXTURE = {
  app_name: 'podverse-next-5.6.0-43-internal-ios.ipa',
  app_url: 'bs://c9e95c90453b7eac464827965ce24806d5a0eeef',
  app_version: '5.6.0',
  app_id: 'c9e95c90453b7eac464827965ce24806d5a0eeef',
  uploaded_at: '2026-12-26 00:53:39 UTC',
  expiry: '2027-01-25 00:53:39 UTC',
};

const SUITE_UPLOAD_FIXTURE = {
  test_suite_name: 'suite43.zip',
  test_suite_url: 'bs://e51126532fe57be15260a888d94d1e5f28935407',
  test_suite_id: 'e51126532fe57be15260a888d94d1e5f28935407',
  uploaded_at: '2026-12-26 00:53:41 UTC',
  expiry: '2027-01-25 00:53:41 UTC',
  framework: 'maestro',
};

const PASSED_BUILD_FIXTURE = {
  id: '9b41cc8fe1afd6e15df04ba394879dde278ac8d9',
  framework: 'maestro',
  duration: 138,
  status: 'passed',
  start_time: '2026-12-26 01:18:15 UTC',
  project: 'podverse-device-cloud-ios43-nolazy',
  app_details: { name: 'podverse-next-5.6.0-43-internal-ios.ipa' },
  test_suite_details: { name: 'suite43.zip' },
  devices: [
    {
      device: 'iPhone 17 Pro',
      os: 'ios',
      os_version: '26.6',
      sessions: [
        {
          id: 'a48b597e7ca18fab2d4ad02bd1d3c3033b22e254',
          status: 'passed',
          duration: 121,
        },
      ],
    },
  ],
};

function passedSessionFixture() {
  return {
    id: 'a48b597e7ca18fab2d4ad02bd1d3c3033b22e254',
    name: 'iPhone 17 Pro',
    status: 'passed',
    duration: 121,
    device: 'iPhone 17 Pro',
    os: 'ios',
    os_version: '26.6',
    build_hashed_id: '9b41cc8fe1afd6e15df04ba394879dde278ac8d9',
    reason: '',
    testcases: {
      count: 1,
      status: { passed: 1 },
      data: [
        {
          class: 'hello-world',
          testcases: [
            {
              name: 'hello-world',
              status: 'passed',
              duration: 86.168,
              id: 'a48b597e7ca18fab2d4ad02bd1d3c3033b22e254bc8ce2dc',
              device_log:
                'https://api.browserstack.com/app-automate/maestro/builds/9b41/sessions/tests/a48/devicelogs',
              network_log:
                'https://api.browserstack.com/app-automate/maestro/builds/9b41/sessions/tests/a48/networklogs',
              maestro_commands:
                'https://api.browserstack.com/app-automate/maestro/builds/9b41/sessions/tests/a48/commandlogs',
              maestro_log:
                'https://api.browserstack.com/app-automate/maestro/builds/9b41/sessions/tests/a48/maestrologs',
              screenshots:
                'https://api.browserstack.com/app-automate/maestro/builds/9b41/sessions/tests/a48/maestroScreenshot',
              video:
                'https://api.browserstack.com/app-automate/maestro/builds/9b41/sessions/tests/a48/video#t=13,100',
              crash_logs_count: 0,
            },
          ],
        },
      ],
    },
  };
}

test('maps BrowserStack build/test statuses and parses dates', () => {
  assert.equal(mapRunStatus('passed'), 'passed');
  assert.equal(mapRunStatus('running'), 'running');
  assert.equal(mapRunStatus('queued'), 'queued');
  assert.equal(mapRunStatus('timedout'), 'failed');
  assert.equal(mapRunStatus('cancelled'), 'cancelled');
  assert.equal(mapRunStatus('skipped'), 'skipped');
  assert.equal(mapRunStatus('something-else'), 'unknown');
  assert.equal(parseBrowserStackDate('2026-12-26 00:53:39 UTC'), '2026-12-26T00:53:39Z');
  assert.equal(parseBrowserStackDate('2026-12-26 01:18:32 +0000'), '2026-12-26T01:18:32.000Z');
  assert.equal(parseBrowserStackDate('not-a-date'), null);
});

test('parses upload responses and rejects malformed references', () => {
  assert.deepEqual(parseAppUploadResponse(APP_UPLOAD_FIXTURE), {
    url: 'bs://c9e95c90453b7eac464827965ce24806d5a0eeef',
    id: 'c9e95c90453b7eac464827965ce24806d5a0eeef',
    name: 'podverse-next-5.6.0-43-internal-ios.ipa',
    framework: null,
    uploadedAt: '2026-12-26T00:53:39Z',
    expiry: '2027-01-25T00:53:39Z',
    version: '5.6.0',
  });
  assert.deepEqual(parseSuiteUploadResponse(SUITE_UPLOAD_FIXTURE), {
    url: 'bs://e51126532fe57be15260a888d94d1e5f28935407',
    id: 'e51126532fe57be15260a888d94d1e5f28935407',
    name: 'suite43.zip',
    framework: 'maestro',
    uploadedAt: '2026-12-26T00:53:41Z',
    expiry: '2027-01-25T00:53:41Z',
  });
  assert.equal(parseBuildStartResponse({ message: 'Success', build_id: 'abc123' }), 'abc123');
  assert.throws(() => parseAppUploadResponse({ app_url: 'http://unsafe' }), BrowserStackError);
  assert.throws(() => parseSuiteUploadResponse({}), BrowserStackError);
  assert.throws(() => parseBuildStartResponse({}), BrowserStackError);
});

test('builds a validated provider-neutral Maestro start request', () => {
  const request = buildMaestroStartRequest({
    platform: 'ios',
    appUrl: APP_UPLOAD_FIXTURE.app_url,
    testSuiteUrl: SUITE_UPLOAD_FIXTURE.test_suite_url,
    device: 'iPhone 17 Pro-26',
    local: true,
    localIdentifier: 'podverse-ci-123',
    execute: ['hello-world.yaml'],
    project: 'podverse-nightly',
    envVariables: { TIMEOUT_SLOWEST: '120000' },
  });
  assert.equal(request.path, '/ios/build');
  assert.deepEqual(request.body, {
    app: APP_UPLOAD_FIXTURE.app_url,
    testSuite: SUITE_UPLOAD_FIXTURE.test_suite_url,
    devices: ['iPhone 17 Pro-26'],
    local: 'true',
    project: 'podverse-nightly',
    execute: ['hello-world.yaml'],
    deviceLogs: true,
    networkLogs: true,
    maestroVersion: '2.12.0',
    localIdentifier: 'podverse-ci-123',
    setEnvVariables: { TIMEOUT_SLOWEST: '120000' },
  });
  assert.throws(
    () => buildMaestroStartRequest({ platform: 'windows', appUrl: APP_UPLOAD_FIXTURE.app_url }),
    BrowserStackError
  );
  assert.throws(
    () =>
      buildMaestroStartRequest({
        platform: 'ios',
        appUrl: APP_UPLOAD_FIXTURE.app_url,
        testSuiteUrl: SUITE_UPLOAD_FIXTURE.test_suite_url,
        device: 'iPhone 17 Pro-26',
        execute: ['../shared/escape.yaml'],
      }),
    BrowserStackError
  );
});

test('normalizes build and session fixtures into provider-neutral flows and artifact links', () => {
  const build = normalizeBuild(PASSED_BUILD_FIXTURE);
  assert.equal(build.status, 'passed');
  assert.equal(build.rawStatus, 'passed');
  assert.equal(build.durationSeconds, 138);
  assert.equal(build.sessions.length, 1);
  assert.equal(build.sessions[0].id, 'a48b597e7ca18fab2d4ad02bd1d3c3033b22e254');

  const session = normalizeSession(passedSessionFixture());
  assert.equal(session.status, 'passed');
  assert.equal(session.device, 'iPhone 17 Pro');
  assert.equal(session.flows.length, 1);
  assert.equal(session.flows[0].name, 'hello-world');
  assert.equal(session.flows[0].groupName, 'hello-world');
  assert.equal(session.flows[0].status, 'passed');
  assert.equal(
    session.flows[0].artifacts.video,
    'https://api.browserstack.com/app-automate/maestro/builds/9b41/sessions/tests/a48/video#t=13,100'
  );
  assert.equal(session.flows[0].artifacts.networkLog.length > 0, true);
  assert.deepEqual(extractArtifactLinks({ maestro_log: 'javascript:alert(1)', device_log: 5 }), {});
});

test('provider API calls use BrowserStack auth and sanitize errors without leaking responses', async () => {
  const requests = [];
  const responses = [
    { status: 200, body: APP_UPLOAD_FIXTURE },
    { status: 200, body: SUITE_UPLOAD_FIXTURE },
    { status: 200, body: { message: 'Success', build_id: 'build-1' } },
    { status: 200, body: PASSED_BUILD_FIXTURE },
    { status: 200, body: passedSessionFixture() },
    { status: 200, body: { message: 'Success' } },
    { status: 401, body: { errors: ['fixture-secret-body-must-not-leak'] } },
  ];
  const fetchImpl = async (url, init = {}) => {
    requests.push({ url, init });
    const next = responses.shift();
    assert.ok(next, `unexpected request: ${url}`);
    return {
      ok: next.status >= 200 && next.status < 300,
      status: next.status,
      text: async () => JSON.stringify(next.body),
      arrayBuffer: async () => new TextEncoder().encode('artifact-bytes').buffer,
    };
  };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'browserstack-provider-'));
  const appFile = path.join(dir, 'app.ipa');
  const suiteFile = path.join(dir, 'suite.zip');
  fs.writeFileSync(appFile, 'fixture-app');
  fs.writeFileSync(suiteFile, 'fixture-suite');
  try {
    const provider = createBrowserStackProvider({
      env: FAKE_ENV,
      fetchImpl,
      apiBaseUrl: `${BROWSERSTACK_API_BASE}/`,
    });
    const app = await provider.uploadApp({ filePath: appFile });
    assert.equal(app.url, APP_UPLOAD_FIXTURE.app_url);
    const suite = await provider.uploadTestSuite({ filePath: suiteFile });
    assert.equal(suite.url, SUITE_UPLOAD_FIXTURE.test_suite_url);
    const buildId = await provider.startBuild({
      platform: 'ios',
      appUrl: app.url,
      testSuiteUrl: suite.url,
      device: 'iPhone 17 Pro-26',
      localIdentifier: 'podverse-ci',
      execute: ['hello-world.yaml'],
      envVariables: { TIMEOUT_SLOWEST: '120000' },
    });
    assert.equal(buildId, 'build-1');
    const build = await provider.getBuild(buildId);
    assert.equal(build.status, 'passed');
    const session = await provider.getSession(buildId, 'a48b597e7ca18fab2d4ad02bd1d3c3033b22e254');
    assert.equal(session.flows[0].name, 'hello-world');
    await provider.cancelBuild(buildId);
    assert.equal(requests[0].init.method, 'POST');
    assert.ok(requests[0].init.headers.Authorization.startsWith('Basic '));
    assert.equal(requests[0].init.body instanceof FormData, true);
    assert.equal(requests[2].url, `${BROWSERSTACK_API_BASE}/ios/build`);
    assert.equal(requests[2].init.method, 'POST');
    assert.equal(requests[5].url, `${BROWSERSTACK_API_BASE}/builds/build-1/stop`);

    await assert.rejects(
      () => provider.getBuild('denied'),
      (error) => {
        assert.equal(error instanceof BrowserStackError, true);
        assert.equal(error.message.includes('401'), true);
        assert.equal(error.message.includes('fixture-secret-body-must-not-leak'), false);
        assert.equal(error.message.includes(FAKE_ENV.BROWSERSTACK_ACCESS_KEY), false);
        return true;
      }
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('downloads artifacts with auth and strips video hash fragments', async () => {
  const requests = [];
  const provider = createBrowserStackProvider({
    env: FAKE_ENV,
    fetchImpl: async (url, init) => {
      requests.push({ url, init });
      return {
        ok: true,
        status: 200,
        arrayBuffer: async () => new TextEncoder().encode('video-or-log').buffer,
      };
    },
  });
  const buffer = await provider.downloadArtifact('https://api.browserstack.com/video#t=13,100');
  assert.equal(buffer.toString(), 'video-or-log');
  assert.equal(requests[0].url, 'https://api.browserstack.com/video');
  assert.ok(requests[0].init.headers.Authorization.startsWith('Basic '));
  await assert.rejects(() => provider.downloadArtifact('file:///etc/passwd'), BrowserStackError);
});

test('requires only documented credential env names', () => {
  assert.throws(
    () => readCredentials({ BROWSERSTACK_USERNAME: 'only-user' }),
    (error) => {
      assert.equal(error instanceof BrowserStackError, true);
      assert.match(error.message, /BROWSERSTACK_ACCESS_KEY/);
      assert.equal(error.message.includes('only-user'), false);
      return true;
    }
  );
  assert.deepEqual(readCredentials(FAKE_ENV), {
    username: FAKE_ENV.BROWSERSTACK_USERNAME,
    accessKey: FAKE_ENV.BROWSERSTACK_ACCESS_KEY,
  });
});

test('builds tunnel args and resolves after the BrowserStackLocal success marker', async () => {
  assert.deepEqual(browserstackTunnelArgs({ accessKey: 'k', localIdentifier: 'podverse-ci' }), [
    '--key',
    'k',
    '--local-identifier',
    'podverse-ci',
  ]);
  const spawnCalls = [];
  const fakeSpawn = (binary, args, options) => {
    spawnCalls.push({ binary, args, options });
    const child = new EventEmitter();
    child.pid = 12345;
    child.exitCode = null;
    child.signalCode = null;
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    child.kill = (signal) => {
      child.signalCode = signal;
      child.emit('exit', null, signal);
    };
    setTimeout(() => child.stdout.write('[SUCCESS] You can now access your local server(s)\n'), 0);
    return child;
  };
  const tunnel = await startBrowserStackTunnel({
    binaryPath: '/tmp/BrowserStackLocal',
    localIdentifier: 'podverse-ci',
    credentials: { accessKey: 'fixture-key' },
    spawnImpl: fakeSpawn,
    timeoutMs: 1000,
  });
  assert.equal(spawnCalls.length, 1);
  assert.equal(spawnCalls[0].binary, '/tmp/BrowserStackLocal');
  assert.deepEqual(spawnCalls[0].args, [
    '--key',
    'fixture-key',
    '--local-identifier',
    'podverse-ci',
  ]);
  await tunnel.stop();
});
