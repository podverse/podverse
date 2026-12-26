#!/usr/bin/env node
// Pure helpers and JSON CLI for internal EAS dev-client build gates, native fingerprint matching,
// cooldown checks, and cached BrowserStack app uploads. No network or provider calls live here.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_COOLDOWN_DAYS = 7;
export const APP_CACHE_SCHEMA_VERSION = 1;

export class InternalBuildError extends Error {
  constructor(message) {
    super(message);
    this.name = 'InternalBuildError';
  }
}

function asText(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function parseDate(value) {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function asBuildArray(value) {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object' && Array.isArray(value.builds)) return value.builds;
  return [];
}

export function extractBuildFingerprint(build) {
  return (
    asText(build?.fingerprintHash) ??
    asText(build?.fingerprint) ??
    asText(build?.fingerprint?.hash) ??
    asText(build?.metadata?.fingerprintHash) ??
    asText(build?.metadata?.fingerprint) ??
    asText(build?.metadata?.fingerprintHashValue) ??
    null
  );
}

export function normalizeEasBuild(build) {
  if (!build || typeof build !== 'object' || Array.isArray(build)) return null;
  const id = asText(build.id);
  if (!id) return null;
  const status = (asText(build.status) ?? '').toUpperCase();
  const artifactUrl =
    asText(build.artifacts?.buildUrl) ?? asText(build.artifacts?.applicationArchiveUrl);
  return {
    id,
    status,
    platform: asText(build.platform)?.toLowerCase() ?? null,
    buildProfile: asText(build.buildProfile) ?? asText(build.metadata?.buildProfile) ?? null,
    appVersion: asText(build.appVersion) ?? asText(build.metadata?.appVersion) ?? null,
    appBuildVersion:
      asText(build.appBuildVersion) ?? asText(build.metadata?.appBuildVersion) ?? null,
    fingerprint: extractBuildFingerprint(build),
    artifactUrl: artifactUrl && /^https?:\/\//i.test(artifactUrl) ? artifactUrl : null,
    completedAt: parseDate(build.completedAt ?? build.completed_at),
    createdAt: parseDate(build.createdAt ?? build.created_at),
    gitCommitHash: asText(build.gitCommitHash) ?? asText(build.metadata?.gitCommitHash) ?? null,
  };
}

function isFinishedInternalBuild(build, platform) {
  if (!build || build.status !== 'FINISHED') return false;
  if (build.platform && build.platform !== platform) return false;
  if (build.buildProfile && build.buildProfile !== 'internal') return false;
  return true;
}

function newestBuild(builds) {
  return [...builds].sort((left, right) => {
    const leftTime = (left.completedAt ?? left.createdAt)?.getTime() ?? 0;
    const rightTime = (right.completedAt ?? right.createdAt)?.getTime() ?? 0;
    if (leftTime !== rightTime) return rightTime - leftTime;
    return right.id.localeCompare(left.id);
  })[0];
}

export function selectEasBuildForFingerprint(builds, { platform, fingerprint }) {
  if (platform !== 'ios' && platform !== 'android') {
    throw new InternalBuildError('platform must be ios or android.');
  }
  const expected = asText(fingerprint);
  if (!expected) throw new InternalBuildError('fingerprint is required.');
  const matches = asBuildArray(builds)
    .map(normalizeEasBuild)
    .filter(Boolean)
    .filter((build) => isFinishedInternalBuild(build, platform))
    .filter((build) => build.fingerprint === expected)
    .filter((build) => build.artifactUrl);
  const selected = newestBuild(matches);
  if (!selected) return null;
  return {
    ...selected,
    completedAt: selected.completedAt?.toISOString() ?? null,
    createdAt: selected.createdAt?.toISOString() ?? null,
  };
}

export function evaluateInternalBuildGate({
  platform,
  currentFingerprint,
  matchingBuilds = [],
  recentBuilds = [],
  now = new Date(),
  cooldownDays = DEFAULT_COOLDOWN_DAYS,
  force = false,
} = {}) {
  if (platform !== 'ios' && platform !== 'android') {
    throw new InternalBuildError('platform must be ios or android.');
  }
  const fingerprint = asText(currentFingerprint);
  if (!fingerprint) throw new InternalBuildError('currentFingerprint is required.');
  const current = parseDate(now);
  if (!current) throw new InternalBuildError('now must be a valid date.');
  if (!Number.isFinite(cooldownDays) || cooldownDays < 0) {
    throw new InternalBuildError('cooldownDays must be a non-negative number.');
  }

  const matching = asBuildArray(matchingBuilds)
    .map(normalizeEasBuild)
    .filter(Boolean)
    .filter((build) => isFinishedInternalBuild(build, platform))
    .filter((build) => build.fingerprint === fingerprint);
  const matched = newestBuild(matching);
  if (matched) {
    return {
      platform,
      fingerprint,
      shouldBuild: false,
      reason: 'fingerprint-match',
      buildId: matched.id,
      message: `Skipping EAS build: finished internal ${platform} build ${matched.id} matches the current fingerprint.`,
    };
  }

  const recent = asBuildArray(recentBuilds)
    .map(normalizeEasBuild)
    .filter(Boolean)
    .filter((build) => isFinishedInternalBuild(build, platform));
  const latest = newestBuild(recent);
  const latestCompletedAt = latest?.completedAt ?? latest?.createdAt ?? null;
  if (latest && latestCompletedAt) {
    const elapsedMs = current.getTime() - latestCompletedAt.getTime();
    const cooldownMs = cooldownDays * 24 * 60 * 60 * 1000;
    if (elapsedMs >= 0 && elapsedMs < cooldownMs) {
      if (!force) {
        const nextAllowedAt = new Date(latestCompletedAt.getTime() + cooldownMs).toISOString();
        return {
          platform,
          fingerprint,
          shouldBuild: false,
          reason: 'cooldown-active',
          buildId: latest.id,
          completedAt: latestCompletedAt.toISOString(),
          nextAllowedAt,
          message: `Skipping EAS build: internal ${platform} build ${latest.id} completed within the ${cooldownDays}-day cooldown; next allowed at ${nextAllowedAt}.`,
        };
      }
      return {
        platform,
        fingerprint,
        shouldBuild: true,
        reason: 'force-cooldown-bypass',
        buildId: latest.id,
        completedAt: latestCompletedAt.toISOString(),
        message: `Building EAS internal ${platform} binary: force=true bypasses the ${cooldownDays}-day cooldown.`,
      };
    }
  }

  return {
    platform,
    fingerprint,
    shouldBuild: true,
    reason: force ? 'force' : 'needs-build',
    buildId: latest?.id ?? null,
    message: `Building EAS internal ${platform} binary for the current fingerprint.`,
  };
}

export function evaluateAppCache(cache, { platform, fingerprint, now = new Date() } = {}) {
  if (platform !== 'ios' && platform !== 'android') {
    throw new InternalBuildError('platform must be ios or android.');
  }
  const expectedFingerprint = asText(fingerprint);
  if (!expectedFingerprint) throw new InternalBuildError('fingerprint is required.');
  const current = parseDate(now);
  if (!current) throw new InternalBuildError('now must be a valid date.');
  if (!cache || typeof cache !== 'object' || Array.isArray(cache)) {
    return { usable: false, reason: 'missing' };
  }
  if (cache.platform !== platform) {
    return { usable: false, reason: 'platform-mismatch' };
  }
  if (cache.fingerprint !== expectedFingerprint) {
    return { usable: false, reason: 'fingerprint-mismatch' };
  }
  const appUrl = asText(cache.appUrl);
  if (!appUrl || !/^bs:\/\/[A-Za-z0-9._-]+$/.test(appUrl)) {
    return { usable: false, reason: 'invalid' };
  }
  const expiry = parseDate(cache.expiry);
  if (!expiry) return { usable: false, reason: 'invalid' };
  if (expiry.getTime() <= current.getTime()) {
    return { usable: false, reason: 'expired', expiry: expiry.toISOString() };
  }
  const uploadedAt = parseDate(cache.uploadedAt);
  return {
    usable: true,
    reason: 'valid',
    appUrl,
    uploadedAt: uploadedAt?.toISOString() ?? null,
    expiry: expiry.toISOString(),
    easBuildId: asText(cache.easBuildId),
  };
}

function readJsonFile(filePath, fallback = undefined) {
  if (!filePath) return fallback;
  let text;
  try {
    text = fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    if (fallback !== undefined && error?.code === 'ENOENT') return fallback;
    throw new InternalBuildError(`Cannot read JSON file: ${filePath}`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new InternalBuildError(`Invalid JSON file: ${filePath}`);
  }
}

function writeJsonFile(filePath, value) {
  fs.mkdirSync(path.dirname(path.resolve(filePath)), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function parseBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  if (value === true || value === 'true' || value === '1') return true;
  if (value === false || value === 'false' || value === '0') return false;
  throw new InternalBuildError(`Expected true or false, got: ${value}`);
}

function parseOptions(argv, valueOptions, booleanOptions = new Set(['--help'])) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (booleanOptions.has(argument)) {
      options[argument] = true;
      continue;
    }
    const key = valueOptions.get(argument);
    if (!key) throw new InternalBuildError(`Unknown option: ${argument}`);
    if (options[key] !== undefined) {
      throw new InternalBuildError(`Duplicate option: ${argument}`);
    }
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) {
      throw new InternalBuildError(`Missing value for ${argument}`);
    }
    options[key] = value;
    index += 1;
  }
  return options;
}

export const USAGE = `Usage: node scripts/ci/mobile-internal-build.mjs <command> [options]

Commands:
  evaluate --platform <ios|android> --fingerprint <hash> \\
    --matching-builds-file <json> --recent-builds-file <json> \\
    [--force true|false] [--now <iso>] [--cooldown-days <n>] [--output-file <path>]
  check-cache --platform <ios|android> --fingerprint <hash> --cache-file <path> \\
    [--now <iso>]
  select-build --platform <ios|android> --fingerprint <hash> --builds-file <json> \\
    [--output-file <path>]
  write-cache --platform <ios|android> --fingerprint <hash> --result-file <json> \\
    --cache-file <path> [--eas-build-id <id>]
`;

export function runCli(argv = process.argv.slice(2)) {
  if (argv.length === 0 || argv.includes('--help') || argv.includes('-h')) {
    return { exitCode: 0, output: USAGE };
  }
  const [command, ...rest] = argv;
  if (command === 'evaluate') {
    const options = parseOptions(
      rest,
      new Map([
        ['--platform', 'platform'],
        ['--fingerprint', 'fingerprint'],
        ['--matching-builds-file', 'matchingBuildsFile'],
        ['--recent-builds-file', 'recentBuildsFile'],
        ['--force', 'force'],
        ['--now', 'now'],
        ['--cooldown-days', 'cooldownDays'],
        ['--output-file', 'outputFile'],
      ])
    );
    const result = evaluateInternalBuildGate({
      platform: options.platform,
      currentFingerprint: options.fingerprint,
      matchingBuilds: readJsonFile(options.matchingBuildsFile, []),
      recentBuilds: readJsonFile(options.recentBuildsFile, []),
      now: options.now ? new Date(options.now) : new Date(),
      cooldownDays:
        options.cooldownDays === undefined ? DEFAULT_COOLDOWN_DAYS : Number(options.cooldownDays),
      force: parseBoolean(options.force, false),
    });
    if (options.outputFile) writeJsonFile(options.outputFile, result);
    return { exitCode: 0, output: `${JSON.stringify(result, null, 2)}\n` };
  }

  if (command === 'check-cache') {
    const options = parseOptions(
      rest,
      new Map([
        ['--platform', 'platform'],
        ['--fingerprint', 'fingerprint'],
        ['--cache-file', 'cacheFile'],
        ['--now', 'now'],
      ])
    );
    if (!options.cacheFile) throw new InternalBuildError('--cache-file is required.');
    const cache = readJsonFile(options.cacheFile, null);
    const result = evaluateAppCache(cache, {
      platform: options.platform,
      fingerprint: options.fingerprint,
      now: options.now ? new Date(options.now) : new Date(),
    });
    return { exitCode: 0, output: `${JSON.stringify(result, null, 2)}\n` };
  }

  if (command === 'select-build') {
    const options = parseOptions(
      rest,
      new Map([
        ['--platform', 'platform'],
        ['--fingerprint', 'fingerprint'],
        ['--builds-file', 'buildsFile'],
        ['--output-file', 'outputFile'],
      ])
    );
    if (!options.buildsFile) throw new InternalBuildError('--builds-file is required.');
    const build = selectEasBuildForFingerprint(readJsonFile(options.buildsFile, []), {
      platform: options.platform,
      fingerprint: options.fingerprint,
    });
    if (!build) {
      return {
        exitCode: 1,
        output: '',
        error:
          'No finished internal EAS build matches the current native fingerprint. Run mobile-internal-build.yml first.',
      };
    }
    if (options.outputFile) writeJsonFile(options.outputFile, build);
    return { exitCode: 0, output: `${JSON.stringify(build, null, 2)}\n` };
  }

  if (command === 'write-cache') {
    const options = parseOptions(
      rest,
      new Map([
        ['--platform', 'platform'],
        ['--fingerprint', 'fingerprint'],
        ['--result-file', 'resultFile'],
        ['--cache-file', 'cacheFile'],
        ['--eas-build-id', 'easBuildId'],
      ])
    );
    if (!options.resultFile || !options.cacheFile) {
      throw new InternalBuildError('--result-file and --cache-file are required.');
    }
    const result = readJsonFile(options.resultFile);
    const app = result?.app;
    const appUrl = asText(app?.url);
    const expiry = asText(app?.expiry);
    if (!appUrl || !expiry) {
      throw new InternalBuildError('Device-cloud result has no uploaded app URL/expiry to cache.');
    }
    const cache = {
      schemaVersion: APP_CACHE_SCHEMA_VERSION,
      platform: options.platform,
      fingerprint: options.fingerprint,
      appUrl,
      uploadedAt: asText(app?.uploadedAt),
      expiry,
      easBuildId: asText(options.easBuildId) ?? asText(result?.easBuildId),
      savedAt: new Date().toISOString(),
    };
    writeJsonFile(options.cacheFile, cache);
    return { exitCode: 0, output: `${JSON.stringify(cache, null, 2)}\n` };
  }

  throw new InternalBuildError(`Unknown command: ${command}`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  try {
    const result = runCli(process.argv.slice(2));
    if (result.output) process.stdout.write(result.output);
    if (result.error) process.stderr.write(`${result.error}\n`);
    process.exitCode = result.exitCode;
  } catch (error) {
    process.stderr.write(`mobile-internal-build: ${error?.message || 'unexpected error'}\n`);
    process.exitCode = 1;
  }
}
