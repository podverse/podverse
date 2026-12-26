#!/usr/bin/env node
// Decide whether the scheduled Podverse nightly E2E workflow should run the full suite and
// whether the mobile jobs are relevant, based on the last commits where those jobs actually ran.

import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_TIMEZONE = 'America/Chicago';
export const SCHEDULED_HOUR = 4;
export const DOCS_ONLY_PATTERNS = [
  'docs/**',
  '**/*.md',
  '.llm/**',
  '.agents/**',
  '.cursor/**',
  'release-notes/**',
  'LICENSE',
];
const NON_MOBILE_APP_PATTERNS = [
  'apps/web/**',
  'apps/management-web/**',
  'apps/management-api/**',
  'apps/workers/**',
  'apps/mcp/**',
];

function normalizePath(filePath) {
  return String(filePath ?? '')
    .trim()
    .replaceAll('\\', '/')
    .replace(/^\.\//, '');
}

function globToRegExp(pattern) {
  const normalized = normalizePath(pattern);
  let regex = '^';
  for (let index = 0; index < normalized.length; index += 1) {
    const char = normalized[index];
    if (char === '*') {
      if (normalized[index + 1] === '*') {
        if (normalized[index + 2] === '/') {
          regex += '(?:.*/)?';
          index += 2;
        } else {
          regex += '.*';
          index += 1;
        }
      } else {
        regex += '[^/]*';
      }
      continue;
    }
    if (char === '?') {
      regex += '[^/]';
      continue;
    }
    regex += char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  regex += '$';
  return new RegExp(regex);
}

export function matchesPathPattern(filePath, pattern) {
  const normalized = normalizePath(filePath);
  if (normalized === '') return false;
  return globToRegExp(pattern).test(normalized);
}

export function isDocsOnlyPath(filePath) {
  const normalized = normalizePath(filePath);
  if (normalized === '') return false;
  return DOCS_ONLY_PATTERNS.some((pattern) => matchesPathPattern(normalized, pattern));
}

export function isMobileRelevantPath(filePath) {
  const normalized = normalizePath(filePath);
  if (normalized === '') return false;
  if (isDocsOnlyPath(normalized)) return false;
  if (NON_MOBILE_APP_PATTERNS.some((pattern) => matchesPathPattern(normalized, pattern))) {
    return false;
  }
  // Shared, unknown, or unclassified paths fail closed and run mobile.
  return true;
}

export function localHour(now, timeZone = DEFAULT_TIMEZONE) {
  const date = now instanceof Date ? now : new Date(now);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const hourPart = parts.find((part) => part.type === 'hour');
  return Number(hourPart?.value);
}

export function isScheduledHour(now = new Date(), timeZone = DEFAULT_TIMEZONE) {
  return localHour(now, timeZone) === SCHEDULED_HOUR;
}

function normalizedSha(value) {
  const sha = String(value ?? '').trim();
  return sha === '' ? null : sha;
}

function asPathList(value) {
  if (!Array.isArray(value)) return null;
  return value.map(normalizePath).filter((path) => path !== '');
}

export function evaluateChangeGate({
  eventName,
  sha,
  ref = '',
  timeZone = DEFAULT_TIMEZONE,
  now = new Date(),
  lastTestedSha = null,
  lastMobileSha = null,
  changedSinceLastTest = null,
  changedSinceLastMobile = null,
}) {
  const headSha = String(sha ?? '').trim();
  const base = {
    ref,
    sha: headSha,
    lastTestedSha: normalizedSha(lastTestedSha),
    lastMobileSha: normalizedSha(lastMobileSha),
  };

  if (eventName === 'workflow_dispatch') {
    return {
      ...base,
      runSuite: true,
      runMobile: true,
      skipReason: null,
      mobileSkipReason: null,
    };
  }

  if (!isScheduledHour(now, timeZone)) {
    return {
      ...base,
      runSuite: false,
      runMobile: false,
      skipReason: 'outside-window',
      mobileSkipReason: 'outside-window',
    };
  }

  const suitePaths = asPathList(changedSinceLastTest);
  if (!base.lastTestedSha) {
    return {
      ...base,
      runSuite: true,
      runMobile: true,
      skipReason: null,
      mobileSkipReason: null,
    };
  }

  if (base.lastTestedSha === headSha) {
    return {
      ...base,
      runSuite: false,
      runMobile: false,
      skipReason: 'no-changes',
      mobileSkipReason: 'no-changes',
    };
  }

  if (suitePaths === null) {
    // Missing baseline commit, rewritten history, or a failed diff: fail closed and run.
    return {
      ...base,
      runSuite: true,
      runMobile: true,
      skipReason: null,
      mobileSkipReason: null,
    };
  }

  if (suitePaths.length > 0 && suitePaths.every((path) => isDocsOnlyPath(path))) {
    return {
      ...base,
      runSuite: false,
      runMobile: false,
      skipReason: 'docs-only',
      mobileSkipReason: 'docs-only',
    };
  }

  const mobilePaths = asPathList(changedSinceLastMobile) ?? asPathList(changedSinceLastTest);
  if (!base.lastMobileSha) {
    return {
      ...base,
      runSuite: true,
      runMobile: true,
      skipReason: null,
      mobileSkipReason: null,
    };
  }
  if (base.lastMobileSha === headSha) {
    return {
      ...base,
      runSuite: true,
      runMobile: false,
      skipReason: null,
      mobileSkipReason: 'mobile-no-changes',
    };
  }
  if (mobilePaths === null || mobilePaths.some((path) => isMobileRelevantPath(path))) {
    return {
      ...base,
      runSuite: true,
      runMobile: true,
      skipReason: null,
      mobileSkipReason: null,
    };
  }
  return {
    ...base,
    runSuite: true,
    runMobile: false,
    skipReason: null,
    mobileSkipReason: mobilePaths.length === 0 ? 'mobile-no-changes' : 'mobile-not-relevant',
  };
}

const SKIPPED_JOB_CONCLUSIONS = new Set(['skipped', 'cancelled']);

function jobName(job) {
  return String(job?.name ?? job?.jobName ?? '').trim();
}

function jobRan(job) {
  const conclusion = String(job?.conclusion ?? job?.status ?? '').toLowerCase();
  if (SKIPPED_JOB_CONCLUSIONS.has(conclusion)) return false;
  return conclusion !== '';
}

function isWebApiJob(job) {
  const name = jobName(job);
  return (
    name === 'web-api' ||
    name === 'unit-tests' ||
    name === 'api-integration' ||
    name === 'web-variants-and-mgmt-e2e' ||
    /^web-e2e-shard-\d+$/.test(name)
  );
}

function isReportJob(job) {
  return jobName(job) === 'report';
}

function isMobileJob(job) {
  const name = jobName(job);
  return (
    name === 'mobile-ios' ||
    name === 'mobile-android' ||
    name === 'mobile-cloud-ios' ||
    name === 'mobile-cloud-android' ||
    /^mobile \(/.test(name) ||
    /^mobile-cloud \(/.test(name)
  );
}

export function classifyWorkflowRun(run) {
  const jobs = Array.isArray(run?.jobs) ? run.jobs : [];
  const suiteRan =
    typeof run?.suiteRan === 'boolean'
      ? run.suiteRan
      : jobs.some((job) => (isWebApiJob(job) || isReportJob(job)) && jobRan(job));
  const mobileRan =
    typeof run?.mobileRan === 'boolean'
      ? run.mobileRan
      : jobs.some((job) => isMobileJob(job) && jobRan(job));
  return {
    headSha: normalizedSha(run?.headSha ?? run?.head_sha),
    headBranch: String(run?.headBranch ?? run?.head_branch ?? '').trim(),
    conclusion: String(run?.conclusion ?? '').toLowerCase(),
    suiteRan,
    mobileRan,
    createdAt: run?.createdAt ?? run?.created_at ?? null,
    databaseId: run?.databaseId ?? run?.id ?? null,
  };
}

export function selectBaselinesFromRuns(runs, branch) {
  const expectedBranch = String(branch ?? '').trim();
  const classified = (Array.isArray(runs) ? runs : [])
    .map(classifyWorkflowRun)
    .filter((run) => run.conclusion !== 'cancelled')
    .filter((run) => expectedBranch === '' || run.headBranch === expectedBranch)
    .sort((left, right) => {
      const leftTime = Date.parse(left.createdAt ?? '') || 0;
      const rightTime = Date.parse(right.createdAt ?? '') || 0;
      if (leftTime !== rightTime) return rightTime - leftTime;
      return Number(right.databaseId ?? 0) - Number(left.databaseId ?? 0);
    });
  const lastTested = classified.find((run) => run.suiteRan && run.headSha) ?? null;
  const lastMobile = classified.find((run) => run.mobileRan && run.headSha) ?? null;
  return {
    lastTestedSha: lastTested?.headSha ?? null,
    lastMobileSha: lastMobile?.headSha ?? null,
  };
}

export function diffChangedPaths(fromSha, toSha) {
  if (!fromSha || !toSha) return null;
  try {
    execFileSync('git', ['merge-base', '--is-ancestor', fromSha, toSha], {
      stdio: 'ignore',
    });
    const output = execFileSync('git', ['diff', '--name-only', '-z', `${fromSha}..${toSha}`], {
      encoding: 'utf8',
    });
    return output.split('\0').filter((path) => path !== '');
  } catch {
    return null;
  }
}

function ghApiJson(args) {
  const output = execFileSync('gh', ['api', ...args], {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  return JSON.parse(output);
}

export function fetchWorkflowRunsFromGitHub({ repo, workflow, branch, limit = 50 }) {
  if (!repo || !workflow || !branch) return [];
  const encodedBranch = encodeURIComponent(branch);
  const runsResponse = ghApiJson([
    `repos/${repo}/actions/workflows/${workflow}/runs?branch=${encodedBranch}&status=completed&per_page=${limit}`,
  ]);
  const runs = Array.isArray(runsResponse?.workflow_runs) ? runsResponse.workflow_runs : [];
  const enriched = [];
  for (const run of runs.slice(0, limit)) {
    if (String(run?.conclusion ?? '').toLowerCase() === 'cancelled') continue;
    const runId = run.id ?? run.database_id;
    if (!runId) continue;
    const jobsResponse = ghApiJson([`repos/${repo}/actions/runs/${runId}/jobs?per_page=100`]);
    const jobs = Array.isArray(jobsResponse?.jobs) ? jobsResponse.jobs : [];
    enriched.push({
      databaseId: runId,
      headSha: run.head_sha,
      headBranch: run.head_branch,
      conclusion: run.conclusion,
      createdAt: run.created_at,
      jobs,
    });
    const baselines = selectBaselinesFromRuns(enriched, branch);
    if (baselines.lastTestedSha && baselines.lastMobileSha) break;
  }
  return enriched;
}

function parseArgs(argv) {
  const opts = {
    eventName: process.env.GITHUB_EVENT_NAME ?? 'schedule',
    sha: process.env.GITHUB_SHA ?? '',
    ref: process.env.GITHUB_REF ?? '',
    branch: process.env.GITHUB_REF_NAME ?? '',
    repo: process.env.GITHUB_REPOSITORY ?? '',
    workflow: 'nightly-e2e.yml',
    runsFile: null,
    changedPathsFile: null,
    mobileChangedPathsFile: null,
    timeZone: DEFAULT_TIMEZONE,
    now: null,
    json: false,
    githubOutput: null,
    help: false,
  };
  const valueOptions = new Map([
    ['--event-name', 'eventName'],
    ['--sha', 'sha'],
    ['--ref', 'ref'],
    ['--branch', 'branch'],
    ['--repo', 'repo'],
    ['--workflow', 'workflow'],
    ['--runs-file', 'runsFile'],
    ['--changed-paths-file', 'changedPathsFile'],
    ['--mobile-changed-paths-file', 'mobileChangedPathsFile'],
    ['--timezone', 'timeZone'],
    ['--now', 'now'],
    ['--github-output', 'githubOutput'],
  ]);
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--json') {
      opts.json = true;
      continue;
    }
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
      continue;
    }
    const key = valueOptions.get(arg);
    if (!key) throw new Error(`Unknown argument: ${arg}`);
    if (index + 1 >= argv.length) throw new Error(`Missing value for ${arg}`);
    opts[key] = argv[index + 1];
    index += 1;
  }
  return opts;
}

function readPathFile(filePath) {
  if (!filePath) return null;
  const raw = readFileSync(filePath, 'utf8');
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

function writeGithubOutputs(filePath, result) {
  const lines = [
    `ref=${result.ref}`,
    `sha=${result.sha}`,
    `run_suite=${result.runSuite ? 'true' : 'false'}`,
    `run_mobile=${result.runMobile ? 'true' : 'false'}`,
    `skip_reason=${result.skipReason ?? ''}`,
    `mobile_skip_reason=${result.mobileSkipReason ?? ''}`,
    `last_tested_sha=${result.lastTestedSha ?? ''}`,
    `last_mobile_sha=${result.lastMobileSha ?? ''}`,
  ];
  const target = filePath ?? process.env.GITHUB_OUTPUT;
  if (target) {
    appendFileSync(target, `${lines.join('\n')}\n`, 'utf8');
  }
}

function resolveBranch(ref, branch) {
  const raw = String(branch ?? '').trim();
  if (raw !== '') return raw;
  const normalizedRef = String(ref ?? '').trim();
  if (normalizedRef.startsWith('refs/heads/')) return normalizedRef.slice('refs/heads/'.length);
  if (normalizedRef.startsWith('refs/')) return normalizedRef;
  return normalizedRef;
}

export function runCli(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv);
  if (opts.help) {
    console.log(`Usage: node scripts/ci/nightly-change-gate.mjs [options]

Options:
  --event-name <schedule|workflow_dispatch>
  --sha <commit> --ref <ref> --branch <branch>
  --repo <owner/repo> --workflow <workflow file>
  --runs-file <json>              Fixture/override for completed workflow runs + jobs
  --changed-paths-file <file>     Override git diff (newline-separated paths)
  --mobile-changed-paths-file <file>
  --timezone <iana-zone>          Default: ${DEFAULT_TIMEZONE}
  --now <iso> --json --github-output <file>`);
    return null;
  }

  const branch = resolveBranch(opts.ref, opts.branch);
  const now = opts.now ? new Date(opts.now) : new Date();
  if (Number.isNaN(now.getTime())) throw new Error(`Invalid --now value: ${opts.now}`);

  if (opts.eventName === 'workflow_dispatch') {
    return evaluateChangeGate({
      eventName: opts.eventName,
      sha: opts.sha,
      ref: opts.ref,
      timeZone: opts.timeZone,
      now,
    });
  }

  if (!isScheduledHour(now, opts.timeZone)) {
    return evaluateChangeGate({
      eventName: opts.eventName,
      sha: opts.sha,
      ref: opts.ref,
      timeZone: opts.timeZone,
      now,
    });
  }

  let runs = [];
  if (opts.runsFile) {
    runs = JSON.parse(readFileSync(opts.runsFile, 'utf8'));
  } else if (opts.repo && opts.workflow && branch) {
    try {
      runs = fetchWorkflowRunsFromGitHub({
        repo: opts.repo,
        workflow: opts.workflow,
        branch,
      });
    } catch (error) {
      console.error(`nightly-change-gate: failed to read workflow history: ${error.message}`);
      runs = [];
    }
  }
  const baselines = selectBaselinesFromRuns(runs, branch);

  let changedSinceLastTest = null;
  let changedSinceLastMobile = null;
  if (opts.changedPathsFile) {
    changedSinceLastTest = readPathFile(opts.changedPathsFile);
  } else if (baselines.lastTestedSha && baselines.lastTestedSha !== opts.sha) {
    changedSinceLastTest = diffChangedPaths(baselines.lastTestedSha, opts.sha);
  }
  if (opts.mobileChangedPathsFile) {
    changedSinceLastMobile = readPathFile(opts.mobileChangedPathsFile);
  } else if (
    baselines.lastMobileSha &&
    baselines.lastMobileSha !== baselines.lastTestedSha &&
    baselines.lastMobileSha !== opts.sha
  ) {
    changedSinceLastMobile = diffChangedPaths(baselines.lastMobileSha, opts.sha);
  } else if (
    baselines.lastMobileSha &&
    baselines.lastMobileSha === baselines.lastTestedSha &&
    baselines.lastTestedSha !== opts.sha
  ) {
    changedSinceLastMobile = changedSinceLastTest;
  }

  return evaluateChangeGate({
    eventName: opts.eventName,
    sha: opts.sha,
    ref: opts.ref,
    timeZone: opts.timeZone,
    now,
    lastTestedSha: baselines.lastTestedSha,
    lastMobileSha: baselines.lastMobileSha,
    changedSinceLastTest,
    changedSinceLastMobile,
  });
}

function printHuman(result) {
  console.log(`sha=${result.sha || 'unknown'}`);
  console.log(`lastTestedSha=${result.lastTestedSha ?? 'none'}`);
  console.log(`lastMobileSha=${result.lastMobileSha ?? 'none'}`);
  console.log(`runSuite=${result.runSuite}`);
  console.log(`runMobile=${result.runMobile}`);
  console.log(`skipReason=${result.skipReason ?? 'none'}`);
  console.log(`mobileSkipReason=${result.mobileSkipReason ?? 'none'}`);
}

const isMain =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  try {
    const opts = parseArgs(process.argv.slice(2));
    const result = runCli(process.argv.slice(2));
    if (result !== null) {
      if (opts.githubOutput !== null || process.env.GITHUB_OUTPUT) {
        writeGithubOutputs(opts.githubOutput, result);
      }
      if (opts.json) console.log(JSON.stringify(result, null, 2));
      else printHuman(result);
    }
  } catch (error) {
    console.error(`nightly-change-gate: ${error.message}`);
    process.exitCode = 1;
  }
}
