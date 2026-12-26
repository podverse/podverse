#!/usr/bin/env node
// Provider-neutral device-cloud CLI and orchestration. Core code speaks in suites,
// platforms, devices/browsers, flows, builds, sessions, artifacts, and normalized report
// fragments; only the provider adapter under ./providers knows browserstack API/env shapes.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEVICE_CLOUD_SCHEMA_VERSION = 1;
export const CLOUD_WORKFLOWS = ['nightly-e2e.yml', 'pr-e2e.yml'];
export const DEFAULT_MANIFEST_PATH = 'scripts/ci/device-cloud-manifest.json';
export const DEFAULT_MAESTRO_VERSION = '2.12.0';
export const DEFAULT_POLL_INTERVAL_MS = 10000;
export const DEFAULT_RUN_TIMEOUT_MS = 60 * 60 * 1000;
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
  maestroCommands: { fileName: 'maestro-commands.json', optional: false },
  deviceLog: { fileName: 'device.log', optional: false },
  maestroLog: { fileName: 'maestro.log', optional: false },
  screenshots: { fileName: 'screenshots.zip', optional: false },
  video: { fileName: 'video.mp4', optional: false },
  networkLog: { fileName: 'network-log.json', optional: true },
  crashLogs: { fileName: 'crash-logs.json', optional: true },
};
const PROVIDER_MODULES = {
  browserstack: './providers/browserstack.mjs',
};

export class DeviceCloudError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DeviceCloudError';
  }
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function asText(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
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
        for (const version of mobile.maestroVersions)
          requireNonEmptyString(version, `providers.${providerName}.mobile.maestroVersions[]`);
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
        for (const browser of web.browsers)
          requireNonEmptyString(browser, `providers.${providerName}.capabilities.web.browsers[]`);
      }
    }
  }

  if (!isPlainObject(manifest.devices) || Object.keys(manifest.devices).length === 0) {
    throw new DeviceCloudError('Device-cloud manifest devices must be a non-empty object.');
  }
  for (const [deviceRef, entry] of Object.entries(manifest.devices)) {
    if (!isPlainObject(entry))
      throw new DeviceCloudError(`Device entry ${deviceRef} must be an object.`);
    const providerName = requireNonEmptyString(entry.provider, `devices.${deviceRef}.provider`);
    const provider = manifest.providers[providerName];
    if (!provider)
      throw new DeviceCloudError(
        `Device ${deviceRef} references unknown provider ${providerName}.`
      );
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
    if (!isPlainObject(entry))
      throw new DeviceCloudError(`Browser entry ${browserRef} must be an object.`);
    const providerName = requireNonEmptyString(entry.provider, `browsers.${browserRef}.provider`);
    const provider = manifest.providers[providerName];
    if (!provider)
      throw new DeviceCloudError(
        `Browser ${browserRef} references unknown provider ${providerName}.`
      );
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

  if (!isPlainObject(manifest.mobile)) {
    throw new DeviceCloudError('Device-cloud manifest mobile settings must be an object.');
  }
  requireNonEmptyString(manifest.mobile.flowRoot, 'mobile.flowRoot');
  if (manifest.mobile.excludeFlows !== undefined) {
    if (!Array.isArray(manifest.mobile.excludeFlows)) {
      throw new DeviceCloudError('mobile.excludeFlows must be an array.');
    }
    for (const flow of manifest.mobile.excludeFlows) {
      if (typeof flow !== 'string' || !FLOW_ID_PATTERN.test(flow)) {
        throw new DeviceCloudError(`mobile.excludeFlows has an invalid flow id: ${flow}`);
      }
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

export function resolveMobileTarget(
  manifest,
  { platform, deviceRef = null, device = null, provider = null } = {}
) {
  if (platform !== 'ios' && platform !== 'android') {
    throw new DeviceCloudError('--platform must be ios or android for mobile suites.');
  }
  let manifestEntry;
  let resolvedDeviceRef = deviceRef;
  let resolvedProvider = provider;
  let resolvedDevice = device;
  if (deviceRef !== null && deviceRef !== undefined) {
    manifestEntry = manifest.devices[deviceRef];
    if (!manifestEntry) {
      throw new DeviceCloudError(`Unknown device ref: ${deviceRef}`);
    }
    if (manifestEntry.platform !== platform) {
      throw new DeviceCloudError(
        `Device ref ${deviceRef} is for platform ${manifestEntry.platform}, not ${platform}.`
      );
    }
    if (resolvedProvider && resolvedProvider !== manifestEntry.provider) {
      throw new DeviceCloudError(
        `Device ref ${deviceRef} belongs to provider ${manifestEntry.provider}, not ${resolvedProvider}.`
      );
    }
    resolvedProvider = manifestEntry.provider;
    if (!resolvedDevice) resolvedDevice = manifestEntry.device;
  } else {
    if (!resolvedDevice) {
      throw new DeviceCloudError('Provide --device-ref or --device for a mobile run.');
    }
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

export function resolveBrowserTarget(manifest, { browserRef, provider = null } = {}) {
  const ref = requireNonEmptyString(browserRef, '--browser-ref');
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
  const flowRoot = path.resolve(root, manifest.mobile.flowRoot);
  let entries;
  try {
    entries = fs.readdirSync(flowRoot, { withFileTypes: true });
  } catch {
    throw new DeviceCloudError(`Cannot read mobile flow directory: ${flowRoot}`);
  }
  const excluded = new Set(manifest.mobile.excludeFlows ?? []);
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
  const excluded = new Set(manifest.mobile.excludeFlows ?? []);
  const flowRoot = path.resolve(root, manifest.mobile.flowRoot);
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

export function prepareMobileSuite({
  root = process.cwd(),
  manifest,
  providerEntry,
  sourceDir = null,
  workDir,
}) {
  const tunnelHost = asText(providerEntry?.tunnelHost);
  if (!tunnelHost) {
    throw new DeviceCloudError('Provider entry needs tunnelHost to rewrite the dev-client URL.');
  }
  if (!workDir) throw new DeviceCloudError('prepareMobileSuite requires a workDir.');
  const src = path.resolve(root, sourceDir ?? manifest.mobile.flowRoot);
  if (!fs.existsSync(src))
    throw new DeviceCloudError(`Mobile flow source directory missing: ${src}`);
  const suiteDir = path.join(workDir, 'suite');
  fs.cpSync(src, suiteDir, { recursive: true });
  const launcherPath = path.join(suiteDir, 'shared', 'connect-dev-client-launcher.yaml');
  if (!fs.existsSync(launcherPath)) {
    throw new DeviceCloudError('Cloud suite is missing shared/connect-dev-client-launcher.yaml.');
  }
  const original = fs.readFileSync(launcherPath, 'utf8');
  const rewritten = original
    .replaceAll('http://localhost:8081', `http://${tunnelHost}:8081`)
    .replaceAll('http://10.0.2.2:8081', `http://${tunnelHost}:8081`);
  if (rewritten === original) {
    throw new DeviceCloudError(
      'connect-dev-client-launcher.yaml had no local Metro URL to rewrite for the cloud tunnel.'
    );
  }
  fs.writeFileSync(launcherPath, rewritten, 'utf8');
  const zipPath = path.join(workDir, 'maestro-suite.zip');
  const zipResult = spawnSync('zip', ['-qr', zipPath, 'suite'], {
    cwd: workDir,
    encoding: 'utf8',
  });
  if (zipResult.error || zipResult.status !== 0) {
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
    )}/runs?per_page=100`;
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
      // The workflow file may not exist yet (for example pr-e2e.yml before plan 08b).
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
    if (Array.isArray(payload?.workflow_runs)) runs.push(...payload.workflow_runs);
  }
  return runs;
}

async function defaultSleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function pollBuild({
  provider,
  buildId,
  intervalMs = DEFAULT_POLL_INTERVAL_MS,
  timeoutMs = DEFAULT_RUN_TIMEOUT_MS,
  sleep = defaultSleep,
  now = () => Date.now(),
  signal = null,
}) {
  const startedAt = now();
  let build = await provider.getBuild(buildId);
  while (!TERMINAL_BUILD_STATUSES.has(build.status)) {
    if (signal?.aborted) {
      throw new DeviceCloudError('Device-cloud run was cancelled.');
    }
    if (now() - startedAt >= timeoutMs) {
      throw new DeviceCloudError(`Timed out waiting for device-cloud build ${buildId}.`);
    }
    await sleep(intervalMs);
    build = await provider.getBuild(buildId);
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

async function downloadFlowArtifacts({ provider, flowRecords, outputDir, skipArtifacts = false }) {
  const artifactErrors = [];
  if (skipArtifacts) return artifactErrors;
  const rawRoot = path.join(outputDir, 'raw');
  fs.mkdirSync(rawRoot, { recursive: true });
  let index = 0;
  for (const flow of flowRecords) {
    const folder = `${String(index).padStart(2, '0')}-${safeSlug(flow.name)}`;
    index += 1;
    for (const [artifactName, url] of Object.entries(flow.sourceArtifacts)) {
      const spec = ARTIFACT_FILES[artifactName];
      if (!spec || !asText(url)) continue;
      const relative = path.posix.join('raw', 'flows', folder, spec.fileName);
      try {
        const buffer = await provider.downloadArtifact(url);
        const target = path.join(outputDir, ...relative.split('/'));
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, buffer);
        flow.artifacts[artifactName] = relative;
      } catch (error) {
        if (!spec.optional) {
          artifactErrors.push({
            flow: flow.name,
            artifact: artifactName,
            error: asText(error?.message) ?? 'artifact download failed',
          });
        }
      }
    }
  }
  return artifactErrors;
}

function normalizeCounts(flows) {
  const total = flows.length;
  const passed = flows.filter((flow) => flow.status === 'passed').length;
  const skipped = flows.filter((flow) => flow.status === 'skipped').length;
  const failed = total - passed - skipped;
  return { total, passed, failed, skipped, quarantined: 0 };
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
    if (flow.syntheticError) {
      failures.push({
        flow: flow.name,
        slug: safeSlug(flow.name),
        errorType: 'error',
        error: flow.syntheticError,
      });
      continue;
    }
    const rawStatus = flow.rawStatus ? `${flow.rawStatus}` : flow.status;
    const errorType = /timeout|timedout|timed-out/i.test(rawStatus) ? 'timeout' : 'error';
    failures.push({
      flow: flow.name,
      slug: safeSlug(flow.name),
      errorType,
      error: `Maestro flow ${flow.name} ended ${rawStatus}.`,
    });
  }
  const normalizedFlows = flowRecords.map((flow) => ({
    sessionId: flow.sessionId,
    id: flow.id,
    name: flow.name,
    status: flow.status,
    rawStatus: flow.rawStatus,
    durationSeconds: flow.durationSeconds,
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
      .map((failure) => `<li>${escapeHtml(failure.flow)}: ${escapeHtml(failure.error)}</li>`)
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

export function writeDeviceCloudOutputs(outputDir, result) {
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
    job: `mobile-${result.platform}`,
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

async function defaultPrepareSuite(options) {
  return prepareMobileSuite(options);
}

export async function fetchDeviceCloudBuild({
  provider,
  providerName = null,
  platform,
  device,
  buildId,
  outputDir,
  skipArtifacts = false,
  intervalMs = DEFAULT_POLL_INTERVAL_MS,
  timeoutMs = DEFAULT_RUN_TIMEOUT_MS,
  sleep = defaultSleep,
  now = () => Date.now(),
  signal = null,
} = {}) {
  if (!provider) throw new DeviceCloudError('provider is required.');
  if (!outputDir) throw new DeviceCloudError('outputDir is required for fetch.');
  if (!asText(buildId)) throw new DeviceCloudError('buildId is required for fetch.');
  const build = await pollBuild({
    provider,
    buildId,
    intervalMs,
    timeoutMs,
    sleep,
    now,
    signal,
  });
  const sessions = [];
  for (const sessionRef of Array.isArray(build.sessions) ? build.sessions : []) {
    if (!sessionRef || !asText(sessionRef.id)) continue;
    sessions.push(await provider.getSession(buildId, sessionRef.id));
  }
  const flowRecords = collectFlowRecords(sessions);
  const artifactErrors = skipArtifacts
    ? []
    : await downloadFlowArtifacts({
        provider,
        flowRecords,
        outputDir: path.resolve(outputDir),
        skipArtifacts,
      });
  const finishedAt = new Date(now()).toISOString();
  const result = createNormalizedRunResult({
    providerName: providerName ?? provider?.name ?? 'provider',
    platform,
    device,
    build,
    sessions,
    flows: flowRecords,
    artifactErrors,
    startedAt: build.startTime ?? build.createdAt ?? null,
    finishedAt,
  });
  writeDeviceCloudOutputs(outputDir, result);
  return result;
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
  tunnelBinary = null,
  project = null,
  maestroVersion = DEFAULT_MAESTRO_VERSION,
  envVariables = {},
  outputDir,
  pollIntervalMs = DEFAULT_POLL_INTERVAL_MS,
  timeoutMs = DEFAULT_RUN_TIMEOUT_MS,
  skipArtifacts = false,
  sleep = defaultSleep,
  now = () => Date.now(),
  signal = null,
  prepareSuite = defaultPrepareSuite,
} = {}) {
  if (!outputDir) throw new DeviceCloudError('outputDir is required.');
  const startedAt = new Date(now()).toISOString();
  const providerLabel = providerName ?? provider?.name ?? 'provider';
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
    app = appFile
      ? await provider.uploadApp({ filePath: path.resolve(root, appFile) })
      : { url: requireNonEmptyString(appUrl, 'appUrl') };

    if (suiteUrl) {
      suite = { url: requireNonEmptyString(suiteUrl, 'suiteUrl') };
    } else if (suiteZip) {
      const zipFile = path.resolve(root, suiteZip);
      suite = await provider.uploadTestSuite({ filePath: zipFile });
    } else {
      tempWorkDir = fs.mkdtempSync(path.join(os.tmpdir(), 'device-cloud-suite-'));
      const prepared = await prepareSuite({
        root,
        manifest,
        providerEntry,
        sourceDir: suiteDir,
        workDir: tempWorkDir,
      });
      suite = await provider.uploadTestSuite({ filePath: prepared.zipPath });
    }

    if (local) {
      if (!localIdentifier || !SAFE_IDENTIFIER_PATTERN.test(localIdentifier)) {
        throw new DeviceCloudError('A safe localIdentifier is required when local is true.');
      }
      if (!tunnelBinary) {
        throw new DeviceCloudError(
          'tunnelBinary is required for local runs (set BROWSERSTACK_LOCAL_BINARY).'
        );
      }
      tunnel = await provider.startTunnel({
        binaryPath: path.resolve(root, tunnelBinary),
        localIdentifier,
      });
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
    build = await pollBuild({
      provider,
      buildId,
      intervalMs: pollIntervalMs,
      timeoutMs,
      sleep,
      now,
      signal,
    });
    if (build.id && build.id !== buildId) buildId = build.id;

    const sessionRefs = Array.isArray(build.sessions) ? build.sessions : [];
    for (const sessionRef of sessionRefs) {
      if (!sessionRef || !asText(sessionRef.id)) continue;
      const session = await provider.getSession(buildId, sessionRef.id);
      sessions.push(session);
    }
    flowRecords = collectFlowRecords(sessions);
    if (!skipArtifacts) {
      artifactErrors = await downloadFlowArtifacts({
        provider,
        flowRecords,
        outputDir: path.resolve(outputDir),
        skipArtifacts,
      });
    }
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
    writeDeviceCloudOutputs(outputDir, result);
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
      error instanceof DeviceCloudError || error?.name === 'BrowserStackError'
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
    if (outputDir) {
      writeDeviceCloudOutputs(outputDir, result);
    }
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

function parseCliArgs(argv, { repeatable = new Set(), booleans = new Set() } = {}) {
  const values = {};
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (booleans.has(argument)) {
      values[argument] = true;
      continue;
    }
    if (!argument.startsWith('--')) {
      throw new DeviceCloudError(`Unexpected argument: ${argument}`);
    }
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) {
      throw new DeviceCloudError(`Missing value for ${argument}`);
    }
    if (repeatable.has(argument)) {
      if (!Array.isArray(values[argument])) values[argument] = [];
      values[argument].push(value);
    } else if (values[argument] !== undefined) {
      throw new DeviceCloudError(`Duplicate option: ${argument}`);
    } else {
      values[argument] = value;
    }
    index += 1;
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

function planDeviceCloud(args) {
  const options = parseCliArgs(args, {
    repeatable: new Set(['--flow']),
    booleans: new Set(['--all-flows', '--enforce-caps', '--help']),
  });
  if (options['--help']) return { exitCode: 0, output: PLAN_USAGE };
  const manifest = loadDeviceCloudManifest(resolveManifestPath(options['--manifest']));
  const root = path.resolve(process.cwd(), options['--root'] ?? '.');
  const suite = options['--suite'] ?? 'mobile';
  if (suite === 'mobile') {
    const target = resolveMobileTarget(manifest, {
      platform: options['--platform'],
      deviceRef: options['--device-ref'] ?? null,
      device: options['--device'] ?? null,
      provider: options['--provider'] ?? null,
    });
    const flows = options['--all-flows']
      ? discoverMobileFlows({ root, manifest })
      : validateFlowSelection({
          flows: options['--flow'],
          root,
          manifest,
          enforceCaps: Boolean(options['--enforce-caps']),
        });
    const output = {
      schemaVersion: 1,
      suite: 'mobile',
      platform: target.platform,
      provider: target.provider,
      deviceRef: target.deviceRef,
      device: target.device,
      tunnelHost: target.providerEntry.tunnelHost ?? null,
      flows,
      capabilities: target.capabilities,
      caps: manifest.caps,
    };
    return { exitCode: 0, output: `${JSON.stringify(output, null, 2)}\n` };
  }
  if (suite === 'web' || suite === 'management-web') {
    const target = resolveBrowserTarget(manifest, {
      browserRef: options['--browser-ref'],
      provider: options['--provider'] ?? null,
    });
    const output = {
      schemaVersion: 1,
      suite,
      provider: target.provider,
      browserRef: target.browserRef,
      browser: target.browser,
      label: target.label,
      sessionType: target.capabilities.sessionType,
      capabilities: target.capabilities,
      caps: manifest.caps,
    };
    return { exitCode: 0, output: `${JSON.stringify(output, null, 2)}\n` };
  }
  throw new DeviceCloudError(`Unsupported suite for plan: ${suite}`);
}

async function runMobileDeviceCloud(args) {
  const options = parseCliArgs(args, {
    repeatable: new Set(['--flow', '--timeout']),
    booleans: new Set(['--all-flows', '--enforce-caps', '--skip-artifacts', '--help']),
  });
  if (options['--help']) return { exitCode: 0, output: RUN_USAGE };
  const manifest = loadDeviceCloudManifest(resolveManifestPath(options['--manifest']));
  const root = path.resolve(process.cwd(), options['--root'] ?? '.');
  const target = resolveMobileTarget(manifest, {
    platform: options['--platform'],
    deviceRef: options['--device-ref'] ?? null,
    device: options['--device'] ?? null,
    provider: options['--provider'] ?? null,
  });
  const flows = options['--all-flows']
    ? discoverMobileFlows({ root, manifest })
    : validateFlowSelection({
        flows: options['--flow'],
        root,
        manifest,
        enforceCaps: Boolean(options['--enforce-caps']),
      });
  if (flows.length === 0) throw new DeviceCloudError('No mobile flows were selected.');
  if (!options['--output-dir']) throw new DeviceCloudError('--output-dir is required for run.');
  const timeoutFile = options['--timeout-file']
    ? path.resolve(process.cwd(), options['--timeout-file'])
    : path.resolve(root, DEFAULT_TIMEOUT_FILE);
  const envVariables = {
    ...parseTimeoutEnvFile(timeoutFile),
    ...parseTimeoutOverrides(options['--timeout'] ?? []),
  };
  const maestroVersion = options['--maestro-version'] ?? DEFAULT_MAESTRO_VERSION;
  if (!target.capabilities.maestroVersions.includes(maestroVersion)) {
    throw new DeviceCloudError(
      `Provider ${target.provider} does not declare Maestro version ${maestroVersion}.`
    );
  }
  const providerModulePath = PROVIDER_MODULES[target.provider];
  if (!providerModulePath) {
    throw new DeviceCloudError(`No adapter implementation for provider ${target.provider}.`);
  }
  const providerModule = await import(providerModulePath);
  const provider = providerModule.createProvider({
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
      deviceRef: target.deviceRef,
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
      tunnelBinary: options['--tunnel-binary'] ?? process.env.BROWSERSTACK_LOCAL_BINARY ?? null,
      project: options['--project'] ?? null,
      maestroVersion,
      envVariables,
      outputDir: path.resolve(process.cwd(), options['--output-dir']),
      pollIntervalMs: parsePositiveIntOption(
        options['--poll-interval-ms'],
        '--poll-interval-ms',
        DEFAULT_POLL_INTERVAL_MS
      ),
      timeoutMs: parsePositiveIntOption(
        options['--timeout-ms'],
        '--timeout-ms',
        DEFAULT_RUN_TIMEOUT_MS
      ),
      skipArtifacts: Boolean(options['--skip-artifacts']),
      signal: controller.signal,
    });
    return {
      exitCode: outcome.exitCode,
      output: `${JSON.stringify(outcome.result, null, 2)}\n`,
      error: outcome.error?.message ?? null,
    };
  } finally {
    process.removeListener('SIGINT', onSignal);
    process.removeListener('SIGTERM', onSignal);
  }
}

async function createProviderForName(providerName) {
  const modulePath = PROVIDER_MODULES[providerName];
  if (!modulePath) {
    throw new DeviceCloudError(`No adapter implementation for provider ${providerName}.`);
  }
  const providerModule = await import(modulePath);
  if (typeof providerModule.createProvider !== 'function') {
    throw new DeviceCloudError(`Provider ${providerName} module has no createProvider export.`);
  }
  return providerModule.createProvider({ env: process.env, fetchImpl: globalThis.fetch });
}

function readFixtureJson(filePath, label) {
  let text;
  try {
    text = fs.readFileSync(path.resolve(filePath), 'utf8');
  } catch {
    throw new DeviceCloudError(`Cannot read ${label}: ${filePath}`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new DeviceCloudError(`${label} is not valid JSON: ${filePath}`);
  }
}

async function cancelCloudBuild(args) {
  const options = parseCliArgs(args, { booleans: new Set(['--help']) });
  if (options['--help']) return { exitCode: 0, output: USAGE };
  const providerName = requireNonEmptyString(options['--provider'], '--provider');
  const manifest = loadDeviceCloudManifest(resolveManifestPath(options['--manifest']));
  if (!manifest.providers[providerName]) {
    throw new DeviceCloudError(`Unknown provider in manifest: ${providerName}`);
  }
  const buildId = requireNonEmptyString(options['--build-id'], '--build-id');
  const provider = await createProviderForName(providerName);
  await provider.cancelBuild(buildId);
  return {
    exitCode: 0,
    output: `${JSON.stringify({ provider: providerName, buildId, cancelled: true }, null, 2)}\n`,
  };
}

async function fetchCloudBuild(args) {
  const options = parseCliArgs(args, {
    booleans: new Set(['--skip-artifacts', '--help']),
  });
  if (options['--help']) return { exitCode: 0, output: USAGE };
  const manifest = loadDeviceCloudManifest(resolveManifestPath(options['--manifest']));
  const target = resolveMobileTarget(manifest, {
    platform: options['--platform'],
    deviceRef: options['--device-ref'] ?? null,
    device: options['--device'] ?? null,
    provider: options['--provider'] ?? null,
  });
  if (!options['--output-dir']) throw new DeviceCloudError('--output-dir is required for fetch.');
  const buildId = requireNonEmptyString(options['--build-id'], '--build-id');
  const provider = await createProviderForName(target.provider);
  const result = await fetchDeviceCloudBuild({
    provider,
    providerName: target.provider,
    platform: target.platform,
    device: target.device,
    buildId,
    outputDir: path.resolve(process.cwd(), options['--output-dir']),
    skipArtifacts: Boolean(options['--skip-artifacts']),
    intervalMs: parsePositiveIntOption(
      options['--poll-interval-ms'],
      '--poll-interval-ms',
      DEFAULT_POLL_INTERVAL_MS
    ),
    timeoutMs: parsePositiveIntOption(
      options['--timeout-ms'],
      '--timeout-ms',
      DEFAULT_RUN_TIMEOUT_MS
    ),
  });
  return {
    exitCode: result.status === 'passed' ? 0 : 1,
    output: `${JSON.stringify(result, null, 2)}\n`,
  };
}

async function normalizeProviderFixture(args) {
  const options = parseCliArgs(args, { booleans: new Set(['--help']) });
  if (options['--help']) return { exitCode: 0, output: USAGE };
  const providerName = requireNonEmptyString(options['--provider'], '--provider');
  const platform = requireNonEmptyString(options['--platform'], '--platform');
  const device = requireNonEmptyString(options['--device'], '--device');
  const buildFile = requireNonEmptyString(options['--build-file'], '--build-file');
  if (!options['--output-dir'])
    throw new DeviceCloudError('--output-dir is required for normalize.');
  const provider = await createProviderForName(providerName);
  if (typeof provider.normalizeBuildResponse !== 'function') {
    throw new DeviceCloudError(`Provider ${providerName} cannot normalize raw build fixtures.`);
  }
  const build = provider.normalizeBuildResponse(readFixtureJson(buildFile, 'Build fixture'));
  const sessions = [];
  if (options['--session-file']) {
    if (typeof provider.normalizeSessionResponse !== 'function') {
      throw new DeviceCloudError(`Provider ${providerName} cannot normalize raw session fixtures.`);
    }
    const rawSession = readFixtureJson(options['--session-file'], 'Session fixture');
    if (Array.isArray(rawSession)) {
      for (const entry of rawSession) sessions.push(provider.normalizeSessionResponse(entry));
    } else {
      sessions.push(provider.normalizeSessionResponse(rawSession));
    }
  }
  const now = new Date().toISOString();
  const result = createNormalizedRunResult({
    providerName,
    platform,
    device,
    build,
    sessions,
    flows: collectFlowRecords(sessions),
    artifactErrors: [],
    startedAt: build.startTime ?? build.createdAt ?? null,
    finishedAt: now,
  });
  writeDeviceCloudOutputs(options['--output-dir'], result);
  return {
    exitCode: result.status === 'passed' ? 0 : 1,
    output: `${JSON.stringify(result, null, 2)}\n`,
  };
}

async function checkBusy(args) {
  const options = parseCliArgs(args, {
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

export const USAGE = `Usage: node scripts/ci/device-cloud.mjs <command> [options]

Commands:
  plan       Resolve a provider-neutral mobile or browser selection without provider calls.
  run        Run a mobile Maestro selection on the device cloud and write artifacts/reports.
  cancel     Ask a provider to stop a build/session by provider-neutral build id.
  fetch      Poll a build id to completion, download its artifacts, and write reports.
  normalize  Convert raw provider build/session fixtures into normalized reports.
  check-busy Check for an active CI cloud E2E run across nightly-e2e.yml and pr-e2e.yml.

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
  --all-flows             Use all non-excluded mobile flows
  --root <dir>            Repository root (default cwd)
  --enforce-caps          Reject mobile flow selections over manifest caps
`;

export const RUN_USAGE = `Usage:
  node scripts/ci/device-cloud.mjs run [options]

Options:
  --manifest <file>       Device-cloud manifest (default scripts/ci/device-cloud-manifest.json)
  --suite <suite>         Only mobile is supported for run
  --platform <ios|android>
  --device-ref <ref>      Manifest device ref
  --device <name>         Raw device name (requires --provider)
  --provider <name>       Provider override
  --flow <id>             Flow id/filename (repeatable)
  --all-flows             Use all non-excluded mobile flows
  --root <dir>            Repository root (default cwd)
  --app-url <bs://...>    Existing provider app reference
  --app-file <path>       App binary to upload
  --suite-url <bs://...>  Existing provider suite reference
  --suite-zip <path>      Maestro suite zip to upload
  --suite-dir <dir>       Maestro flow directory to copy/rewrite/zip (default manifest flowRoot)
  --local <true|false>    Use the provider local tunnel (default true)
  --local-identifier <id> Tunnel identifier for local runs
  --tunnel-binary <path>  Provider tunnel binary (or BROWSERSTACK_LOCAL_BINARY)
  --project <name>        Provider project label
  --maestro-version <v>   Maestro version declared by provider (default 2.12.0)
  --timeout-file <file>   TIMEOUT_* env file (default apps/mobile/e2e/shared/timeouts.env)
  --timeout <NAME=value>  Override one TIMEOUT_* variable (repeatable)
  --output-dir <dir>      Required output directory for artifacts/reports
  --poll-interval-ms <n>  Build poll interval (default 10000)
  --timeout-ms <n>        Build polling timeout (default 3600000)
  --skip-artifacts        Do not download provider artifacts
  --enforce-caps          Reject mobile flow selections over manifest caps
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
  if (command === 'cancel') return cancelCloudBuild(rest);
  if (command === 'fetch') return fetchCloudBuild(rest);
  if (command === 'normalize') return normalizeProviderFixture(rest);
  if (command === 'check-busy') return checkBusy(rest);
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

// Provider-neutral core; provider modules are imported only for CLI execution.
