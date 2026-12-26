import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  basicAuthHeader,
  BROWSERSTACK_PLAN_URL,
  EXPO_USER_INFO_URL,
  probeBrowserStack,
  probeExpo,
  runCli,
  runSetupCheck,
} from './ci-setup-check.mjs';

const USERNAME = 'fixture-bs-user';
const ACCESS_KEY = 'fixture-bs-secret-access-key';
const EXPO_TOKEN = 'fixture-expo-secret-token';

function mockFetch(status, calls) {
  return async (url, options) => {
    calls.push({ url, options });
    return { ok: status >= 200 && status < 300, status };
  };
}

test('browserstack probe authenticates with Basic credentials and prints no secret values', async () => {
  const calls = [];
  const line = await probeBrowserStack({
    env: { BROWSERSTACK_USERNAME: USERNAME, BROWSERSTACK_ACCESS_KEY: ACCESS_KEY },
    fetchImpl: mockFetch(200, calls),
  });
  assert.match(line, /browserstack: plan API authentication ok/);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, BROWSERSTACK_PLAN_URL);
  assert.equal(calls[0].options.headers.Authorization, basicAuthHeader(USERNAME, ACCESS_KEY));
  assert.doesNotMatch(line, new RegExp(ACCESS_KEY));
  assert.doesNotMatch(line, new RegExp(USERNAME));
});

test('browserstack probe fails closed on missing credentials or HTTP errors', async () => {
  await assert.rejects(
    () => probeBrowserStack({ env: {}, fetchImpl: mockFetch(200, []) }),
    /Missing required credential environment variable: BROWSERSTACK_USERNAME/
  );
  await assert.rejects(
    () =>
      probeBrowserStack({
        env: { BROWSERSTACK_USERNAME: USERNAME, BROWSERSTACK_ACCESS_KEY: ACCESS_KEY },
        fetchImpl: mockFetch(401, []),
      }),
    /HTTP 401/
  );
});

test('expo probe uses the bearer token and prints no secret values', async () => {
  const calls = [];
  const line = await probeExpo({
    env: { EXPO_TOKEN },
    fetchImpl: mockFetch(200, calls),
  });
  assert.match(line, /expo: auth API authentication ok/);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, EXPO_USER_INFO_URL);
  assert.equal(calls[0].options.headers.Authorization, `Bearer ${EXPO_TOKEN}`);
  assert.doesNotMatch(line, new RegExp(EXPO_TOKEN));
});

test('expo probe fails closed on missing token or HTTP errors', async () => {
  await assert.rejects(
    () => probeExpo({ env: {}, fetchImpl: mockFetch(200, []) }),
    /Missing required credential environment variable: EXPO_TOKEN/
  );
  await assert.rejects(
    () => probeExpo({ env: { EXPO_TOKEN }, fetchImpl: mockFetch(401, []) }),
    /HTTP 401/
  );
});

test('runSetupCheck probes both providers through the shared wrapper in order', () => {
  const calls = [];
  const stdout = [];
  const stderr = [];
  runSetupCheck({
    cwd: '/repo',
    env: { OPENBAO_ADDR: 'https://openbao.example' },
    spawnImpl: (command, args, options) => {
      calls.push({ command, args, options });
      return { status: 0, stdout: 'provider ok\n', stderr: 'loaded credential(s)\n' };
    },
    scriptPath: '/repo/scripts/ci/ci-setup-check.mjs',
    stdout: { write: (text) => stdout.push(text) },
    stderr: { write: (text) => stderr.push(text) },
  });
  assert.equal(calls.length, 2);
  assert.deepEqual(
    calls.map((call) => call.args[4]),
    ['browserstack', 'expo']
  );
  assert.equal(calls[0].args[0], '/repo/org-shared/scripts/testing/openbao-provider-wrapper.mjs');
  assert.equal(calls[0].args[2], '/repo/scripts/ci/device-cloud-manifest.json');
  assert.match(stdout.join(''), /provider ok/);
  assert.match(stderr.join(''), /loaded credential/);
});

test('runSetupCheck fails when a provider probe exits non-zero', () => {
  assert.throws(
    () =>
      runSetupCheck({
        cwd: '/repo',
        spawnImpl: () => ({ status: 1, stdout: '', stderr: 'openbao failed\n' }),
        scriptPath: '/repo/scripts/ci/ci-setup-check.mjs',
        stdout: { write() {} },
        stderr: { write() {} },
      }),
    /Setup probe failed for provider browserstack/
  );
});

test('runCli routes probe mode and rejects unexpected arguments', async () => {
  const chunks = [];
  const status = await runCli(['--probe', 'expo'], {
    env: { EXPO_TOKEN },
    fetchImpl: mockFetch(200, []),
    stdout: { write: (text) => chunks.push(text) },
  });
  assert.equal(status, 0);
  assert.match(chunks.join(''), /expo: auth API/);
  await assert.rejects(
    () => runCli(['--unknown'], { stdout: { write() {} } }),
    /Usage: node scripts\/ci\/ci-setup-check\.mjs/
  );
});
