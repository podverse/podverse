#!/usr/bin/env node
// Fast CI setup probe: verify OpenBao OIDC credential loading through the shared provider
// wrapper and make read-only provider API calls without starting a test stack or device run.
// Prints only safe status lines; never prints credential values or response bodies.

import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const BROWSERSTACK_PLAN_URL = 'https://api-cloud.browserstack.com/app-automate/plan.json';
export const EXPO_USER_INFO_URL = 'https://api.expo.dev/v2/auth/userInfo';
export const SETUP_PROVIDERS = ['browserstack', 'expo'];

function requireEnv(env, name) {
  const value = env[name];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Missing required credential environment variable: ${name}`);
  }
  return value.trim();
}

function networkError(error, label) {
  const code = error?.cause?.code || error?.code || error?.name || 'network error';
  return new Error(`${label} request failed: ${code}`);
}

export function basicAuthHeader(username, accessKey) {
  return `Basic ${Buffer.from(`${username}:${accessKey}`, 'utf8').toString('base64')}`;
}

export async function probeBrowserStack({ env = process.env, fetchImpl = globalThis.fetch } = {}) {
  const username = requireEnv(env, 'BROWSERSTACK_USERNAME');
  const accessKey = requireEnv(env, 'BROWSERSTACK_ACCESS_KEY');
  let response;
  try {
    response = await fetchImpl(BROWSERSTACK_PLAN_URL, {
      method: 'GET',
      headers: {
        Authorization: basicAuthHeader(username, accessKey),
        Accept: 'application/json',
      },
    });
  } catch (error) {
    throw networkError(error, 'BrowserStack plan');
  }
  if (!response.ok) {
    throw new Error(`BrowserStack plan request failed with HTTP ${response.status}`);
  }
  return 'browserstack: plan API authentication ok (HTTP 200)';
}

export async function probeExpo({ env = process.env, fetchImpl = globalThis.fetch } = {}) {
  const token = requireEnv(env, 'EXPO_TOKEN');
  let response;
  try {
    response = await fetchImpl(EXPO_USER_INFO_URL, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });
  } catch (error) {
    throw networkError(error, 'Expo auth');
  }
  if (!response.ok) {
    throw new Error(`Expo auth/userInfo request failed with HTTP ${response.status}`);
  }
  return 'expo: auth API authentication ok (HTTP 200)';
}

export function runSetupCheck({
  cwd = process.cwd(),
  env = process.env,
  spawnImpl = spawnSync,
  scriptPath = fileURLToPath(import.meta.url),
  stdout = process.stdout,
  stderr = process.stderr,
} = {}) {
  const root = path.resolve(cwd);
  const wrapper = path.join(root, 'org-shared/scripts/testing/openbao-provider-wrapper.mjs');
  const manifest = path.join(root, 'scripts/ci/device-cloud-manifest.json');
  for (const provider of SETUP_PROVIDERS) {
    const result = spawnImpl(
      process.execPath,
      [
        wrapper,
        '--manifest',
        manifest,
        '--provider',
        provider,
        '--',
        process.execPath,
        scriptPath,
        '--probe',
        provider,
      ],
      { cwd: root, env, encoding: 'utf8' }
    );
    if (result.stdout) stdout.write(result.stdout);
    if (result.stderr) stderr.write(result.stderr);
    if (result.status !== 0) {
      throw new Error(`Setup probe failed for provider ${provider} (exit ${result.status ?? 1})`);
    }
  }
}

export async function runCli(argv = process.argv.slice(2), options = {}) {
  const { stdout = process.stdout } = options;
  if (argv[0] === '--probe') {
    const provider = argv[1];
    if (provider === 'browserstack') {
      stdout.write(`${await probeBrowserStack(options)}\n`);
      return 0;
    }
    if (provider === 'expo') {
      stdout.write(`${await probeExpo(options)}\n`);
      return 0;
    }
    throw new Error(`Unknown setup probe provider: ${provider ?? '(missing)'}`);
  }
  if (argv.length > 0) {
    throw new Error('Usage: node scripts/ci/ci-setup-check.mjs');
  }
  runSetupCheck(options);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = await runCli();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`ci-setup-check: ${message}\n`);
    process.exitCode = 1;
  }
}
