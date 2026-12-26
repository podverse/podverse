#!/usr/bin/env node
// BrowserStack App Automate Maestro adapter. Only this module knows BrowserStack credential
// names, API payloads, statuses, plan shapes, artifact fields, and tunnel CLI flags. Core
// orchestration passes provider-neutral devices, app/test-suite references, flows, statuses,
// artifact links, and files.

import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';

export const BROWSERSTACK_API_BASE = 'https://api-cloud.browserstack.com/app-automate/maestro/v2';
export const BROWSERSTACK_PLAN_URL = 'https://api-cloud.browserstack.com/app-automate/plan.json';
export const BROWSERSTACK_TUNNEL_HOST = 'bs-local.com';
export const BROWSERSTACK_MAESTRO_VERSION = '2.12.0';

const TERMINAL_BUILD_STATUSES = new Set(['passed', 'failed', 'cancelled']);
const ARTIFACT_FIELDS = {
  commandsLog: 'commands_log',
  maestroCommands: 'maestro_commands',
  deviceLog: 'device_log',
  maestroLog: 'maestro_log',
  screenshots: 'screenshots',
  video: 'video',
  networkLog: 'network_log',
  crashLogs: 'crash_logs',
};
const SAFE_IDENTIFIER = /^[A-Za-z0-9._-]+$/;
const BS_URL = /^bs:\/\/[A-Za-z0-9._-]+$/;

export class BrowserStackError extends Error {
  constructor(message, { status = null, code = null } = {}) {
    super(message);
    this.name = 'BrowserStackError';
    this.status = status;
    this.code = code;
    this.expose = true;
  }
}

function asText(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function asNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : 0;
}

function safeHttpUrl(value) {
  const raw = asText(value);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.toString();
  } catch {
    return null;
  }
}

function requireBsUrl(value, label) {
  const raw = asText(value);
  if (!raw || !BS_URL.test(raw)) {
    throw new BrowserStackError(`${label} must be a bs:// reference returned by BrowserStack.`);
  }
  return raw;
}

export function parseBrowserStackDate(value) {
  const raw = asText(value);
  if (!raw) return null;
  const compact =
    /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\.\d+)?(?:\s*(?:UTC|GMT|Z))?$/.exec(raw);
  if (compact) return `${compact[1]}T${compact[2]}Z`;
  const time = Date.parse(raw);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

export function mapRunStatus(rawStatus) {
  const status = String(rawStatus ?? '')
    .trim()
    .toLowerCase();
  if (['passed', 'pass', 'success', 'successful', 'finished', 'completed'].includes(status)) {
    return 'passed';
  }
  if (
    [
      'failed',
      'fail',
      'error',
      'errored',
      'timeout',
      'timedout',
      'timed-out',
      'timed_out',
    ].includes(status)
  ) {
    return 'failed';
  }
  if (['skipped', 'skip'].includes(status)) return 'skipped';
  if (['cancelled', 'canceled', 'stopped'].includes(status)) return 'cancelled';
  if (['running', 'in_progress', 'in-progress', 'processing'].includes(status)) return 'running';
  if (['queued', 'queue', 'pending', 'waiting', 'requested'].includes(status)) return 'queued';
  return 'unknown';
}

export function isBuildTerminal(status) {
  return TERMINAL_BUILD_STATUSES.has(mapRunStatus(status));
}

export function extractArtifactLinks(testCase) {
  if (!testCase || typeof testCase !== 'object' || Array.isArray(testCase)) return {};
  const links = {};
  for (const [logicalName, sourceField] of Object.entries(ARTIFACT_FIELDS)) {
    if (logicalName === 'crashLogs') {
      if (asNumber(testCase.crash_logs_count) <= 0) continue;
    }
    const url = safeHttpUrl(testCase[sourceField]);
    if (url) links[logicalName] = url;
  }
  return links;
}

function normalizeUploadMetadata(json, urlField, idField, nameField) {
  const url = requireBsUrl(json?.[urlField], urlField);
  return {
    url,
    id: asText(json?.[idField]),
    name: asText(json?.[nameField]),
    framework: asText(json?.framework),
    uploadedAt: parseBrowserStackDate(json?.uploaded_at),
    expiry: parseBrowserStackDate(json?.expiry),
  };
}

export function parseAppUploadResponse(json) {
  if (!json || typeof json !== 'object' || Array.isArray(json)) {
    throw new BrowserStackError('BrowserStack app upload returned malformed JSON.');
  }
  return {
    ...normalizeUploadMetadata(json, 'app_url', 'app_id', 'app_name'),
    version: asText(json?.app_version),
  };
}

export function parseSuiteUploadResponse(json) {
  if (!json || typeof json !== 'object' || Array.isArray(json) || !asText(json.test_suite_url)) {
    throw new BrowserStackError('BrowserStack test-suite upload returned malformed JSON.');
  }
  return normalizeUploadMetadata(json, 'test_suite_url', 'test_suite_id', 'test_suite_name');
}

export function parseBuildStartResponse(json) {
  const buildId = asText(json?.build_id);
  if (!buildId) {
    throw new BrowserStackError('BrowserStack build start response is missing build_id.');
  }
  return buildId;
}

export function parsePlanResponse(json) {
  if (!json || typeof json !== 'object' || Array.isArray(json)) {
    throw new BrowserStackError('BrowserStack plan response is malformed.');
  }
  const maxAllowed = Number(json.parallel_sessions_max_allowed);
  if (!Number.isFinite(maxAllowed) || maxAllowed < 0) {
    throw new BrowserStackError('BrowserStack plan response is missing parallel capacity.');
  }
  const teamMaxRaw = Number(json.team_parallel_sessions_max_allowed);
  const teamMaxAllowed = Number.isFinite(teamMaxRaw) && teamMaxRaw >= 0 ? teamMaxRaw : maxAllowed;
  const running = asNumber(json.parallel_sessions_running);
  const effectiveMax = Math.min(maxAllowed, teamMaxAllowed);
  return {
    running,
    maxAllowed,
    teamMaxAllowed,
    queued: asNumber(json.queued_sessions),
    queuedMaxAllowed: asNumber(json.queued_sessions_max_allowed),
    available: running < effectiveMax,
  };
}

export function buildMaestroStartRequest({
  platform,
  appUrl,
  testSuiteUrl,
  device,
  local = true,
  localIdentifier = null,
  execute,
  project = null,
  maestroVersion = BROWSERSTACK_MAESTRO_VERSION,
  envVariables = {},
  deviceLogs = true,
  networkLogs = true,
} = {}) {
  if (platform !== 'ios' && platform !== 'android') {
    throw new BrowserStackError(`Unsupported BrowserStack mobile platform: ${platform}`);
  }
  if (typeof device !== 'string' || !device.trim()) {
    throw new BrowserStackError('BrowserStack build needs one device.');
  }
  if (!Array.isArray(execute) || execute.length === 0) {
    throw new BrowserStackError('BrowserStack build needs at least one Maestro flow.');
  }
  for (const flow of execute) {
    if (
      typeof flow !== 'string' ||
      !flow.trim() ||
      flow.startsWith('/') ||
      flow.includes('\\') ||
      flow.split('/').includes('..')
    ) {
      throw new BrowserStackError(`Unsafe Maestro flow path: ${String(flow)}`);
    }
  }
  if (local && (!localIdentifier || !SAFE_IDENTIFIER.test(localIdentifier))) {
    throw new BrowserStackError(
      'A safe localIdentifier is required when the BrowserStack Local tunnel is enabled.'
    );
  }
  const timeoutEnv = {};
  for (const [key, value] of Object.entries(envVariables ?? {})) {
    if (typeof key !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
      throw new BrowserStackError(`Invalid Maestro env variable name: ${String(key)}`);
    }
    timeoutEnv[key] = String(value);
  }
  const normalizedExecute = execute.map((flow) => flow.trim());
  const body = {
    app: requireBsUrl(appUrl, 'appUrl'),
    testSuite: requireBsUrl(testSuiteUrl, 'testSuiteUrl'),
    devices: [device.trim()],
    local: local ? 'true' : 'false',
    project: asText(project) ?? 'podverse-device-cloud',
    deviceLogs: Boolean(deviceLogs),
    networkLogs: Boolean(networkLogs),
    maestroVersion: asText(maestroVersion) ?? BROWSERSTACK_MAESTRO_VERSION,
  };
  // BrowserStack rejects an execute array whose serialized value reaches 1000 characters.
  // Omitting it runs every root flow in the uploaded suite, which prepareMobileSuite packs as
  // exactly the selected flow set; short capped selections still filter explicitly.
  if (JSON.stringify(normalizedExecute).length < 1000) {
    body.execute = normalizedExecute;
  }
  if (local) body.localIdentifier = localIdentifier;
  if (Object.keys(timeoutEnv).length > 0) body.setEnvVariables = timeoutEnv;
  return { path: `/${platform}/build`, body };
}

export function normalizeBuild(rawBuild) {
  if (!rawBuild || typeof rawBuild !== 'object' || Array.isArray(rawBuild)) {
    throw new BrowserStackError('BrowserStack build response is malformed.');
  }
  const devices = Array.isArray(rawBuild.devices) ? rawBuild.devices : [];
  const normalizedDevices = devices.map((deviceEntry) => {
    if (!deviceEntry || typeof deviceEntry !== 'object') return null;
    const sessions = Array.isArray(deviceEntry.sessions) ? deviceEntry.sessions : [];
    return {
      device: asText(deviceEntry.device),
      platform: asText(deviceEntry.os)?.toLowerCase() ?? null,
      osVersion: asText(deviceEntry.os_version),
      sessions: sessions
        .filter((session) => session && typeof session === 'object')
        .map((session) => ({
          id: asText(session.id),
          status: mapRunStatus(session.status),
          rawStatus: asText(session.status),
          durationSeconds: asNumber(session.duration),
        }))
        .filter((session) => session.id),
    };
  });
  const presentDevices = normalizedDevices.filter(Boolean);
  const rawStatus = asText(rawBuild.status);
  return {
    id: asText(rawBuild.id),
    framework: asText(rawBuild.framework),
    status: mapRunStatus(rawStatus),
    rawStatus,
    durationSeconds: asNumber(rawBuild.duration),
    createdAt: parseBrowserStackDate(rawBuild.created_at),
    startTime: parseBrowserStackDate(rawBuild.start_time),
    project: asText(rawBuild.project),
    devices: presentDevices,
    sessions: presentDevices.flatMap((deviceEntry) => deviceEntry.sessions),
    appName: asText(rawBuild.app_details?.name),
    suiteName: asText(rawBuild.test_suite_details?.name),
  };
}

export function normalizeSession(rawSession) {
  if (!rawSession || typeof rawSession !== 'object' || Array.isArray(rawSession)) {
    throw new BrowserStackError('BrowserStack session response is malformed.');
  }
  const groups = Array.isArray(rawSession.testcases?.data) ? rawSession.testcases.data : [];
  const flows = [];
  for (const group of groups) {
    if (!group || typeof group !== 'object') continue;
    const testCases = Array.isArray(group.testcases) ? group.testcases : [];
    for (const testCase of testCases) {
      if (!testCase || typeof testCase !== 'object') continue;
      const name =
        asText(testCase.name) ?? asText(group.name) ?? asText(group.class) ?? '(unnamed flow)';
      flows.push({
        id: asText(testCase.id),
        name,
        groupName: asText(group.name) ?? asText(group.class),
        status: mapRunStatus(testCase.status),
        rawStatus: asText(testCase.status),
        durationSeconds: asNumber(testCase.duration),
        artifacts: extractArtifactLinks(testCase),
        crashLogsCount: asNumber(testCase.crash_logs_count),
      });
    }
  }
  const rawStatus = asText(rawSession.status);
  return {
    id: asText(rawSession.id),
    buildId: asText(rawSession.build_hashed_id),
    status: mapRunStatus(rawStatus),
    rawStatus,
    durationSeconds: asNumber(rawSession.duration),
    device: asText(rawSession.device) ?? asText(rawSession.name),
    platform: asText(rawSession.os)?.toLowerCase() ?? null,
    osVersion: asText(rawSession.os_version),
    reason: asText(rawSession.reason),
    flows,
  };
}

export function normalizeRawRun(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new BrowserStackError('BrowserStack fixture must be a JSON object.');
  }
  const build = raw.build === undefined || raw.build === null ? null : normalizeBuild(raw.build);
  const rawSessions = Array.isArray(raw.sessions) ? raw.sessions : [];
  const sessions = rawSessions.map((session) => normalizeSession(session));
  const platformRaw =
    asText(raw.platform) ?? sessions.find((session) => session.platform)?.platform;
  const platform = platformRaw?.toLowerCase() ?? null;
  const device =
    asText(raw.device) ??
    sessions.find((session) => session.device)?.device ??
    build?.devices.find((entry) => entry.device)?.device ??
    null;
  const copyUpload = (value) =>
    value && typeof value === 'object' && !Array.isArray(value) ? { ...value } : null;
  return {
    platform,
    device,
    build,
    sessions,
    app: copyUpload(raw.app),
    suite: copyUpload(raw.suite),
    errorMessage: asText(raw.errorMessage) ?? asText(raw.error),
  };
}

export function readCredentials(env = process.env) {
  const username = asText(env.BROWSERSTACK_USERNAME);
  const accessKey = asText(env.BROWSERSTACK_ACCESS_KEY);
  if (!username || !accessKey) {
    const missing = [];
    if (!username) missing.push('BROWSERSTACK_USERNAME');
    if (!accessKey) missing.push('BROWSERSTACK_ACCESS_KEY');
    throw new BrowserStackError(`Missing BrowserStack credential(s): ${missing.join(', ')}`);
  }
  return { username, accessKey };
}

function basicAuthHeader(credentials) {
  return `Basic ${Buffer.from(`${credentials.username}:${credentials.accessKey}`, 'utf8').toString(
    'base64'
  )}`;
}

export function browserstackTunnelArgs({ accessKey, localIdentifier }) {
  if (!asText(accessKey)) throw new BrowserStackError('BrowserStack access key is required.');
  if (!localIdentifier || !SAFE_IDENTIFIER.test(localIdentifier)) {
    throw new BrowserStackError('A safe localIdentifier is required for BrowserStack Local.');
  }
  return ['--key', accessKey, '--local-identifier', localIdentifier];
}

function terminateChild(child, signal) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  try {
    if (process.platform !== 'win32' && child.pid) {
      process.kill(-child.pid, signal);
    } else {
      child.kill(signal);
    }
  } catch {
    try {
      child.kill(signal);
    } catch {
      // Process already exited.
    }
  }
}

export function startBrowserStackTunnel({
  binaryPath,
  localIdentifier,
  credentials,
  spawnImpl = spawn,
  env = process.env,
  timeoutMs = 60000,
}) {
  if (!asText(binaryPath)) {
    throw new BrowserStackError(
      'BrowserStackLocal binary path is required (set DEVICE_CLOUD_TUNNEL_BINARY).'
    );
  }
  const args = browserstackTunnelArgs({ accessKey: credentials.accessKey, localIdentifier });
  return new Promise((resolve, reject) => {
    let settled = false;
    let output = '';
    const detached = process.platform !== 'win32';
    let child;
    try {
      child = spawnImpl(binaryPath, args, {
        env,
        detached,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (error) {
      reject(
        new BrowserStackError(
          `BrowserStackLocal failed to start: ${error?.code || error?.name || 'spawn error'}`
        )
      );
      return;
    }

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      terminateChild(child, 'SIGTERM');
      reject(new BrowserStackError('BrowserStackLocal tunnel startup timed out.'));
    }, timeoutMs);
    timer.unref?.();

    const fail = (message) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      terminateChild(child, 'SIGTERM');
      reject(new BrowserStackError(message));
    };
    const onData = (chunk) => {
      if (settled) return;
      // Keep tunnel output in memory only; never echo it because vendor CLI output can include
      // startup details that should not enter logs.
      output = `${output}${String(chunk)}`.slice(-4096);
      if (output.includes('[SUCCESS]')) {
        settled = true;
        clearTimeout(timer);
        resolve({
          pid: child.pid,
          stop: () =>
            new Promise((resolveStop) => {
              if (child.exitCode !== null || child.signalCode !== null) {
                resolveStop();
                return;
              }
              const killTimer = setTimeout(() => {
                terminateChild(child, 'SIGKILL');
              }, 5000);
              killTimer.unref?.();
              child.once('exit', () => {
                clearTimeout(killTimer);
                resolveStop();
              });
              terminateChild(child, 'SIGTERM');
            }),
        });
      }
    };
    child.stdout?.on('data', onData);
    child.stderr?.on('data', onData);
    child.once('error', (error) => {
      fail(`BrowserStackLocal failed to start: ${error?.code || error?.name || 'spawn error'}`);
    });
    child.once('exit', (code, signal) => {
      if (!settled) {
        fail(`BrowserStackLocal exited before tunnel success (${code ?? signal ?? 'unknown'}).`);
      }
    });
  });
}

export function createBrowserStackProvider({
  env = process.env,
  fetchImpl = globalThis.fetch,
  spawnImpl = spawn,
  apiBaseUrl = BROWSERSTACK_API_BASE,
  planUrl = BROWSERSTACK_PLAN_URL,
  tunnelTimeoutMs = 60000,
} = {}) {
  const baseUrl = String(apiBaseUrl).replace(/\/+$/, '');

  async function requestUrl(url, method, { json, formData, allowEmpty = false } = {}) {
    const credentials = readCredentials(env);
    const headers = {
      Authorization: basicAuthHeader(credentials),
      Accept: 'application/json',
    };
    let body;
    if (formData !== undefined) {
      body = formData;
    } else if (json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(json);
    }
    let response;
    try {
      response = await fetchImpl(url, { method, headers, body });
    } catch (error) {
      const code = error?.cause?.code || error?.code || error?.name || 'network error';
      throw new BrowserStackError(`BrowserStack ${method} request failed: ${code}`);
    }
    let payload = null;
    let text;
    try {
      text = await response.text();
    } catch {
      text = '';
    }
    if (text.trim()) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
    }
    if (!response.ok) {
      const credentials = readCredentials(env);
      const rawMessage =
        typeof payload?.error?.message === 'string'
          ? payload.error.message
          : typeof payload?.error === 'string'
            ? payload.error
            : typeof payload?.message === 'string'
              ? payload.message
              : null;
      let providerMessage = rawMessage ? String(rawMessage).replace(/\s+/g, ' ').trim() : null;
      if (providerMessage) {
        for (const secretValue of [credentials.username, credentials.accessKey]) {
          if (secretValue) providerMessage = providerMessage.split(secretValue).join('<redacted>');
        }
        if (providerMessage.length > 240) {
          providerMessage = `${providerMessage.slice(0, 240)}...`;
        }
      }
      const providerCode = providerMessage
        ? (/(\[BROWSERSTACK_[A-Z0-9_]+\])/.exec(providerMessage)?.[1] ?? null)
        : null;
      const detailSuffix = providerMessage ? `: ${providerMessage}` : '';
      throw new BrowserStackError(
        `BrowserStack ${method} request failed with HTTP ${response.status}${detailSuffix}`,
        {
          status: response.status,
          code: providerCode,
        }
      );
    }
    if (payload === null && allowEmpty) return {};
    if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new BrowserStackError(`BrowserStack ${method} request returned malformed JSON.`);
    }
    return payload;
  }

  function request(method, path, options = {}) {
    return requestUrl(`${baseUrl}${path}`, method, options);
  }

  return {
    name: 'browserstack',
    capabilities: {
      mobile: {
        framework: 'maestro',
        maestroVersions: [BROWSERSTACK_MAESTRO_VERSION],
        platforms: ['ios', 'android'],
        localTunnel: true,
      },
      web: {
        sessionType: 'automate',
        browsers: ['chromium-desktop'],
      },
    },
    normalizeRawRun,

    async getPlan() {
      const json = await requestUrl(planUrl, 'GET');
      return parsePlanResponse(json);
    },

    async uploadApp({ filePath, fileName }) {
      let data;
      try {
        data = await readFile(filePath);
      } catch {
        throw new BrowserStackError(`Cannot read app file: ${basename(filePath)}`);
      }
      const formData = new FormData();
      formData.append('file', new Blob([data]), fileName || basename(filePath));
      const json = await request('POST', '/app', { formData });
      return parseAppUploadResponse(json);
    },

    async uploadTestSuite({ filePath, fileName }) {
      let data;
      try {
        data = await readFile(filePath);
      } catch {
        throw new BrowserStackError(`Cannot read test-suite file: ${basename(filePath)}`);
      }
      const formData = new FormData();
      formData.append('file', new Blob([data]), fileName || basename(filePath));
      const json = await request('POST', '/test-suite', { formData });
      return parseSuiteUploadResponse(json);
    },

    async startBuild(options) {
      const { path, body } = buildMaestroStartRequest(options);
      const json = await request('POST', path, { json: body });
      return parseBuildStartResponse(json);
    },

    async getBuild(buildId) {
      if (!asText(buildId)) throw new BrowserStackError('Build id is required.');
      const json = await request('GET', `/builds/${encodeURIComponent(buildId)}`);
      return normalizeBuild(json);
    },

    async getSession(buildId, sessionId) {
      if (!asText(buildId) || !asText(sessionId)) {
        throw new BrowserStackError('Build id and session id are required.');
      }
      const json = await request(
        'GET',
        `/builds/${encodeURIComponent(buildId)}/sessions/${encodeURIComponent(sessionId)}`
      );
      return normalizeSession(json);
    },

    async cancelBuild(buildId) {
      if (!asText(buildId)) throw new BrowserStackError('Build id is required.');
      await request('POST', `/builds/${encodeURIComponent(buildId)}/stop`, {
        json: {},
        allowEmpty: true,
      });
    },

    async downloadArtifact(url) {
      const raw = safeHttpUrl(url);
      if (!raw) throw new BrowserStackError('Artifact URL must be an HTTP(S) URL.');
      const parsed = new URL(raw);
      parsed.hash = '';
      const credentials = readCredentials(env);
      let response;
      try {
        response = await fetchImpl(parsed.toString(), {
          method: 'GET',
          headers: { Authorization: basicAuthHeader(credentials) },
        });
      } catch (error) {
        const code = error?.cause?.code || error?.code || error?.name || 'network error';
        throw new BrowserStackError(`BrowserStack artifact download failed: ${code}`);
      }
      if (!response.ok) {
        throw new BrowserStackError(
          `BrowserStack artifact download failed with HTTP ${response.status}`,
          { status: response.status }
        );
      }
      return Buffer.from(await response.arrayBuffer());
    },

    async startTunnel({ binaryPath, localIdentifier }) {
      return startBrowserStackTunnel({
        binaryPath,
        localIdentifier,
        credentials: readCredentials(env),
        spawnImpl,
        env,
        timeoutMs: tunnelTimeoutMs,
      });
    },
  };
}
