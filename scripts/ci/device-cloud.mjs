#!/usr/bin/env node
// Provider-neutral device-cloud CLI and orchestration. Core code speaks in suites, platforms,
// devices/browsers, flows/specs, builds, sessions, artifacts, and normalized report fragments;
// only the provider module declared in the manifest knows vendor API/env details.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const DEVICE_CLOUD_SCHEMA_VERSION = 1;
export const CLOUD_WORKFLOWS = ['nightly-e2e.yml', 'on-demand-e2e.yml'];
export const DEFAULT_MANIFEST_PATH = 'scripts/ci/device-cloud-manifest.json';
export const DEFAULT_MAESTRO_VERSION = '2.12.0';
export const DEFAULT_POLL_INTERVAL_MS = 15000;
export const DEFAULT_HEARTBEAT_INTERVAL_MS = 60000;
export const DEFAULT_RUN_TIMEOUT_MS = 4 * 60 * 60 * 1000;
export const DEFAULT_AVAILABILITY_WAIT_MS = 150000;
export const DEFAULT_AVAILABILITY_POLL_MS = 10000;
export const DEFAULT_TIMEOUT_FILE = 'apps/mobile/e2e/shared/timeouts.env';

const ACTIVE_WORKFLOW_STATUSES = new Set([
  'queued',
  'in_progress',
  'waiting',
  'requested',
  'pending',
]);
const TERMINAL_BUILD_STATUSES = new Set(['passed', 'failed', 'cancelled']);
const ENV_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
const FLOW_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FLOW_FILENAME_PATTERN = /^[a-z0-9][a-z0-9-]*\.yaml$/;
const SAFE_IDENTIFIER_PATTERN = /^[A-Za-z0-9._-]+$/;
const ARTIFACT_FILES = {
  commandsLog: { fileName: 'commands-log.json', optional: true },
  maestroCommands: { fileName: 'maestro-commands.json', optional: false },
  deviceLog: { fileName: 'device.log', optional: false },
  maestroLog: { fileName: 'maestro.log', optional: false },
  screenshots: { fileName: 'screenshots.zip', optional: false },
  video: { fileName: 'video.mp4', optional: false },
  networkLog: { fileName: 'network-log.json', optional: true },
  crashLogs: { fileName: 'crash-logs.json', optional: true },
};
export const ARTIFACT_MODES = ['failures-only', 'all'];
export const SHARD_SPEC_PATTERN = /^([1-9]\d*)\/([1-9]\d*)$/;
export const DEFAULT_ARTIFACT_MODE = 'failures-only';
export const DEFAULT_ARTIFACT_DOWNLOAD_CONCURRENCY = 6;
export const MOBILE_E2E_API_PORT = 4230;
export const MOBILE_E2E_API_PATH = '/api/v2';
const FAILURES_ONLY_SKIPPED_ARTIFACTS = new Set([
  'video',
  'screenshots',
  'deviceLog',
  'networkLog',
  'maestroLog',
  'maestroCommands',
]);

export class DeviceCloudError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DeviceCloudError';
  }
}

export function parseShardSpec(value) {
  const text = asText(value);
  if (text === null) return null;
  const match = SHARD_SPEC_PATTERN.exec(text);
  if (!match) {
    throw new DeviceCloudError('--shard must use <index>/<total> with positive integers.');
  }
  const index = Number(match[1]);
  const total = Number(match[2]);
  if (index > total) {
    throw new DeviceCloudError(`--shard index ${index} exceeds total ${total}.`);
  }
  return { index, total };
}

/** Split a deterministic ordered selection into disjoint, balanced shards. */
export function selectShard(items, shard = null) {
  if (!Array.isArray(items)) {
    throw new DeviceCloudError('Shard selection requires an array.');
  }
  if (shard === null || shard === undefined || shard.total === 1) {
    return [...items];
  }
  return items.filter((_, index) => index % shard.total === shard.index - 1);
}

export function mobileShardJobName(platform, shard = null) {
  if (shard === null || shard === undefined || shard.total === 1) {
    return `mobile-${platform}`;
  }
  return `mobile-${platform}-shard-${shard.index}`;
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function asText(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function normalizeArtifactMode(value, label = 'artifactMode') {
  if (value === undefined || value === null) return DEFAULT_ARTIFACT_MODE;
  if (!ARTIFACT_MODES.includes(value)) {
    throw new DeviceCloudError(`${label} must be failures-only or all.`);
  }
  return value;
}

function requireNonEmptyString(value, label) {
  const text = asText(value);
  if (!text) throw new DeviceCloudError(`${label} must be a non-empty string.`);
  return text;
}

function requirePositiveInteger(value, label) {
  if (!Number.isInteger(value) || value <= 0) {
    throw new DeviceCloudError(`${label} must be a positive integer.`);
  }
  return value;
}

export function validateDeviceCloudManifest(manifest) {
  if (!isPlainObject(manifest)) {
    throw new DeviceCloudError('Device-cloud manifest must be a JSON object.');
  }
  if (manifest.schemaVersion !== DEVICE_CLOUD_SCHEMA_VERSION) {
    throw new DeviceCloudError(
      `Device-cloud manifest schemaVersion must be ${DEVICE_CLOUD_SCHEMA_VERSION}.`
    );
  }
  if (!isPlainObject(manifest.providers) || Object.keys(manifest.providers).length === 0) {
    throw new DeviceCloudError('Device-cloud manifest providers must be a non-empty object.');
  }
  for (const [providerName, provider] of Object.entries(manifest.providers)) {
    if (!isPlainObject(provider)) {
      throw new DeviceCloudError(`Provider ${providerName} must be an object.`);
    }
    requireNonEmptyString(provider.secretPath, `providers.${providerName}.secretPath`);
    if (!isPlainObject(provider.credentials) || Object.keys(provider.credentials).length === 0) {
      throw new DeviceCloudError(`Provider ${providerName} needs credentials mappings.`);
    }
    for (const [logicalKey, envName] of Object.entries(provider.credentials)) {
      if (!logicalKey.trim()) {
        throw new DeviceCloudError(`Provider ${providerName} has an empty credential key.`);
      }
      if (typeof envName !== 'string' || !ENV_NAME_PATTERN.test(envName)) {
        throw new DeviceCloudError(
          `Provider ${providerName} credential ${logicalKey} has an invalid env name.`
        );
      }
    }
    if (provider.adapter !== undefined) {
      requireNonEmptyString(provider.adapter, `providers.${providerName}.adapter`);
      requireNonEmptyString(provider.factory, `providers.${providerName}.factory`);
    }
    if (provider.tunnelHost !== undefined) {
      requireNonEmptyString(provider.tunnelHost, `providers.${providerName}.tunnelHost`);
    }
    if (provider.capabilities !== undefined) {
      if (!isPlainObject(provider.capabilities)) {
        throw new DeviceCloudError(`Provider ${providerName} capabilities must be an object.`);
      }
      const mobile = provider.capabilities.mobile;
      if (mobile !== undefined) {
        if (!isPlainObject(mobile)) {
          throw new DeviceCloudError(
            `Provider ${providerName} mobile capabilities must be an object.`
          );
        }
        if (mobile.framework !== undefined && typeof mobile.framework !== 'string') {
          throw new DeviceCloudError(`Provider ${providerName} mobile framework must be a string.`);
        }
        if (!Array.isArray(mobile.platforms) || mobile.platforms.length === 0) {
          throw new DeviceCloudError(
            `Provider ${providerName} mobile platforms must be a non-empty array.`
          );
        }
        for (const platform of mobile.platforms) {
          if (platform !== 'ios' && platform !== 'android') {
            throw new DeviceCloudError(
              `Provider ${providerName} has unsupported mobile platform: ${platform}`
            );
          }
        }
        if (!Array.isArray(mobile.maestroVersions) || mobile.maestroVersions.length === 0) {
          throw new DeviceCloudError(
            `Provider ${providerName} mobile maestroVersions must be a non-empty array.`
          );
        }
        for (const version of mobile.maestroVersions) {
          requireNonEmptyString(version, `providers.${providerName}.mobile.maestroVersions[]`);
        }
        if (mobile.localTunnel !== undefined && typeof mobile.localTunnel !== 'boolean') {
          throw new DeviceCloudError(`Provider ${providerName} localTunnel must be a boolean.`);
        }
        if (mobile.artifacts !== undefined && !Array.isArray(mobile.artifacts)) {
          throw new DeviceCloudError(`Provider ${providerName} mobile artifacts must be an array.`);
        }
      }
      const web = provider.capabilities.web;
      if (web !== undefined) {
        if (!isPlainObject(web)) {
          throw new DeviceCloudError(
            `Provider ${providerName} web capabilities must be an object.`
          );
        }
        requireNonEmptyString(
          web.sessionType,
          `providers.${providerName}.capabilities.web.sessionType`
        );
        if (!Array.isArray(web.browsers) || web.browsers.length === 0) {
          throw new DeviceCloudError(
            `Provider ${providerName} web browsers must be a non-empty array.`
          );
        }
        for (const browser of web.browsers) {
          requireNonEmptyString(browser, `providers.${providerName}.capabilities.web.browsers[]`);
        }
      }
    }
  }

  if (!isPlainObject(manifest.devices) || Object.keys(manifest.devices).length === 0) {
    throw new DeviceCloudError('Device-cloud manifest devices must be a non-empty object.');
  }
  for (const [deviceRef, entry] of Object.entries(manifest.devices)) {
    if (!isPlainObject(entry)) {
      throw new DeviceCloudError(`Device entry ${deviceRef} must be an object.`);
    }
    const providerName = requireNonEmptyString(entry.provider, `devices.${deviceRef}.provider`);
    const provider = manifest.providers[providerName];
    if (!provider) {
      throw new DeviceCloudError(
        `Device ${deviceRef} references unknown provider ${providerName}.`
      );
    }
    if (entry.platform !== 'ios' && entry.platform !== 'android') {
      throw new DeviceCloudError(`Device ${deviceRef} platform must be ios or android.`);
    }
    requireNonEmptyString(entry.device, `devices.${deviceRef}.device`);
    const platforms = provider.capabilities?.mobile?.platforms;
    if (!Array.isArray(platforms) || !platforms.includes(entry.platform)) {
      throw new DeviceCloudError(
        `Provider ${providerName} does not declare mobile platform ${entry.platform}.`
      );
    }
  }

  if (!isPlainObject(manifest.browsers) || Object.keys(manifest.browsers).length === 0) {
    throw new DeviceCloudError('Device-cloud manifest browsers must be a non-empty object.');
  }
  for (const [browserRef, entry] of Object.entries(manifest.browsers)) {
    if (!isPlainObject(entry)) {
      throw new DeviceCloudError(`Browser entry ${browserRef} must be an object.`);
    }
    const providerName = requireNonEmptyString(entry.provider, `browsers.${browserRef}.provider`);
    const provider = manifest.providers[providerName];
    if (!provider) {
      throw new DeviceCloudError(
        `Browser ${browserRef} references unknown provider ${providerName}.`
      );
    }
    requireNonEmptyString(entry.browser, `browsers.${browserRef}.browser`);
    const webCapabilities = provider.capabilities?.web;
    if (!webCapabilities) {
      throw new DeviceCloudError(`Provider ${providerName} does not declare web capabilities.`);
    }
    if (!webCapabilities.browsers.includes(browserRef)) {
      throw new DeviceCloudError(
        `Provider ${providerName} web capabilities do not include browser ref ${browserRef}.`
      );
    }
  }

  if (!isPlainObject(manifest.suites)) {
    throw new DeviceCloudError('Device-cloud manifest suites must be an object.');
  }
  const mobileSuite = manifest.suites.mobile;
  if (!isPlainObject(mobileSuite)) {
    throw new DeviceCloudError('Device-cloud manifest suites.mobile must be an object.');
  }
  requireNonEmptyString(mobileSuite.flowRoot, 'suites.mobile.flowRoot');
  if (!isPlainObject(mobileSuite.platforms) || Object.keys(mobileSuite.platforms).length === 0) {
    throw new DeviceCloudError('suites.mobile.platforms must be a non-empty object.');
  }
  for (const [platform, entry] of Object.entries(mobileSuite.platforms)) {
    if (platform !== 'ios' && platform !== 'android') {
      throw new DeviceCloudError(`suites.mobile.platforms has unsupported platform: ${platform}`);
    }
    if (!isPlainObject(entry)) {
      throw new DeviceCloudError(`suites.mobile.platforms.${platform} must be an object.`);
    }
    const deviceRef = requireNonEmptyString(
      entry.deviceRef,
      `suites.mobile.platforms.${platform}.deviceRef`
    );
    const device = manifest.devices[deviceRef];
    if (!device) {
      throw new DeviceCloudError(`suites.mobile.platforms.${platform} references unknown device.`);
    }
    if (device.platform !== platform) {
      throw new DeviceCloudError(
        `suites.mobile.platforms.${platform} deviceRef ${deviceRef} is for ${device.platform}.`
      );
    }
  }
  if (mobileSuite.excludeFlows !== undefined) {
    if (!Array.isArray(mobileSuite.excludeFlows)) {
      throw new DeviceCloudError('suites.mobile.excludeFlows must be an array.');
    }
    for (const flow of mobileSuite.excludeFlows) {
      if (typeof flow !== 'string' || !FLOW_ID_PATTERN.test(flow)) {
        throw new DeviceCloudError(`suites.mobile.excludeFlows has an invalid flow id: ${flow}`);
      }
    }
  }
  for (const suiteName of ['web', 'management-web']) {
    const suite = manifest.suites[suiteName];
    if (!isPlainObject(suite)) {
      throw new DeviceCloudError(`Device-cloud manifest suites.${suiteName} must be an object.`);
    }
    requireNonEmptyString(suite.specRoot, `suites.${suiteName}.specRoot`);
    requireNonEmptyString(suite.specSuffix, `suites.${suiteName}.specSuffix`);
    const defaultBrowserRef = requireNonEmptyString(
      suite.defaultBrowserRef,
      `suites.${suiteName}.defaultBrowserRef`
    );
    if (!manifest.browsers[defaultBrowserRef]) {
      throw new DeviceCloudError(
        `suites.${suiteName}.defaultBrowserRef references unknown browser ref.`
      );
    }
  }

  if (!isPlainObject(manifest.caps)) {
    throw new DeviceCloudError('Device-cloud manifest caps must be an object.');
  }
  for (const key of [
    'webSpecs',
    'managementWebSpecs',
    'mobileFlowsPerPlatform',
    'totalSelectors',
  ]) {
    requirePositiveInteger(manifest.caps[key], `caps.${key}`);
  }
  return manifest;
}

export function loadDeviceCloudManifest(filePath) {
  const resolved = path.resolve(filePath);
  let raw;
  try {
    raw = fs.readFileSync(resolved, 'utf8');
  } catch {
    throw new DeviceCloudError(`Cannot read device-cloud manifest: ${resolved}`);
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new DeviceCloudError(`Device-cloud manifest is not valid JSON: ${resolved}`);
  }
  return validateDeviceCloudManifest(parsed);
}

export async function loadDeviceCloudProvider({
  manifestPath,
  manifest,
  providerName,
  env = process.env,
  fetchImpl = globalThis.fetch,
  spawnImpl = undefined,
} = {}) {
  const entry = manifest?.providers?.[providerName];
  if (!entry) throw new DeviceCloudError(`Unknown provider: ${providerName}`);
  if (!entry.adapter || !entry.factory) {
    throw new DeviceCloudError(
      `Provider ${providerName} has no adapter/factory in the device-cloud manifest.`
    );
  }
  const baseDir = path.dirname(path.resolve(manifestPath));
  const adapterPath = path.resolve(baseDir, entry.adapter);
  let adapter;
  try {
    adapter = await import(pathToFileURL(adapterPath).href);
  } catch {
    throw new DeviceCloudError(`Cannot load adapter for provider ${providerName}.`);
  }
  const factory = adapter[entry.factory];
  if (typeof factory !== 'function') {
    throw new DeviceCloudError(
      `Provider ${providerName} adapter does not export factory ${entry.factory}.`
    );
  }
  const options = { env, fetchImpl };
  if (spawnImpl !== undefined) options.spawnImpl = spawnImpl;
  const provider = factory(options);
  if (!provider || typeof provider !== 'object' || typeof provider.name !== 'string') {
    throw new DeviceCloudError(`Provider ${providerName} adapter returned an invalid provider.`);
  }
  return provider;
}

export function resolveMobileTarget(
  manifest,
  { platform, deviceRef = null, device = null, provider = null } = {}
) {
  if (platform !== 'ios' && platform !== 'android') {
    throw new DeviceCloudError('--platform must be ios or android for mobile suites.');
  }
  let resolvedDeviceRef = deviceRef;
  let resolvedProvider = provider;
  let resolvedDevice = device;
  if (resolvedDeviceRef !== null && resolvedDeviceRef !== undefined) {
    const manifestEntry = manifest.devices[resolvedDeviceRef];
    if (!manifestEntry) {
      throw new DeviceCloudError(`Unknown device ref: ${resolvedDeviceRef}`);
    }
    if (manifestEntry.platform !== platform) {
      throw new DeviceCloudError(
        `Device ref ${resolvedDeviceRef} is for platform ${manifestEntry.platform}, not ${platform}.`
      );
    }
    if (resolvedProvider && resolvedProvider !== manifestEntry.provider) {
      throw new DeviceCloudError(
        `Device ref ${resolvedDeviceRef} belongs to provider ${manifestEntry.provider}, not ${resolvedProvider}.`
      );
    }
    resolvedProvider = manifestEntry.provider;
    if (!resolvedDevice) resolvedDevice = manifestEntry.device;
    if (device && device !== manifestEntry.device) {
      throw new DeviceCloudError(
        `Device ref ${resolvedDeviceRef} is ${manifestEntry.device}, not ${device}.`
      );
    }
  } else if (!resolvedDevice) {
    const defaultRef = manifest.suites.mobile.platforms[platform]?.deviceRef;
    if (defaultRef) {
      return resolveMobileTarget(manifest, {
        platform,
        deviceRef: defaultRef,
        provider: resolvedProvider,
      });
    }
    throw new DeviceCloudError('Provide --device-ref or --device for a mobile run.');
  } else {
    const matchingEntry = Object.entries(manifest.devices).find(
      ([, entry]) => entry.platform === platform && entry.device === resolvedDevice
    );
    if (matchingEntry) {
      resolvedDeviceRef = matchingEntry[0];
      if (!resolvedProvider) resolvedProvider = matchingEntry[1].provider;
    }
  }
  if (!resolvedProvider) {
    throw new DeviceCloudError('A provider is required when --device is not in the manifest.');
  }
  const providerEntry = manifest.providers[resolvedProvider];
  if (!providerEntry) throw new DeviceCloudError(`Unknown provider: ${resolvedProvider}`);
  const mobileCapabilities = providerEntry.capabilities?.mobile;
  if (!mobileCapabilities) {
    throw new DeviceCloudError(`Provider ${resolvedProvider} does not support mobile devices.`);
  }
  if (!mobileCapabilities.platforms.includes(platform)) {
    throw new DeviceCloudError(
      `Provider ${resolvedProvider} does not support mobile platform ${platform}.`
    );
  }
  return {
    provider: resolvedProvider,
    providerEntry,
    platform,
    deviceRef: resolvedDeviceRef ?? null,
    device: resolvedDevice,
    capabilities: mobileCapabilities,
  };
}

export function resolveBrowserTarget(
  manifest,
  { suite = 'web', browserRef = null, provider = null } = {}
) {
  if (suite !== 'web' && suite !== 'management-web') {
    throw new DeviceCloudError(`Unsupported browser suite: ${suite}`);
  }
  const suiteConfig = manifest.suites[suite];
  const ref = requireNonEmptyString(browserRef ?? suiteConfig.defaultBrowserRef, '--browser-ref');
  const entry = manifest.browsers[ref];
  if (!entry) throw new DeviceCloudError(`Unknown browser ref: ${ref}`);
  if (provider && provider !== entry.provider) {
    throw new DeviceCloudError(
      `Browser ref ${ref} belongs to provider ${entry.provider}, not ${provider}.`
    );
  }
  const providerEntry = manifest.providers[entry.provider];
  const webCapabilities = providerEntry?.capabilities?.web;
  if (!webCapabilities) {
    throw new DeviceCloudError(`Provider ${entry.provider} does not support web browsers.`);
  }
  if (!webCapabilities.browsers.includes(ref)) {
    throw new DeviceCloudError(
      `Provider ${entry.provider} web capabilities do not include browser ref ${ref}.`
    );
  }
  return {
    provider: entry.provider,
    providerEntry,
    browserRef: ref,
    browser: entry.browser,
    label: entry.label ?? ref,
    capabilities: webCapabilities,
  };
}

export function discoverMobileFlows({ root = process.cwd(), manifest }) {
  const flowRootConfig = manifest.suites.mobile;
  const flowRoot = path.resolve(root, flowRootConfig.flowRoot);
  let entries;
  try {
    entries = fs.readdirSync(flowRoot, { withFileTypes: true });
  } catch {
    throw new DeviceCloudError(`Cannot read mobile flow directory: ${flowRoot}`);
  }
  const excluded = new Set(flowRootConfig.excludeFlows ?? []);
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.yaml'))
    .map((entry) => entry.name)
    .filter((name) => FLOW_FILENAME_PATTERN.test(name))
    .filter((name) => !excluded.has(name.replace(/\.yaml$/, '')))
    .sort();
}

export function validateFlowSelection({
  flows,
  root = process.cwd(),
  manifest,
  enforceCaps = false,
}) {
  if (!Array.isArray(flows) || flows.length === 0) {
    throw new DeviceCloudError('At least one mobile flow is required.');
  }
  const flowRootConfig = manifest.suites.mobile;
  const excluded = new Set(flowRootConfig.excludeFlows ?? []);
  const flowRoot = path.resolve(root, flowRootConfig.flowRoot);
  const normalized = [];
  const seen = new Set();
  for (const token of flows) {
    const raw = asText(token);
    if (!raw) throw new DeviceCloudError('Flow names must be non-empty strings.');
    if (raw.includes('/') || raw.includes('\\') || raw.includes('..')) {
      throw new DeviceCloudError(`Flow name must be a top-level flow id: ${raw}`);
    }
    const filename = raw.endsWith('.yaml') ? raw : `${raw}.yaml`;
    if (!FLOW_FILENAME_PATTERN.test(filename)) {
      throw new DeviceCloudError(`Invalid mobile flow id: ${raw}`);
    }
    const flowId = filename.replace(/\.yaml$/, '');
    if (excluded.has(flowId)) {
      throw new DeviceCloudError(`Flow ${flowId} is excluded from cloud defaults.`);
    }
    const flowPath = path.resolve(flowRoot, filename);
    if (!flowPath.startsWith(`${flowRoot}${path.sep}`) || !fs.existsSync(flowPath)) {
      throw new DeviceCloudError(`Mobile flow does not exist: ${filename}`);
    }
    if (!fs.statSync(flowPath).isFile()) {
      throw new DeviceCloudError(`Mobile flow is not a file: ${filename}`);
    }
    if (!seen.has(filename)) {
      seen.add(filename);
      normalized.push(filename);
    }
  }
  if (enforceCaps && normalized.length > manifest.caps.mobileFlowsPerPlatform) {
    throw new DeviceCloudError(
      `Selection has ${normalized.length} mobile flows; cap is ${manifest.caps.mobileFlowsPerPlatform}.`
    );
  }
  return normalized;
}

export function validateSpecSelection({
  root = process.cwd(),
  manifest,
  suite,
  specs,
  enforceCaps = false,
}) {
  if (suite !== 'web' && suite !== 'management-web') {
    throw new DeviceCloudError(`Unsupported browser suite: ${suite}`);
  }
  if (!Array.isArray(specs) || specs.length === 0) {
    throw new DeviceCloudError(`At least one ${suite} spec is required.`);
  }
  const suiteConfig = manifest.suites[suite];
  const specRoot = path.resolve(root, suiteConfig.specRoot);
  const normalized = [];
  const seen = new Set();
  for (const token of specs) {
    const raw = asText(token);
    if (!raw) throw new DeviceCloudError('Spec selectors must be non-empty strings.');
    if (raw.includes('..') || raw.startsWith('/') || raw.includes('\\')) {
      throw new DeviceCloudError(`Spec selector must be a repository-relative path: ${raw}`);
    }
    let candidate;
    if (raw.startsWith(`${suiteConfig.specRoot}/`)) {
      candidate = raw;
    } else if (!raw.includes('/')) {
      candidate = path.posix.join(suiteConfig.specRoot, raw);
    } else {
      throw new DeviceCloudError(`Spec selector must be under ${suiteConfig.specRoot}: ${raw}`);
    }
    if (!candidate.endsWith(suiteConfig.specSuffix)) {
      throw new DeviceCloudError(`Spec selector must end with ${suiteConfig.specSuffix}: ${raw}`);
    }
    const fullPath = path.resolve(root, candidate);
    if (
      !fullPath.startsWith(`${specRoot}${path.sep}`) ||
      !fs.existsSync(fullPath) ||
      !fs.statSync(fullPath).isFile()
    ) {
      throw new DeviceCloudError(`Spec does not exist: ${candidate}`);
    }
    if (!seen.has(candidate)) {
      seen.add(candidate);
      normalized.push(candidate);
    }
  }
  normalized.sort();
  if (enforceCaps) {
    const capKey = suite === 'web' ? 'webSpecs' : 'managementWebSpecs';
    const cap = manifest.caps[capKey];
    if (normalized.length > cap) {
      throw new DeviceCloudError(
        `Selection has ${normalized.length} ${suite} specs; cap is ${cap}.`
      );
    }
  }
  return normalized;
}

export function resolveMobileE2eApiBaseUrl({ providerEntry = null, override = null } = {}) {
  const overrideText = asText(override);
  if (overrideText !== null) {
    let parsed;
    try {
      parsed = new URL(overrideText);
    } catch {
      throw new DeviceCloudError('--e2e-api-base-url must be an absolute http(s) URL.');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new DeviceCloudError('--e2e-api-base-url must be an absolute http(s) URL.');
    }
    return overrideText.replace(/\/+$/, '');
  }
  const tunnelHost = asText(providerEntry?.tunnelHost);
  if (tunnelHost === null) {
    throw new DeviceCloudError(
      'Cannot derive E2E_API_BASE_URL without a provider tunnelHost; pass --e2e-api-base-url.'
    );
  }
  return `http://${tunnelHost}:${MOBILE_E2E_API_PORT}${MOBILE_E2E_API_PATH}`;
}

export function parseTimeoutEnvFile(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return {};
  const values = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const index = trimmed.indexOf('=');
    if (index <= 0) throw new DeviceCloudError(`Invalid timeout line in ${filePath}: ${trimmed}`);
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim();
    if (!/^TIMEOUT_[A-Z0-9_]+$/.test(key)) {
      throw new DeviceCloudError(`Invalid timeout key in ${filePath}: ${key}`);
    }
    if (!/^\d+$/.test(value)) {
      throw new DeviceCloudError(`Timeout ${key} must be a number of milliseconds.`);
    }
    values[key] = value;
  }
  return values;
}

export function parseTimeoutOverrides(overrides = []) {
  const values = {};
  for (const raw of overrides ?? []) {
    const text = asText(raw);
    if (!text) throw new DeviceCloudError('Timeout override must use NAME=value.');
    const index = text.indexOf('=');
    if (index <= 0) throw new DeviceCloudError(`Timeout override must use NAME=value: ${text}`);
    const key = text.slice(0, index).trim();
    const value = text.slice(index + 1).trim();
    if (!/^TIMEOUT_[A-Z0-9_]+$/.test(key)) {
      throw new DeviceCloudError(`Invalid timeout key: ${key}`);
    }
    if (!/^\d+$/.test(value)) {
      throw new DeviceCloudError(`Timeout ${key} must be a number of milliseconds.`);
    }
    values[key] = value;
  }
  return values;
}

function defaultZipImpl({ cwd, zipPath, folderName }) {
  return spawnSync('zip', ['-qr', zipPath, folderName], { cwd, encoding: 'utf8' });
}

function copyFilteredTree(sourceDir, targetDir, includeFile) {
  fs.mkdirSync(targetDir, { recursive: true });
  for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
    const sourcePath = path.join(sourceDir, entry.name);
    const targetPath = path.join(targetDir, entry.name);
    if (entry.isDirectory()) {
      copyFilteredTree(sourcePath, targetPath, includeFile);
    } else if (entry.isFile() && includeFile(entry.name, sourcePath)) {
      fs.copyFileSync(sourcePath, targetPath);
    }
  }
}

export function prepareMobileSuite({
  root = process.cwd(),
  manifest,
  providerEntry,
  sourceDir = null,
  workDir,
  flows = null,
  zipImpl = defaultZipImpl,
}) {
  const tunnelHost = asText(providerEntry?.tunnelHost);
  if (!tunnelHost) {
    throw new DeviceCloudError('Provider entry needs tunnelHost to rewrite the dev-client URL.');
  }
  if (!workDir) throw new DeviceCloudError('prepareMobileSuite requires a workDir.');
  const src = path.resolve(root, sourceDir ?? manifest.suites.mobile.flowRoot);
  if (!fs.existsSync(src))
    throw new DeviceCloudError(`Mobile flow source directory missing: ${src}`);
  const suiteDir = path.join(workDir, 'suite');
  const selectedFlows = Array.isArray(flows)
    ? new Set(flows.map((flow) => path.basename(String(flow))))
    : null;
  fs.mkdirSync(suiteDir, { recursive: true });
  let copiedFlows = 0;
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (!entry.isFile() || !/\.ya?ml$/i.test(entry.name)) continue;
    if (selectedFlows && !selectedFlows.has(entry.name)) continue;
    fs.copyFileSync(path.join(src, entry.name), path.join(suiteDir, entry.name));
    copiedFlows += 1;
  }
  if (copiedFlows === 0) {
    throw new DeviceCloudError('Cloud Maestro suite has no selected flow files.');
  }
  for (const folder of ['shared', 'scripts']) {
    const sourceFolder = path.join(src, folder);
    if (!fs.existsSync(sourceFolder) || !fs.statSync(sourceFolder).isDirectory()) continue;
    const allowed = folder === 'scripts' ? /\.js$/i : /\.(ya?ml|js)$/i;
    copyFilteredTree(sourceFolder, path.join(suiteDir, folder), (name) => allowed.test(name));
  }
  const launcherPath = path.join(suiteDir, 'shared', 'connect-dev-client-launcher.yaml');
  if (!fs.existsSync(launcherPath)) {
    throw new DeviceCloudError('Cloud suite is missing shared/connect-dev-client-launcher.yaml.');
  }
  const original = fs.readFileSync(launcherPath, 'utf8');
  const tunnelUrl = `http://${tunnelHost}:8081`;
  const encodedTunnelUrl = encodeURIComponent(tunnelUrl);
  const rewritten = original
    .replaceAll('http://localhost:8081', tunnelUrl)
    .replaceAll('http://10.0.2.2:8081', tunnelUrl)
    .replaceAll('http%3A%2F%2Flocalhost%3A8081', encodedTunnelUrl)
    .replaceAll('http%3A%2F%2F10.0.2.2%3A8081', encodedTunnelUrl);
  if (rewritten === original) {
    throw new DeviceCloudError(
      'connect-dev-client-launcher.yaml had no local Metro URL to rewrite for the cloud tunnel.'
    );
  }
  fs.writeFileSync(launcherPath, rewritten, 'utf8');
  const zipPath = path.join(workDir, 'maestro-suite.zip');
  let zipResult;
  try {
    zipResult = zipImpl({ cwd: workDir, zipPath, folderName: 'suite' });
  } catch (error) {
    throw new DeviceCloudError(
      `Failed to create cloud Maestro suite zip: ${error?.code || error?.message || 'zip failed'}`
    );
  }
  if (
    zipResult &&
    (zipResult.error || (zipResult.status !== 0 && zipResult.status !== undefined))
  ) {
    throw new DeviceCloudError(
      `Failed to create cloud Maestro suite zip: ${zipResult.error?.code || zipResult.stderr?.trim() || 'zip failed'}`
    );
  }
  return { zipPath, suiteDir, tunnelHost };
}

function workflowFileForRun(run, workflows) {
  const candidates = [run?.path, run?.workflowPath, run?.workflow, run?.name].filter(
    (value) => typeof value === 'string' && value.trim() !== ''
  );
  for (const candidate of candidates) {
    const base = candidate.replaceAll('\\', '/').split('/').pop();
    if (workflows.includes(base)) return base;
  }
  return null;
}

export function evaluateCloudBusy({
  runs = [],
  currentRunId = null,
  workflows = CLOUD_WORKFLOWS,
} = {}) {
  const list = Array.isArray(runs)
    ? runs
    : Array.isArray(runs?.workflow_runs)
      ? runs.workflow_runs
      : [];
  const currentId = currentRunId === null || currentRunId === undefined ? '' : String(currentRunId);
  const activeRuns = [];
  for (const run of list) {
    if (!isPlainObject(run)) continue;
    const idRaw = run.id ?? run.databaseId ?? run.database_id;
    const id = idRaw === undefined || idRaw === null ? '' : String(idRaw);
    if (!id || (currentId && id === currentId)) continue;
    const workflow = workflowFileForRun(run, workflows);
    if (!workflow) continue;
    const status = String(run.status ?? '')
      .trim()
      .toLowerCase();
    if (!ACTIVE_WORKFLOW_STATUSES.has(status)) continue;
    activeRuns.push({
      id,
      workflow,
      status,
      url: asText(run.html_url ?? run.htmlUrl ?? run.url),
      headBranch: asText(run.head_branch ?? run.headBranch),
      headSha: asText(run.head_sha ?? run.headSha),
    });
  }
  return {
    busy: activeRuns.length > 0,
    activeRunIds: activeRuns.map((run) => run.id),
    activeRuns,
  };
}

export async function fetchActiveCloudWorkflowRuns({
  repo,
  token,
  fetchImpl = globalThis.fetch,
  workflows = CLOUD_WORKFLOWS,
  apiBaseUrl = 'https://api.github.com',
} = {}) {
  const repository = asText(repo);
  const authToken = asText(token);
  if (!repository || !authToken) {
    throw new DeviceCloudError('GitHub repository and token are required to check active runs.');
  }
  const runs = [];
  for (const workflow of workflows) {
    const url = `${apiBaseUrl.replace(/\/+$/, '')}/repos/${repository}/actions/workflows/${encodeURIComponent(
      workflow
    )}/runs?per_page=50`;
    let response;
    try {
      response = await fetchImpl(url, {
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${authToken}`,
          'User-Agent': 'podverse-device-cloud',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      });
    } catch (error) {
      const code = error?.cause?.code || error?.code || error?.name || 'network error';
      throw new DeviceCloudError(`GitHub Actions run lookup failed for ${workflow}: ${code}`);
    }
    if (response.status === 404) {
      // A future workflow (for example on-demand-e2e.yml before plan 08b) has no runs endpoint yet.
      continue;
    }
    if (!response.ok) {
      throw new DeviceCloudError(
        `GitHub Actions run lookup failed for ${workflow} with HTTP ${response.status}.`
      );
    }
    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new DeviceCloudError(
        `GitHub Actions run lookup returned malformed JSON for ${workflow}.`
      );
    }
    if (!Array.isArray(payload?.workflow_runs)) {
      throw new DeviceCloudError(
        `GitHub Actions run lookup returned malformed JSON for ${workflow}.`
      );
    }
    runs.push(...payload.workflow_runs);
  }
  return runs;
}

async function defaultSleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function defaultLog(line) {
  process.stderr.write(`${line}\n`);
}

export function formatDeviceCloudLogLine(nowMs, message) {
  const date = new Date(Number.isFinite(nowMs) ? nowMs : Date.now());
  return `[${date.toISOString().slice(11, 19)} UTC] ${message}`;
}

function formatElapsedDuration(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h${String(minutes).padStart(2, '0')}m`;
  if (minutes > 0) return `${minutes}m${String(seconds).padStart(2, '0')}s`;
  return `${seconds}s`;
}

function countFinishedItems(items) {
  const finished = new Set(['passed', 'failed', 'skipped', 'cancelled', 'completed', 'success']);
  return items.filter((item) =>
    finished.has(
      String(item?.status ?? '')
        .trim()
        .toLowerCase()
    )
  ).length;
}

function summarizeBuildProgress(build) {
  const directSessions = Array.isArray(build?.sessions) ? build.sessions : [];
  const nestedSessions = Array.isArray(build?.devices)
    ? build.devices.flatMap((device) => (Array.isArray(device?.sessions) ? device.sessions : []))
    : [];
  const sessions = directSessions.length > 0 ? directSessions : nestedSessions;
  const flows = [
    ...(Array.isArray(build?.flows) ? build.flows : []),
    ...sessions.flatMap((session) => (Array.isArray(session?.flows) ? session.flows : [])),
  ];
  const progress = {};
  if (sessions.length > 0) {
    progress.sessions = { done: countFinishedItems(sessions), total: sessions.length };
  }
  if (flows.length > 0) {
    progress.flows = { done: countFinishedItems(flows), total: flows.length };
  }
  return progress;
}

export function formatBuildHeartbeat({ buildId, build, elapsedMs, nowMs }) {
  const progress = summarizeBuildProgress(build);
  const status = String(build?.status ?? 'unknown').trim() || 'unknown';
  const parts = [
    'HEARTBEAT',
    `elapsed=${formatElapsedDuration(elapsedMs)}`,
    `buildId=${buildId}`,
    `status=${status}`,
  ];
  if (progress.sessions) {
    parts.push(`sessions=${progress.sessions.done}/${progress.sessions.total}`);
  }
  if (progress.flows) {
    parts.push(`flows=${progress.flows.done}/${progress.flows.total}`);
  }
  return formatDeviceCloudLogLine(nowMs, parts.join(' '));
}

export function formatDeviceCloudSummary(result) {
  const counts = result?.counts ?? {};
  const durationSeconds = Math.max(0, Math.round(Number(result?.durationSeconds) || 0));
  const failedFlows = Array.isArray(result?.failures)
    ? result.failures.map((failure) => failure?.flow ?? failure?.testName ?? 'unknown')
    : [];
  const lines = [
    `DEVICE-CLOUD | status=${result?.status ?? 'unknown'} | provider=${
      result?.provider ?? 'unknown'
    } | platform=${result?.platform ?? 'unknown'} | device=${
      result?.device ?? 'unknown'
    } | build=${result?.buildId ?? 'none'} | duration=${durationSeconds}s`,
    `COUNTS | total=${counts.total ?? 0} passed=${counts.passed ?? 0} failed=${
      counts.failed ?? 0
    } skipped=${counts.skipped ?? 0}`,
    `FAILED FLOWS | ${failedFlows.length > 0 ? failedFlows.join(', ') : 'none'}`,
    'RESULT | device-cloud-result.json',
  ];
  const error = asText(result?.error);
  if (error) {
    lines.push(`ERROR | ${error.replace(/\s+/g, ' ')}`);
  }
  return `${lines.join('\n')}\n`;
}

export async function waitForProviderAvailability({
  provider,
  waitMs = DEFAULT_AVAILABILITY_WAIT_MS,
  pollMs = DEFAULT_AVAILABILITY_POLL_MS,
  sleep = defaultSleep,
  now = () => Date.now(),
} = {}) {
  if (!provider || typeof provider.getPlan !== 'function') {
    throw new DeviceCloudError('The selected provider does not expose plan availability checks.');
  }
  const startedAt = now();
  while (true) {
    const plan = await provider.getPlan();
    if (plan.available) return plan;
    if (now() - startedAt >= waitMs) {
      throw new DeviceCloudError(
        `No free provider parallel was available after waiting ${waitMs}ms (running ${plan.running} of ${plan.maxAllowed}; team limit ${plan.teamMaxAllowed}). Retry later; CI reserves a slot for local opt-in runs.`
      );
    }
    await sleep(pollMs);
  }
}

export async function pollBuild({
  provider,
  buildId,
  intervalMs = DEFAULT_POLL_INTERVAL_MS,
  timeoutMs = DEFAULT_RUN_TIMEOUT_MS,
  sleep = defaultSleep,
  now = () => Date.now(),
  signal = null,
  heartbeatIntervalMs = DEFAULT_HEARTBEAT_INTERVAL_MS,
  log = defaultLog,
}) {
  const startedAt = now();
  const heartbeatMs =
    Number.isFinite(heartbeatIntervalMs) && heartbeatIntervalMs > 0
      ? heartbeatIntervalMs
      : DEFAULT_HEARTBEAT_INTERVAL_MS;
  const logLine = typeof log === 'function' ? log : () => {};
  let build = await provider.getBuild(buildId);
  let lastStatus = null;
  let lastHeartbeatAt = null;
  const emitHeartbeat = () => {
    const nowMs = now();
    const elapsedMs = Math.max(0, nowMs - startedAt);
    const status = String(build?.status ?? 'unknown').trim() || 'unknown';
    const statusChanged = status !== lastStatus;
    const intervalElapsed = lastHeartbeatAt === null || elapsedMs - lastHeartbeatAt >= heartbeatMs;
    if (lastHeartbeatAt !== null && !statusChanged && !intervalElapsed) return;
    lastStatus = status;
    lastHeartbeatAt = elapsedMs;
    logLine(formatBuildHeartbeat({ buildId, build, elapsedMs, nowMs }));
  };
  emitHeartbeat();
  while (!TERMINAL_BUILD_STATUSES.has(build?.status)) {
    if (signal?.aborted) {
      throw new DeviceCloudError('Device-cloud run was cancelled.');
    }
    if (now() - startedAt >= timeoutMs) {
      throw new DeviceCloudError(`Timed out waiting for device-cloud build ${buildId}.`);
    }
    await sleep(intervalMs);
    build = await provider.getBuild(buildId);
    emitHeartbeat();
  }
  return build;
}

function safeSlug(value, fallback = 'flow') {
  const slug = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || fallback;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function collectFlowRecords(sessions) {
  const records = [];
  for (const session of sessions) {
    if (!isPlainObject(session)) continue;
    const sessionFlows = Array.isArray(session.flows) ? session.flows : [];
    for (const flow of sessionFlows) {
      if (!isPlainObject(flow)) continue;
      records.push({
        sessionId: asText(session.id),
        id: asText(flow.id),
        name: asText(flow.name) ?? '(unnamed flow)',
        status: asText(flow.status) ?? 'unknown',
        rawStatus: asText(flow.rawStatus),
        durationSeconds: Number.isFinite(Number(flow.durationSeconds))
          ? Math.max(0, Number(flow.durationSeconds))
          : 0,
        sourceArtifacts: isPlainObject(flow.artifacts) ? { ...flow.artifacts } : {},
        artifacts: {},
        crashLogsCount: Number.isFinite(Number(flow.crashLogsCount))
          ? Number(flow.crashLogsCount)
          : 0,
      });
    }
  }
  return records;
}

export async function downloadFlowArtifacts({
  provider,
  flowRecords,
  outputDir,
  skipArtifacts = false,
  artifactMode = DEFAULT_ARTIFACT_MODE,
  concurrency = DEFAULT_ARTIFACT_DOWNLOAD_CONCURRENCY,
  log = () => {},
}) {
  const artifactErrors = [];
  const mode = normalizeArtifactMode(artifactMode);
  if (!Number.isInteger(concurrency) || concurrency <= 0) {
    throw new DeviceCloudError('Artifact download concurrency must be a positive integer.');
  }
  if (skipArtifacts) return artifactErrors;
  const startLabel = `ARTIFACTS download start: flows=${flowRecords.length}`;
  log(startLabel);
  const rawRoot = path.join(outputDir, 'raw');
  fs.mkdirSync(rawRoot, { recursive: true });
  const tasks = [];
  flowRecords.forEach((flow, index) => {
    const folder = `${String(index).padStart(2, '0')}-${safeSlug(flow.name)}`;
    const skipHeavyArtifacts =
      mode === 'failures-only' && (flow.status === 'passed' || flow.status === 'skipped');
    for (const [artifactName, url] of Object.entries(flow.sourceArtifacts)) {
      const spec = ARTIFACT_FILES[artifactName];
      if (!spec || !asText(url)) continue;
      if (skipHeavyArtifacts && FAILURES_ONLY_SKIPPED_ARTIFACTS.has(artifactName)) continue;
      const relative = path.posix.join('raw', 'flows', folder, spec.fileName);
      tasks.push({ flow, artifactName, spec, url, relative, outcome: null });
    }
  });

  let nextIndex = 0;
  async function downloadWorker() {
    while (nextIndex < tasks.length) {
      const task = tasks[nextIndex];
      nextIndex += 1;
      try {
        const buffer = await provider.downloadArtifact(task.url);
        const target = path.join(outputDir, ...task.relative.split('/'));
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, buffer);
        task.outcome = {
          ok: true,
          bytes: Buffer.isBuffer(buffer)
            ? buffer.length
            : typeof buffer === 'string'
              ? Buffer.byteLength(buffer)
              : 0,
        };
      } catch (error) {
        task.outcome = {
          ok: false,
          error: asText(error?.message) ?? 'artifact download failed',
        };
      }
    }
  }
  const workerCount = Math.min(concurrency, tasks.length);
  await Promise.all(Array.from({ length: workerCount }, () => downloadWorker()));
  let downloadedFiles = 0;
  let downloadedBytes = 0;
  for (const task of tasks) {
    if (!task.outcome) continue;
    if (task.outcome.ok) {
      task.flow.artifacts[task.artifactName] = task.relative;
      downloadedFiles += 1;
      downloadedBytes += task.outcome.bytes;
    } else if (!task.spec.optional) {
      artifactErrors.push({
        flow: task.flow.name,
        artifact: task.artifactName,
        error: task.outcome.error,
      });
    }
  }
  const megabytes = (downloadedBytes / (1024 * 1024)).toFixed(2);
  log(
    `ARTIFACTS download done: flows=${flowRecords.length} files=${downloadedFiles} mb=${megabytes} errors=${artifactErrors.length}`
  );
  return artifactErrors;
}

function normalizeCounts(flows) {
  const total = flows.length;
  const passed = flows.filter((flow) => flow.status === 'passed').length;
  const skipped = flows.filter((flow) => flow.status === 'skipped').length;
  const failed = total - passed - skipped;
  return { total, passed, failed, skipped, quarantined: 0 };
}

function buildFailureEntry(flow) {
  if (flow.syntheticError) {
    return {
      flow: flow.name,
      slug: safeSlug(flow.name),
      errorType: 'infra',
      category: 'infra',
      error: flow.syntheticError,
    };
  }
  const rawStatus = flow.rawStatus ? `${flow.rawStatus}` : flow.status;
  const errorType = /timeout|timedout|timed-out|timed_out/i.test(rawStatus) ? 'timeout' : 'error';
  return {
    flow: flow.name,
    slug: safeSlug(flow.name),
    errorType,
    category: 'test',
    error: `Maestro flow ${flow.name} ended ${rawStatus}.`,
  };
}

export function createNormalizedRunResult({
  providerName,
  platform,
  device,
  build = null,
  sessions = [],
  flows = null,
  artifactErrors = [],
  app = null,
  suite = null,
  errorMessage = null,
  startedAt = null,
  finishedAt = null,
} = {}) {
  const flowRecords =
    flows ??
    collectFlowRecords(sessions).map((flow) => ({
      ...flow,
      artifacts: { ...flow.artifacts },
    }));
  if (errorMessage || (flowRecords.length === 0 && build?.status !== 'passed')) {
    const message =
      asText(errorMessage) ??
      `Device-cloud build ended ${build?.rawStatus ?? build?.status ?? 'failed'} without Maestro flows.`;
    flowRecords.push({
      sessionId: null,
      id: null,
      name: 'Device-cloud run',
      status: 'failed',
      rawStatus: build?.rawStatus ?? 'error',
      durationSeconds: 0,
      artifacts: {},
      sourceArtifacts: {},
      crashLogsCount: 0,
      syntheticError: message,
    });
  } else if (flowRecords.length === 0) {
    flowRecords.push({
      sessionId: null,
      id: null,
      name: 'Device-cloud run',
      status: 'failed',
      rawStatus: 'empty-report',
      durationSeconds: 0,
      artifacts: {},
      sourceArtifacts: {},
      crashLogsCount: 0,
      syntheticError: 'Device-cloud build reported passed without any Maestro flows.',
    });
  } else if (
    !errorMessage &&
    build &&
    build.status !== 'passed' &&
    flowRecords.every((flow) => flow.status === 'passed' || flow.status === 'skipped')
  ) {
    flowRecords.push({
      sessionId: null,
      id: null,
      name: 'Device-cloud build',
      status: 'failed',
      rawStatus: build.rawStatus ?? build.status,
      durationSeconds: 0,
      artifacts: {},
      sourceArtifacts: {},
      crashLogsCount: 0,
      syntheticError: `Device-cloud build ended ${build.rawStatus ?? build.status} even though its flows passed.`,
    });
  }
  const counts = normalizeCounts(flowRecords);
  const buildFailed = build !== null && build.status !== 'passed';
  const status = counts.failed > 0 || buildFailed ? 'failed' : 'passed';
  const durationSeconds = build
    ? Math.max(0, Number(build.durationSeconds) || 0)
    : flowRecords.reduce((sum, flow) => sum + flow.durationSeconds, 0);
  const failures = [];
  for (const flow of flowRecords) {
    if (flow.status === 'passed' || flow.status === 'skipped') continue;
    failures.push(buildFailureEntry(flow));
  }
  const normalizedFlows = flowRecords.map((flow) => ({
    sessionId: flow.sessionId,
    id: flow.id,
    name: flow.name,
    status: flow.status,
    rawStatus: flow.rawStatus,
    durationSeconds: flow.durationSeconds,
    category: flow.syntheticError ? 'infra' : 'test',
    artifacts: flow.artifacts,
  }));
  return {
    schemaVersion: 1,
    provider: providerName,
    suite: 'mobile',
    platform,
    device,
    status,
    buildId: build?.id ?? null,
    durationSeconds,
    durationMs: durationSeconds * 1000,
    startedAt,
    finishedAt,
    app: app
      ? {
          url: app.url ?? null,
          id: app.id ?? null,
          name: app.name ?? null,
          uploadedAt: app.uploadedAt ?? null,
          expiry: app.expiry ?? null,
        }
      : null,
    suiteUpload: suite
      ? {
          url: suite.url ?? null,
          id: suite.id ?? null,
          name: suite.name ?? null,
          uploadedAt: suite.uploadedAt ?? null,
          expiry: suite.expiry ?? null,
        }
      : null,
    counts,
    flows: normalizedFlows,
    failures,
    artifactErrors,
    error: errorMessage,
  };
}

export function buildFailuresDocument(result) {
  const slotId = `${result.platform}-phone`;
  return {
    runId: result.buildId ?? result.provider,
    partial: false,
    flows: result.flows.map((flow) => ({ name: flow.name, slug: safeSlug(flow.name) })),
    slots: {
      [slotId]: {
        suiteId: `mobile-${result.platform}`,
        platform: result.platform,
        runner: 'device-cloud',
        status: result.status,
        durationMs: result.durationMs,
        counts: result.counts,
        failed: result.failures,
        reports: ['reports/mobile/index.html', 'reports/mobile/failures.json'],
      },
    },
  };
}

function buildHtmlReport(result, failuresDocument) {
  const rows = result.flows
    .map(
      (flow) =>
        `<tr><td>${escapeHtml(flow.name)}</td><td>${escapeHtml(flow.status)}</td><td>${escapeHtml(
          flow.rawStatus ?? ''
        )}</td><td>${escapeHtml(flow.durationSeconds)}s</td></tr>`
    )
    .join('\n');
  const failureList =
    failuresDocument.slots[`${result.platform}-phone`]?.failed
      .map(
        (failure) =>
          `<li>${escapeHtml(failure.flow)}: ${escapeHtml(failure.error)} (${escapeHtml(
            failure.category ?? failure.errorType ?? 'error'
          )})</li>`
      )
      .join('\n') ?? '';
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Device-cloud mobile ${escapeHtml(result.platform)}</title></head>
<body>
<h1>Device-cloud mobile ${escapeHtml(result.platform)}</h1>
<p>Status: <strong>${escapeHtml(result.status)}</strong> · Provider: ${escapeHtml(
    result.provider
  )} · Build: ${escapeHtml(result.buildId ?? 'none')} · Device: ${escapeHtml(result.device)}</p>
<p>Counts: total ${result.counts.total}, passed ${result.counts.passed}, failed ${result.counts.failed}, skipped ${result.counts.skipped}</p>
<table><thead><tr><th>Flow</th><th>Status</th><th>Raw status</th><th>Duration</th></tr></thead><tbody>
${rows}
</tbody></table>
${failureList ? `<h2>Failures</h2><ul>${failureList}</ul>` : ''}
<p>Normalized fragment: <a href="failures.json">failures.json</a> · Provider result: <a href="../../device-cloud-result.json">device-cloud-result.json</a></p>
</body>
</html>
`;
}

export function writeDeviceCloudOutputs(outputDir, result, { shard = null } = {}) {
  const resolved = path.resolve(outputDir);
  const reportDir = path.join(resolved, 'reports', 'mobile');
  fs.mkdirSync(reportDir, { recursive: true });
  const failuresDocument = buildFailuresDocument(result);
  fs.writeFileSync(
    path.join(resolved, 'device-cloud-result.json'),
    `${JSON.stringify(result, null, 2)}\n`,
    'utf8'
  );
  fs.writeFileSync(
    path.join(reportDir, 'failures.json'),
    `${JSON.stringify(failuresDocument, null, 2)}\n`,
    'utf8'
  );
  fs.writeFileSync(
    path.join(reportDir, 'index.html'),
    buildHtmlReport(result, failuresDocument),
    'utf8'
  );
  const manifest = {
    job: mobileShardJobName(result.platform, shard),
    platform: result.platform,
    provider: result.provider,
    fragments: [
      {
        adapter: 'mobile-failures',
        suiteId: `mobile-${result.platform}`,
        path: 'reports/mobile/failures.json',
      },
    ],
  };
  fs.writeFileSync(
    path.join(resolved, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8'
  );
  return { manifest, failuresDocument };
}

export async function runDeviceCloud({
  manifest,
  provider,
  providerEntry,
  platform,
  device,
  providerName = null,
  root = process.cwd(),
  appUrl = null,
  appFile = null,
  suiteUrl = null,
  suiteZip = null,
  suiteDir = null,
  flows,
  local = true,
  localIdentifier = null,
  localOptIn = false,
  availabilityWaitMs = DEFAULT_AVAILABILITY_WAIT_MS,
  availabilityPollMs = DEFAULT_AVAILABILITY_POLL_MS,
  tunnelBinary = null,
  project = null,
  maestroVersion = DEFAULT_MAESTRO_VERSION,
  envVariables = {},
  outputDir,
  pollIntervalMs = DEFAULT_POLL_INTERVAL_MS,
  heartbeatIntervalMs = DEFAULT_HEARTBEAT_INTERVAL_MS,
  timeoutMs = DEFAULT_RUN_TIMEOUT_MS,
  skipArtifacts = false,
  artifactMode = DEFAULT_ARTIFACT_MODE,
  shard = null,
  sleep = defaultSleep,
  now = () => Date.now(),
  signal = null,
  prepareSuite = prepareMobileSuite,
  log = defaultLog,
} = {}) {
  if (!outputDir) throw new DeviceCloudError('outputDir is required.');
  const startedAt = new Date(now()).toISOString();
  const providerLabel = providerName ?? provider?.name ?? 'provider';
  const logLine = (message) => {
    const line = formatDeviceCloudLogLine(now(), message);
    if (typeof log === 'function') log(line);
  };
  let app = null;
  let suite = null;
  let build = null;
  let sessions = [];
  let flowRecords = [];
  let artifactErrors = [];
  let tunnel = null;
  let buildId = null;
  let tempWorkDir = null;

  try {
    if (!appUrl && !appFile) {
      throw new DeviceCloudError('Either appUrl or appFile is required.');
    }
    if (appUrl && appFile) {
      throw new DeviceCloudError('Pass either appUrl or appFile, not both.');
    }
    if (localOptIn) {
      await waitForProviderAvailability({
        provider,
        waitMs: availabilityWaitMs,
        pollMs: availabilityPollMs,
        sleep,
        now,
      });
    }
    if (appFile) {
      const resolvedAppFile = path.resolve(root, appFile);
      logLine(`APP upload start: file=${path.basename(resolvedAppFile)}`);
      app = await provider.uploadApp({ filePath: resolvedAppFile });
      logLine(`APP upload ready: id=${app?.id ?? 'none'} url=${app?.url ?? 'none'}`);
    } else {
      logLine('APP cache hit: reusing existing provider upload');
      app = { url: requireNonEmptyString(appUrl, 'appUrl') };
    }

    if (suiteUrl) {
      const resolvedSuiteUrl = requireNonEmptyString(suiteUrl, 'suiteUrl');
      logLine('SUITE reuse: using existing provider test suite upload');
      suite = { url: resolvedSuiteUrl };
    } else if (suiteZip) {
      const zipFile = path.resolve(root, suiteZip);
      logLine(`SUITE upload start: file=${path.basename(zipFile)}`);
      suite = await provider.uploadTestSuite({ filePath: zipFile });
      logLine(`SUITE upload ready: id=${suite?.id ?? 'none'} url=${suite?.url ?? 'none'}`);
    } else {
      tempWorkDir = fs.mkdtempSync(path.join(os.tmpdir(), 'device-cloud-suite-'));
      logLine(`SUITE prepare: flows=${Array.isArray(flows) ? flows.length : 'all'}`);
      const prepared = await prepareSuite({
        root,
        manifest,
        providerEntry,
        sourceDir: suiteDir,
        workDir: tempWorkDir,
        flows,
      });
      logLine(`SUITE upload start: zip=${path.basename(prepared.zipPath)}`);
      suite = await provider.uploadTestSuite({ filePath: prepared.zipPath });
      logLine(`SUITE upload ready: id=${suite?.id ?? 'none'} url=${suite?.url ?? 'none'}`);
    }

    if (local) {
      if (!localIdentifier || !SAFE_IDENTIFIER_PATTERN.test(localIdentifier)) {
        throw new DeviceCloudError('A safe localIdentifier is required when local is true.');
      }
      if (!tunnelBinary) {
        throw new DeviceCloudError(
          'tunnelBinary is required for local runs (pass --tunnel-binary).'
        );
      }
      logLine(`TUNNEL start: identifier=${localIdentifier}`);
      tunnel = await provider.startTunnel({
        binaryPath: path.resolve(root, tunnelBinary),
        localIdentifier,
      });
      logLine(`TUNNEL ready: identifier=${localIdentifier}`);
    }

    const startRequest = {
      platform,
      appUrl: app.url,
      testSuiteUrl: suite.url,
      device,
      local,
      localIdentifier,
      execute: flows,
      project,
      maestroVersion,
      envVariables,
    };
    buildId = await provider.startBuild(startRequest);
    logLine(
      `BUILD start: buildId=${buildId} platform=${platform} device=${device} flows=${
        Array.isArray(flows) ? flows.length : 'unknown'
      }`
    );
    build = await pollBuild({
      provider,
      buildId,
      intervalMs: pollIntervalMs,
      timeoutMs,
      sleep,
      now,
      signal,
      heartbeatIntervalMs,
      log: (line) => {
        if (typeof log === 'function') log(line);
      },
    });
    if (build.id && build.id !== buildId) {
      buildId = build.id;
      logLine(`BUILD id updated: buildId=${buildId}`);
    }
    logLine(
      `BUILD finished: buildId=${buildId} status=${build.status ?? 'unknown'} duration=${
        build.durationSeconds ?? 0
      }s`
    );

    const sessionRefs = Array.isArray(build.sessions) ? build.sessions : [];
    if (sessionRefs.length > 0) {
      logLine(`SESSIONS fetch start: count=${sessionRefs.length}`);
    }
    for (const sessionRef of sessionRefs) {
      if (!sessionRef || !asText(sessionRef.id)) continue;
      const session = await provider.getSession(buildId, sessionRef.id);
      sessions.push(session);
    }
    flowRecords = collectFlowRecords(sessions);
    logLine(`FLOWS collected: sessions=${sessions.length} flows=${flowRecords.length}`);
    artifactErrors = await downloadFlowArtifacts({
      provider,
      flowRecords,
      outputDir: path.resolve(outputDir),
      skipArtifacts,
      artifactMode,
      log: logLine,
    });
    const result = createNormalizedRunResult({
      providerName: providerLabel,
      platform,
      device,
      build,
      sessions,
      flows: flowRecords,
      artifactErrors,
      app,
      suite,
      startedAt,
      finishedAt: new Date(now()).toISOString(),
    });
    writeDeviceCloudOutputs(outputDir, result, { shard });
    return { exitCode: result.status === 'passed' ? 0 : 1, result };
  } catch (error) {
    if (buildId) {
      try {
        const current = build ?? (await provider.getBuild(buildId).catch(() => null));
        if (!current || !TERMINAL_BUILD_STATUSES.has(current.status)) {
          await provider.cancelBuild(buildId);
        }
      } catch {
        // Best-effort cancellation; preserve the original error.
      }
    }
    const errorMessage =
      error instanceof DeviceCloudError
        ? error.message
        : error?.expose === true && asText(error.message)
          ? error.message
          : `Device-cloud run failed: ${error?.name || 'error'}`;
    const result = createNormalizedRunResult({
      providerName: providerLabel,
      platform,
      device,
      build,
      sessions,
      flows: flowRecords.length > 0 ? flowRecords : null,
      artifactErrors,
      app,
      suite,
      errorMessage,
      startedAt,
      finishedAt: new Date(now()).toISOString(),
    });
    if (outputDir) writeDeviceCloudOutputs(outputDir, result, { shard });
    return { exitCode: 1, result, error };
  } finally {
    if (tunnel) {
      try {
        await tunnel.stop();
      } catch {
        // Tunnel teardown is best-effort; the CI job always tears down the job too.
      }
    }
    if (tempWorkDir) fs.rmSync(tempWorkDir, { recursive: true, force: true });
  }
}

export async function fetchDeviceCloudArtifacts({
  provider,
  providerName = null,
  buildId,
  outputDir,
  artifactMode = DEFAULT_ARTIFACT_MODE,
}) {
  if (!buildId) throw new DeviceCloudError('--build-id is required for fetch.');
  if (!outputDir) throw new DeviceCloudError('--output-dir is required for fetch.');
  const providerLabel = providerName ?? provider?.name ?? 'provider';
  const build = await provider.getBuild(buildId);
  const sessions = [];
  const sessionRefs = Array.isArray(build.sessions) ? build.sessions : [];
  for (const sessionRef of sessionRefs) {
    if (!sessionRef || !asText(sessionRef.id)) continue;
    sessions.push(await provider.getSession(buildId, sessionRef.id));
  }
  const flowRecords = collectFlowRecords(sessions);
  const artifactErrors = await downloadFlowArtifacts({
    provider,
    flowRecords,
    outputDir: path.resolve(outputDir),
    artifactMode,
  });
  const document = {
    schemaVersion: 1,
    provider: providerLabel,
    buildId,
    build: {
      id: build.id ?? buildId,
      status: build.status,
      rawStatus: build.rawStatus ?? null,
      durationSeconds: build.durationSeconds ?? 0,
    },
    flows: flowRecords.map((flow) => ({
      sessionId: flow.sessionId,
      id: flow.id,
      name: flow.name,
      status: flow.status,
      rawStatus: flow.rawStatus,
      durationSeconds: flow.durationSeconds,
      artifacts: flow.artifacts,
    })),
    artifactErrors,
  };
  fs.mkdirSync(path.resolve(outputDir), { recursive: true });
  fs.writeFileSync(
    path.join(path.resolve(outputDir), 'device-cloud-fetch.json'),
    `${JSON.stringify(document, null, 2)}\n`,
    'utf8'
  );
  return document;
}

function parseCliArgs(argv, { valueOptions, repeatable = new Set(), booleans = new Set() } = {}) {
  const values = {};
  const allowed = new Set([...(valueOptions ?? []), ...repeatable, ...booleans]);
  for (let index = 0; index < argv.length; index += 1) {
    const rawArgument = argv[index];
    let argument = rawArgument;
    let inlineValue;
    if (rawArgument.startsWith('--') && rawArgument.includes('=')) {
      const equals = rawArgument.indexOf('=');
      argument = rawArgument.slice(0, equals);
      inlineValue = rawArgument.slice(equals + 1);
    }
    if (!argument.startsWith('--')) {
      throw new DeviceCloudError(`Unexpected argument: ${rawArgument}`);
    }
    if (booleans.has(argument)) {
      if (inlineValue !== undefined) {
        throw new DeviceCloudError(`${argument} does not take a value.`);
      }
      values[argument] = true;
      continue;
    }
    if (!allowed.has(argument)) {
      throw new DeviceCloudError(`Unknown option: ${argument}`);
    }
    let value = inlineValue;
    if (value === undefined) {
      const next = argv[index + 1];
      if (next === undefined || next.startsWith('--')) {
        throw new DeviceCloudError(`Missing value for ${argument}`);
      }
      value = next;
      index += 1;
    }
    if (repeatable.has(argument)) {
      if (!Array.isArray(values[argument])) values[argument] = [];
      values[argument].push(value);
    } else if (values[argument] !== undefined) {
      throw new DeviceCloudError(`Duplicate option: ${argument}`);
    } else {
      values[argument] = value;
    }
  }
  return values;
}

function parseBooleanOption(value, name) {
  if (value === undefined) return undefined;
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new DeviceCloudError(`${name} must be true or false.`);
}

function parsePositiveIntOption(value, name, fallback) {
  if (value === undefined) return fallback;
  if (!/^\d+$/.test(value) || Number(value) <= 0) {
    throw new DeviceCloudError(`${name} must be a positive integer.`);
  }
  return Number(value);
}

function resolveManifestPath(manifestOption) {
  return path.resolve(process.cwd(), manifestOption ?? DEFAULT_MANIFEST_PATH);
}

function resolveRoot(rootOption) {
  return path.resolve(process.cwd(), rootOption ?? '.');
}

function combineSelectors(options, { flowKey = '--flow', specKey = '--spec' } = {}) {
  const flows = [...(options[flowKey] ?? []), ...(options['--selector'] ?? [])];
  const specs = [...(options[specKey] ?? []), ...(options['--selector'] ?? [])];
  return { flows, specs };
}

function planDeviceCloud(args) {
  const options = parseCliArgs(args, {
    valueOptions: new Set([
      '--manifest',
      '--suite',
      '--platform',
      '--device-ref',
      '--device',
      '--browser-ref',
      '--provider',
      '--root',
      '--shard',
    ]),
    repeatable: new Set(['--flow', '--spec', '--selector']),
    booleans: new Set(['--all-flows', '--help']),
  });
  if (options['--help']) return { exitCode: 0, output: PLAN_USAGE };
  const shard = parseShardSpec(options['--shard']);
  const manifestPath = resolveManifestPath(options['--manifest']);
  const manifest = loadDeviceCloudManifest(manifestPath);
  const root = resolveRoot(options['--root']);
  const suite = options['--suite'] ?? 'mobile';
  if (suite === 'mobile') {
    const target = resolveMobileTarget(manifest, {
      platform: options['--platform'],
      deviceRef: options['--device-ref'] ?? null,
      device: options['--device'] ?? null,
      provider: options['--provider'] ?? null,
    });
    const { flows: flowTokens, specs: specTokens } = combineSelectors(options);
    if (specTokens.length > 0) {
      throw new DeviceCloudError('Use --flow for mobile selections, not --spec.');
    }
    const selectedFlows = options['--all-flows']
      ? discoverMobileFlows({ root, manifest })
      : validateFlowSelection({ flows: flowTokens, root, manifest, enforceCaps: true });
    const flows = selectShard(selectedFlows, shard);
    if (flows.length === 0) {
      throw new DeviceCloudError('No mobile flows were selected.');
    }
    const output = {
      schemaVersion: 1,
      suite: 'mobile',
      platform: target.platform,
      provider: target.provider,
      deviceRef: target.deviceRef,
      device: target.device,
      tunnelHost: target.providerEntry.tunnelHost ?? null,
      shard,
      flows,
      capabilities: target.capabilities,
      caps: manifest.caps,
      plannedProviderRuns: 1,
      providerCallsDuringPlan: 0,
    };
    return { exitCode: 0, output: `${JSON.stringify(output, null, 2)}\n` };
  }
  if (suite === 'web' || suite === 'management-web') {
    const target = resolveBrowserTarget(manifest, {
      suite,
      browserRef: options['--browser-ref'] ?? null,
      provider: options['--provider'] ?? null,
    });
    const { flows: flowTokens, specs: specTokens } = combineSelectors(options);
    if (flowTokens.length > 0) {
      throw new DeviceCloudError(`Use --spec for ${suite} selections, not --flow.`);
    }
    const specs = validateSpecSelection({
      root,
      manifest,
      suite,
      specs: specTokens,
      enforceCaps: true,
    });
    const output = {
      schemaVersion: 1,
      suite,
      provider: target.provider,
      browserRef: target.browserRef,
      browser: target.browser,
      label: target.label,
      sessionType: target.capabilities.sessionType,
      specs,
      capabilities: target.capabilities,
      caps: manifest.caps,
      plannedProviderRuns: specs.length,
      providerCallsDuringPlan: 0,
    };
    return { exitCode: 0, output: `${JSON.stringify(output, null, 2)}\n` };
  }
  throw new DeviceCloudError(`Unsupported suite for plan: ${suite}`);
}

async function runMobileDeviceCloud(args) {
  const options = parseCliArgs(args, {
    valueOptions: new Set([
      '--manifest',
      '--suite',
      '--platform',
      '--device-ref',
      '--device',
      '--provider',
      '--root',
      '--app-url',
      '--app-file',
      '--suite-url',
      '--suite-zip',
      '--suite-dir',
      '--local',
      '--local-identifier',
      '--tunnel-binary',
      '--project',
      '--maestro-version',
      '--timeout-file',
      '--e2e-api-base-url',
      '--output-dir',
      '--poll-interval-ms',
      '--heartbeat-interval-ms',
      '--timeout-ms',
      '--availability-wait-ms',
      '--availability-poll-ms',
      '--artifact-mode',
      '--shard',
    ]),
    repeatable: new Set(['--flow', '--spec', '--selector', '--timeout']),
    booleans: new Set([
      '--all-flows',
      '--skip-artifacts',
      '--local-opt-in',
      '--enforce-caps',
      '--help',
    ]),
  });
  if (options['--help']) return { exitCode: 0, output: RUN_USAGE };
  const shard = parseShardSpec(options['--shard']);
  const artifactMode = normalizeArtifactMode(options['--artifact-mode'], '--artifact-mode');
  const manifestPath = resolveManifestPath(options['--manifest']);
  const manifest = loadDeviceCloudManifest(manifestPath);
  const root = resolveRoot(options['--root']);
  const suite = options['--suite'] ?? 'mobile';
  if (suite !== 'mobile') {
    throw new DeviceCloudError(`run supports the mobile suite in Phase C; got suite ${suite}.`);
  }
  const target = resolveMobileTarget(manifest, {
    platform: options['--platform'],
    deviceRef: options['--device-ref'] ?? null,
    device: options['--device'] ?? null,
    provider: options['--provider'] ?? null,
  });
  const { flows: flowTokens, specs: specTokens } = combineSelectors(options);
  if (specTokens.length > 0) {
    throw new DeviceCloudError('Use --flow for mobile selections, not --spec.');
  }
  const selectedFlows = options['--all-flows']
    ? discoverMobileFlows({ root, manifest })
    : validateFlowSelection({
        flows: flowTokens,
        root,
        manifest,
        enforceCaps: Boolean(options['--enforce-caps']),
      });
  const flows = selectShard(selectedFlows, shard);
  if (flows.length === 0) throw new DeviceCloudError('No mobile flows were selected.');
  if (!options['--output-dir']) throw new DeviceCloudError('--output-dir is required for run.');
  const timeoutFile = options['--timeout-file']
    ? path.resolve(process.cwd(), options['--timeout-file'])
    : path.resolve(root, DEFAULT_TIMEOUT_FILE);
  const envVariables = {
    ...parseTimeoutEnvFile(timeoutFile),
    ...parseTimeoutOverrides(options['--timeout'] ?? []),
    E2E_API_BASE_URL: resolveMobileE2eApiBaseUrl({
      providerEntry: target.providerEntry,
      override: options['--e2e-api-base-url'] ?? null,
    }),
  };
  const maestroVersion = options['--maestro-version'] ?? DEFAULT_MAESTRO_VERSION;
  if (!target.capabilities.maestroVersions.includes(maestroVersion)) {
    throw new DeviceCloudError(
      `Provider ${target.provider} does not declare Maestro version ${maestroVersion}.`
    );
  }
  const provider = await loadDeviceCloudProvider({
    manifestPath,
    manifest,
    providerName: target.provider,
    env: process.env,
    fetchImpl: globalThis.fetch,
  });
  const controller = new AbortController();
  const onSignal = () => controller.abort();
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);
  try {
    const outcome = await runDeviceCloud({
      manifest,
      provider,
      providerEntry: target.providerEntry,
      platform: target.platform,
      device: target.device,
      providerName: target.provider,
      root,
      appUrl: options['--app-url'] ?? null,
      appFile: options['--app-file'] ?? null,
      suiteUrl: options['--suite-url'] ?? null,
      suiteZip: options['--suite-zip'] ?? null,
      suiteDir: options['--suite-dir'] ? path.resolve(root, options['--suite-dir']) : null,
      flows,
      local: parseBooleanOption(options['--local'], '--local') ?? true,
      localIdentifier: options['--local-identifier'] ?? null,
      localOptIn: Boolean(options['--local-opt-in']),
      availabilityWaitMs: parsePositiveIntOption(
        options['--availability-wait-ms'],
        '--availability-wait-ms',
        DEFAULT_AVAILABILITY_WAIT_MS
      ),
      availabilityPollMs: parsePositiveIntOption(
        options['--availability-poll-ms'],
        '--availability-poll-ms',
        DEFAULT_AVAILABILITY_POLL_MS
      ),
      tunnelBinary: options['--tunnel-binary'] ?? process.env.DEVICE_CLOUD_TUNNEL_BINARY ?? null,
      project: options['--project'] ?? null,
      maestroVersion,
      envVariables,
      outputDir: path.resolve(process.cwd(), options['--output-dir']),
      pollIntervalMs: parsePositiveIntOption(
        options['--poll-interval-ms'],
        '--poll-interval-ms',
        DEFAULT_POLL_INTERVAL_MS
      ),
      heartbeatIntervalMs: parsePositiveIntOption(
        options['--heartbeat-interval-ms'],
        '--heartbeat-interval-ms',
        DEFAULT_HEARTBEAT_INTERVAL_MS
      ),
      timeoutMs: parsePositiveIntOption(
        options['--timeout-ms'],
        '--timeout-ms',
        DEFAULT_RUN_TIMEOUT_MS
      ),
      skipArtifacts: Boolean(options['--skip-artifacts']),
      artifactMode,
      shard,
      signal: controller.signal,
    });
    return {
      exitCode: outcome.exitCode,
      output: formatDeviceCloudSummary(outcome.result),
      error: outcome.error?.message ?? null,
    };
  } finally {
    process.removeListener('SIGINT', onSignal);
    process.removeListener('SIGTERM', onSignal);
  }
}

async function checkBusy(args) {
  const options = parseCliArgs(args, {
    valueOptions: new Set([
      '--repo',
      '--token',
      '--current-run-id',
      '--runs-file',
      '--output-file',
    ]),
    booleans: new Set(['--help']),
  });
  if (options['--help']) return { exitCode: 0, output: BUSY_USAGE };
  const runs = options['--runs-file']
    ? JSON.parse(fs.readFileSync(path.resolve(options['--runs-file']), 'utf8'))
    : await fetchActiveCloudWorkflowRuns({
        repo: options['--repo'] ?? process.env.GITHUB_REPOSITORY,
        token: options['--token'] ?? process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN,
      });
  const result = evaluateCloudBusy({
    runs,
    currentRunId: options['--current-run-id'] ?? process.env.GITHUB_RUN_ID ?? null,
  });
  if (options['--output-file']) {
    fs.mkdirSync(path.dirname(path.resolve(options['--output-file'])), { recursive: true });
    fs.writeFileSync(
      path.resolve(options['--output-file']),
      `${JSON.stringify(result, null, 2)}\n`,
      'utf8'
    );
  }
  return { exitCode: 0, output: `${JSON.stringify(result, null, 2)}\n` };
}

async function cancelDeviceCloud(args) {
  const options = parseCliArgs(args, {
    valueOptions: new Set([
      '--manifest',
      '--provider',
      '--build-id',
      '--run-id',
      '--suite',
      '--platform',
    ]),
    booleans: new Set(['--help']),
  });
  if (options['--help']) return { exitCode: 0, output: CANCEL_USAGE };
  const manifestPath = resolveManifestPath(options['--manifest']);
  const manifest = loadDeviceCloudManifest(manifestPath);
  const providerName = options['--provider'] ?? 'browserstack';
  const buildId = options['--build-id'] ?? options['--run-id'];
  if (!buildId) throw new DeviceCloudError('--build-id is required for cancel.');
  const provider = await loadDeviceCloudProvider({
    manifestPath,
    manifest,
    providerName,
    env: process.env,
    fetchImpl: globalThis.fetch,
  });
  await provider.cancelBuild(buildId);
  return {
    exitCode: 0,
    output: `${JSON.stringify({ cancelled: true, provider: providerName, buildId }, null, 2)}\n`,
  };
}

async function fetchDeviceCloud(args) {
  const options = parseCliArgs(args, {
    valueOptions: new Set([
      '--manifest',
      '--provider',
      '--build-id',
      '--run-id',
      '--output-dir',
      '--suite',
      '--platform',
      '--artifact-mode',
    ]),
    booleans: new Set(['--help']),
  });
  if (options['--help']) return { exitCode: 0, output: FETCH_USAGE };
  const artifactMode = normalizeArtifactMode(options['--artifact-mode'], '--artifact-mode');
  const manifestPath = resolveManifestPath(options['--manifest']);
  const manifest = loadDeviceCloudManifest(manifestPath);
  const providerName = options['--provider'] ?? 'browserstack';
  const buildId = options['--build-id'] ?? options['--run-id'];
  if (!buildId) throw new DeviceCloudError('--build-id is required for fetch.');
  if (!options['--output-dir']) throw new DeviceCloudError('--output-dir is required for fetch.');
  const provider = await loadDeviceCloudProvider({
    manifestPath,
    manifest,
    providerName,
    env: process.env,
    fetchImpl: globalThis.fetch,
  });
  const document = await fetchDeviceCloudArtifacts({
    provider,
    providerName,
    buildId,
    outputDir: path.resolve(process.cwd(), options['--output-dir']),
    artifactMode,
  });
  return { exitCode: 0, output: `${JSON.stringify(document, null, 2)}\n` };
}

async function normalizeDeviceCloud(args) {
  const options = parseCliArgs(args, {
    valueOptions: new Set([
      '--manifest',
      '--provider',
      '--input',
      '--output-dir',
      '--platform',
      '--device',
      '--started-at',
      '--finished-at',
    ]),
    booleans: new Set(['--help']),
  });
  if (options['--help']) return { exitCode: 0, output: NORMALIZE_USAGE };
  const manifestPath = resolveManifestPath(options['--manifest']);
  const manifest = loadDeviceCloudManifest(manifestPath);
  const providerName = options['--provider'] ?? 'browserstack';
  const provider = await loadDeviceCloudProvider({
    manifestPath,
    manifest,
    providerName,
    env: process.env,
    fetchImpl: globalThis.fetch,
  });
  if (typeof provider.normalizeRawRun !== 'function') {
    throw new DeviceCloudError(
      `Provider ${providerName} does not support raw fixture normalization.`
    );
  }
  if (!options['--input']) throw new DeviceCloudError('--input is required for normalize.');
  let raw;
  try {
    const text =
      options['--input'] === '-'
        ? fs.readFileSync(0, 'utf8')
        : fs.readFileSync(path.resolve(process.cwd(), options['--input']), 'utf8');
    raw = JSON.parse(text);
  } catch {
    throw new DeviceCloudError('Cannot read or parse normalize input fixture.');
  }
  const normalized = provider.normalizeRawRun(raw);
  const result = createNormalizedRunResult({
    providerName,
    platform: options['--platform'] ?? normalized.platform,
    device: options['--device'] ?? normalized.device,
    build: normalized.build,
    sessions: normalized.sessions,
    app: normalized.app,
    suite: normalized.suite,
    errorMessage: normalized.errorMessage,
    startedAt: options['--started-at'] ?? null,
    finishedAt: options['--finished-at'] ?? null,
  });
  if (options['--output-dir']) {
    writeDeviceCloudOutputs(path.resolve(process.cwd(), options['--output-dir']), result);
  }
  return { exitCode: 0, output: `${JSON.stringify(result, null, 2)}\n` };
}

export const USAGE = `Usage: node scripts/ci/device-cloud.mjs <command> [options]

Commands:
  plan       Resolve a provider-neutral mobile or browser selection without provider calls.
  run        Run a mobile Maestro selection on the device cloud and write artifacts/reports.
  cancel     Ask the selected provider to stop a build/session.
  fetch      Download artifacts for a provider-neutral run id without a dashboard.
  normalize  Convert a raw provider response fixture into the shared report contract.
  check-busy Check for an active CI cloud E2E run across nightly-e2e.yml and on-demand-e2e.yml.

Run "node scripts/ci/device-cloud.mjs <command> --help" for options.
`;

export const PLAN_USAGE = `Usage:
  node scripts/ci/device-cloud.mjs plan [options]

Options:
  --manifest <file>       Device-cloud manifest (default scripts/ci/device-cloud-manifest.json)
  --suite <suite>         mobile, web, or management-web (default mobile)
  --platform <ios|android>
  --device-ref <ref>      Manifest device ref (ios-standard, android-standard)
  --device <name>         Raw device name (requires --provider unless in manifest)
  --browser-ref <ref>     Manifest browser ref (chromium-desktop)
  --provider <name>       Provider override
  --flow <id>             Flow id/filename (repeatable; mobile)
  --spec <path>           Spec path or basename (repeatable; web/management-web)
  --selector <value>      Generic selector alias for --flow/--spec (repeatable)
  --all-flows             Use all non-excluded mobile flows (still cap-checked by plan)
  --shard <index>/<total> Run only one disjoint slice of the selected flows
  --root <dir>            Repository root (default cwd)
`;

export const RUN_USAGE = `Usage:
  node scripts/ci/device-cloud.mjs run [options]

Options:
  --manifest <file>       Device-cloud manifest (default scripts/ci/device-cloud-manifest.json)
  --suite <suite>         Only mobile is supported for run in Phase C
  --platform <ios|android>
  --device-ref <ref>      Manifest device ref
  --device <name>         Raw device name (requires --provider)
  --provider <name>       Provider override
  --flow <id>             Flow id/filename (repeatable)
  --selector <id>         Generic selector alias for --flow (repeatable)
  --all-flows             Use all non-excluded mobile flows
  --shard <index>/<total> Run only one disjoint slice of the selected flows
  --root <dir>            Repository root (default cwd)
  --app-url <bs://...>    Existing provider app reference
  --app-file <path>       App binary to upload
  --suite-url <bs://...>  Existing provider suite reference
  --suite-zip <path>      Maestro suite zip to upload
  --suite-dir <dir>       Maestro flow directory to copy/rewrite/zip (default manifest flowRoot)
  --local <true|false>    Use the provider local tunnel (default true)
  --local-identifier <id> Tunnel identifier for local runs
  --tunnel-binary <path>  Provider tunnel binary (or DEVICE_CLOUD_TUNNEL_BINARY)
  --local-opt-in          Check plan availability and wait up to 2-3 minutes before failing
  --availability-wait-ms <n>  Local opt-in wait budget (default 150000)
  --availability-poll-ms <n>  Local opt-in poll interval (default 10000)
  --project <name>        Provider project label
  --maestro-version <v>   Maestro version declared by provider (default 2.12.0)
  --timeout-file <file>   TIMEOUT_* env file (default apps/mobile/e2e/shared/timeouts.env)
  --timeout <NAME=value>  Override one TIMEOUT_* variable (repeatable)
  --e2e-api-base-url <url> Maestro E2E_API_BASE_URL (default http://<tunnelHost>:4230/api/v2)
  --output-dir <dir>      Required output directory for artifacts/reports
  --poll-interval-ms <n>  Build poll interval (default 15000)
  --heartbeat-interval-ms <n>  Progress heartbeat interval (default 60000)
  --timeout-ms <n>        Build polling timeout (default 14400000)
  --skip-artifacts        Do not download provider artifacts
  --artifact-mode <mode>  Artifact policy: failures-only (default) or all
  --enforce-caps          Reject mobile flow selections over manifest caps
`;

export const CANCEL_USAGE = `Usage:
  node scripts/ci/device-cloud.mjs cancel [options]

Options:
  --manifest <file>       Device-cloud manifest
  --provider <name>       Provider id (default browserstack)
  --build-id <id>         Provider-neutral build/run id (alias --run-id)
`;

export const FETCH_USAGE = `Usage:
  node scripts/ci/device-cloud.mjs fetch [options]

Options:
  --manifest <file>       Device-cloud manifest
  --provider <name>       Provider id (default browserstack)
  --build-id <id>         Provider-neutral build/run id (alias --run-id)
  --output-dir <dir>      Directory for downloaded artifacts and fetch metadata
  --artifact-mode <mode>  Artifact policy: failures-only (default) or all
`;

export const NORMALIZE_USAGE = `Usage:
  node scripts/ci/device-cloud.mjs normalize [options]

Options:
  --manifest <file>       Device-cloud manifest
  --provider <name>       Provider id (default browserstack)
  --input <file|->        Raw provider response fixture JSON
  --output-dir <dir>      Write device-cloud-result.json, failures.json, index.html, manifest.json
  --platform <name>       Override inferred platform context
  --device <name>         Override inferred device context
  --started-at <iso>      Context timestamp
  --finished-at <iso>     Context timestamp
`;

export const BUSY_USAGE = `Usage:
  node scripts/ci/device-cloud.mjs check-busy [options]

Options:
  --repo <owner/repo>     GitHub repository (default GITHUB_REPOSITORY)
  --token <token>         GitHub token (default GH_TOKEN/GITHUB_TOKEN)
  --current-run-id <id>   Ignore this run (default GITHUB_RUN_ID)
  --runs-file <json>      Fixture override instead of calling GitHub API
  --output-file <path>    Write JSON result to a file
`;

export async function runCli(argv = process.argv.slice(2)) {
  if (argv.length === 0 || argv[0] === '--help' || argv[0] === '-h') {
    return { exitCode: 0, output: USAGE };
  }
  const [command, ...rest] = argv;
  if (command === 'plan') return planDeviceCloud(rest);
  if (command === 'run') return runMobileDeviceCloud(rest);
  if (command === 'check-busy') return checkBusy(rest);
  if (command === 'cancel') return cancelDeviceCloud(rest);
  if (command === 'fetch') return fetchDeviceCloud(rest);
  if (command === 'normalize') return normalizeDeviceCloud(rest);
  throw new DeviceCloudError(`Unknown command: ${command}`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  try {
    const result = await runCli(process.argv.slice(2));
    if (result.output) process.stdout.write(result.output);
    if (result.error) process.stderr.write(`${result.error}\n`);
    process.exitCode = result.exitCode;
  } catch (error) {
    process.stderr.write(`device-cloud: ${error?.message || 'unexpected error'}\n`);
    process.exitCode = 2;
  }
}
