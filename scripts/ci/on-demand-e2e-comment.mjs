#!/usr/bin/env node
// Render and upsert the single sticky PR comment for on-demand E2E runs.
// The comment is sanitized/redacted, updated in place, and marked stale when the PR head moves.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { redactText } from '../../org-shared/scripts/testing/test-report/redact.mjs';

export const STICKY_MARKER = '<!-- podverse-on-demand-e2e-sticky -->';
export const MAX_COMMENT_BODY_LENGTH = 60000;
export const MAX_COMMENT_FAILURES = 8;
const DEFAULT_COMMENT_AUTHOR = 'github-actions[bot]';
const MAX_COMMENT_PAGES = 20;

export class OnDemandE2ECommentError extends Error {
  constructor(message) {
    super(message);
    this.name = 'OnDemandE2ECommentError';
  }
}

function stripControlCharacters(value) {
  let out = '';
  for (const char of String(value ?? '')) {
    const code = char.codePointAt(0);
    out += code < 0x20 || code === 0x7f ? ' ' : char;
  }
  return out;
}

function cleanText(value, maxLength = 400) {
  const text = redactText(stripControlCharacters(value)).replace(/\s+/g, ' ').trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - 3)).trimEnd()}...`;
}

function inlineCode(value, maxLength = 200) {
  const text = cleanText(value, maxLength).replaceAll('`', "'");
  return text ? `\`${text}\`` : '`(none)`';
}

function safeHttpUrl(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return url
      .toString()
      .replaceAll('<', '%3C')
      .replaceAll('>', '%3E')
      .replaceAll(')', '%29')
      .replaceAll(' ', '%20');
  } catch {
    return '';
  }
}

function link(label, url) {
  const safe = safeHttpUrl(url);
  if (!safe) return `${label}: ${inlineCode('(none)')}`;
  return `[${label}](<${safe}>)`;
}

function formatDuration(ms) {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return 'n/a';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)}s`;
  const minutes = Math.floor(seconds / 60);
  const remaining = Math.round(seconds - minutes * 60);
  return `${minutes}m ${remaining}s`;
}

function statusLabel(result) {
  const status = String(result?.status || 'unknown');
  if (status === 'skipped' && result?.outcome?.kind === 'busy') return 'skipped (cloud busy)';
  if (status === 'plan') return 'plan';
  if (status === 'no-tests') return 'no tests';
  if (status === 'needs-explicit') return 'needs explicit selector';
  if (status === 'rejected') return 'rejected';
  return status;
}

function summarySuiteForEntry(result, entry) {
  const suites = Array.isArray(result?.suites) ? result.suites : [];
  const id = entry.suite === 'mobile' ? `mobile-${entry.platform}` : entry.suite;
  return suites.find(
    (suite) =>
      suite?.id === id && (!suite.platform || !entry.platform || suite.platform === entry.platform)
  );
}

function renderSelectionTable(result) {
  const entries = Array.isArray(result?.resolvedSuites)
    ? result.resolvedSuites
    : Array.isArray(result?.selection?.suites)
      ? result.selection.suites
      : [];
  if (entries.length === 0) return [];
  const lines = [
    '| Suite | Platform | Device / Runner | Status | Selectors / Reports |',
    '| --- | --- | --- | --- | --- |',
  ];
  for (const entry of entries) {
    const suiteId = entry.suite === 'mobile' ? `mobile-${entry.platform}` : entry.suite;
    const summarySuite = summarySuiteForEntry(result, entry);
    const status = summarySuite?.status
      ? cleanText(summarySuite.status, 40)
      : result?.outcome?.kind === 'run'
        ? cleanText(result?.status || 'unknown', 40)
        : 'not run';
    const runner =
      entry.device ||
      entry.browser ||
      (entry.runner === 'local-playwright' || entry.suite !== 'mobile'
        ? 'Local Playwright Chromium'
        : 'device cloud');
    const selectors = Array.isArray(entry.selectors)
      ? entry.selectors.map((selector) => inlineCode(selector, 140)).join(', ')
      : '';
    const reports = Array.isArray(summarySuite?.reports)
      ? summarySuite.reports.map((report) => inlineCode(report, 120)).join(', ')
      : '';
    const detail = [
      selectors ? `Selectors: ${selectors}` : '',
      reports ? `Reports: ${reports}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    lines.push(
      `| ${inlineCode(suiteId, 80)} | ${inlineCode(entry.platform || '-', 40)} | ${cleanText(runner, 80).replaceAll('|', '\\|')} | ${inlineCode(status, 40)} | ${detail || '`(none)`'} |`
    );
  }
  return lines;
}

function renderFailures(result, detailsUrl) {
  const failures = Array.isArray(result?.failures) ? result.failures : [];
  if (failures.length === 0) return [];
  const lines = [`### Failures (${failures.length})`, ''];
  const shown = failures.slice(0, MAX_COMMENT_FAILURES);
  for (const failure of shown) {
    const suite = inlineCode(failure?.suiteId || 'unknown', 80);
    const platform = inlineCode(failure?.platform || 'unknown', 60);
    const testName = inlineCode(failure?.testName || '(unnamed test)', 160);
    const file = failure?.file ? inlineCode(failure.file, 160) : '`(no file)`';
    const errorType = inlineCode(failure?.errorType || 'error', 60);
    const message = cleanText(failure?.message || '', 280);
    const fingerprint = failure?.fingerprint ? ` · ${inlineCode(failure.fingerprint, 160)}` : '';
    lines.push(
      `- ${suite}/${platform} · ${testName} in ${file} — ${errorType}: ${message}${fingerprint}`
    );
  }
  if (failures.length > shown.length) {
    lines.push(
      `- …and ${failures.length - shown.length} more failure(s); see the demo/artifact report.`
    );
  }
  if (detailsUrl) {
    lines.push(
      `- Details, screenshots, and reports: ${link('demo / artifact report', detailsUrl)}`
    );
  }
  lines.push('');
  return lines;
}

function renderSelectionCandidates(selection) {
  const lines = [];
  const candidates = Array.isArray(selection?.candidates) ? selection.candidates : [];
  if (candidates.length > 0) {
    lines.push('### Candidates (not executed)', '');
    for (const entry of candidates.slice(0, MAX_COMMENT_FAILURES)) {
      const label = entry?.platform ? `${entry.suite}/${entry.platform}` : entry?.suite || 'suite';
      const selectors = Array.isArray(entry?.selectors)
        ? entry.selectors.map((selector) => inlineCode(selector, 140)).join(', ')
        : '';
      lines.push(`- ${inlineCode(label, 80)}: ${selectors || '`(none)`'}`);
    }
    if (candidates.length > MAX_COMMENT_FAILURES) {
      lines.push(`- …and ${candidates.length - MAX_COMMENT_FAILURES} more candidate suite(s).`);
    }
    lines.push('');
  }
  if (Array.isArray(selection?.unknownPaths) && selection.unknownPaths.length > 0) {
    lines.push('### Unmapped paths', '');
    for (const item of selection.unknownPaths.slice(0, MAX_COMMENT_FAILURES)) {
      lines.push(`- ${inlineCode(item, 180)}`);
    }
    lines.push('');
  }
  if (Array.isArray(selection?.ambiguousAreas) && selection.ambiguousAreas.length > 0) {
    lines.push(
      `- **Ambiguous areas:** ${selection.ambiguousAreas.map((area) => inlineCode(area, 80)).join(', ')}`
    );
  }
  return lines;
}

function normalizeCounts(result) {
  const counts = result?.counts ?? {};
  const keys = ['total', 'passed', 'failed', 'skipped', 'quarantined'];
  return keys.map((key) => (Number.isInteger(counts[key]) ? counts[key] : 0));
}

export function buildCommentBody(result, { includeMarker = true } = {}) {
  const lines = [];
  if (includeMarker) {
    lines.push(STICKY_MARKER, '');
  }
  lines.push(`## On-demand E2E — ${statusLabel(result)}`, '');

  if (result?.stale === true) {
    const tested = inlineCode(result?.target?.sha || result?.testedSha || 'unknown', 80);
    const current = inlineCode(result?.currentHeadSha || 'unknown', 80);
    lines.push(
      `> **Stale result:** the PR head moved from ${tested} to ${current}. This comment reports the run for the tested commit, not the current head.`,
      ''
    );
  }

  const runUrl = safeHttpUrl(result?.links?.run || result?.runUrl);
  const artifactUrl = safeHttpUrl(
    result?.links?.artifacts || (runUrl ? `${runUrl}#artifacts` : '')
  );
  const demoUrl = safeHttpUrl(result?.links?.demo);
  const target = result?.target || {};
  const commitSha = target.sha || result?.sha || '';
  const branch = target.branch || result?.branch || '';
  const baseRef = target.baseRef || result?.baseRef || '';

  lines.push(`- **Workflow run:** ${link('run', runUrl || result?.runUrl)}`);
  if (result?.runId) lines.push(`- **Run ID:** ${inlineCode(result.runId, 80)}`);
  if (commitSha) {
    lines.push(
      `- **Commit:** ${inlineCode(commitSha, 80)}${branch ? ` on ${inlineCode(branch, 160)}` : ''}${baseRef ? ` (base ${inlineCode(baseRef, 120)})` : ''}`
    );
  }
  const selection = result?.selection || {};
  const selectorMode =
    result?.selector?.mode || result?.selectorMode || selection.command || 'unknown';
  lines.push(
    `- **Selection:** ${inlineCode(selectorMode, 40)} → ${inlineCode(selection.status || 'unknown', 40)}${selection.reason ? ` (${inlineCode(selection.reason, 80)})` : ''}`
  );
  if (selection.message) {
    lines.push(`- **Selection note:** ${cleanText(selection.message, 400)}`);
  }

  const outcome = result?.outcome || {};
  if (outcome.kind === 'busy') {
    lines.push(
      `- **Status:** skipped as ${inlineCode('cloud-busy', 60)}; no stack or provider call was made.`
    );
    const activeRuns = Array.isArray(outcome.activeRuns) ? outcome.activeRuns : [];
    if (activeRuns.length > 0) {
      lines.push('- **Active CI cloud run(s):**');
      for (const run of activeRuns) {
        const workflow = cleanText(run?.workflow || 'workflow', 80);
        const id = cleanText(run?.id || 'unknown', 40);
        const activeUrl = safeHttpUrl(run?.url);
        const suffix = run?.headBranch ? ` (${cleanText(run.headBranch, 120)})` : '';
        lines.push(
          `  - ${workflow} run ${inlineCode(id, 40)}${activeUrl ? ` — [open run](<${activeUrl}>)` : ''}${suffix}`
        );
      }
    }
  } else if (outcome.kind !== 'run' && outcome.message) {
    lines.push(`- **Outcome:** ${cleanText(outcome.message, 400)}`);
  } else if (result?.status === 'failed' && outcome.message) {
    lines.push(`- **Outcome:** ${cleanText(outcome.message, 400)}`);
  }

  const hasSummary =
    Number.isInteger(result?.counts?.total) ||
    (Array.isArray(result?.suites) && result.suites.length > 0);
  if (hasSummary) {
    const [total, passed, failed, skipped, quarantined] = normalizeCounts(result);
    lines.push(
      `- **Counts:** ${total} total · ${passed} passed · ${failed} failed · ${skipped} skipped · ${quarantined} quarantined`
    );
    lines.push(`- **Duration:** ${formatDuration(result?.durationMs)}`);
  }

  const candidates = renderSelectionCandidates(selection);
  if (candidates.length > 0) {
    lines.push('', ...candidates);
  }

  const table = renderSelectionTable(result);
  if (table.length > 0) {
    lines.push('', ...table);
  }

  const detailsUrl = demoUrl || artifactUrl;
  const failures = renderFailures(result, detailsUrl);
  if (failures.length > 0) {
    lines.push('', ...failures);
  }

  lines.push('', '### Links', '');
  lines.push(`- Workflow: ${link('workflow run', runUrl || result?.runUrl)}`);
  if (artifactUrl) {
    lines.push(`- Artifacts (14-day retention): ${link('Actions artifacts', artifactUrl)}`);
  }
  if (demoUrl) {
    if (result?.links?.demoPublished === true) {
      lines.push(`- Demo: ${link('published demo bundle', demoUrl)}`);
      if (artifactUrl && artifactUrl !== demoUrl) {
        lines.push(`- Demo bundle artifact fallback: ${link('Actions artifacts', artifactUrl)}`);
      }
    } else {
      lines.push(
        `- Demo: ${link('Actions artifact bundle', demoUrl)} (demo publisher not configured)`
      );
    }
  } else if (artifactUrl) {
    lines.push(
      `- Demo: ${link('Actions artifact bundle', artifactUrl)} (demo publisher not configured)`
    );
  }

  let body = `${lines.join('\n')}\n`;
  body = redactText(body);
  if (body.length > MAX_COMMENT_BODY_LENGTH) {
    body = `${body.slice(0, MAX_COMMENT_BODY_LENGTH - 120).trimEnd()}\n\n_Comment truncated; see the workflow artifacts for the full sanitized report._\n`;
  }
  return body;
}

async function commentApiJson({ fetchImpl, url, token, method = 'GET', body }) {
  if (typeof fetchImpl !== 'function') {
    throw new OnDemandE2ECommentError('GitHub API fetch implementation is not available.');
  }
  const init = {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'podverse-on-demand-e2e',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  };
  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  let response;
  try {
    response = await fetchImpl(url, init);
  } catch (error) {
    const code = error?.cause?.code || error?.code || error?.name || 'network error';
    throw new OnDemandE2ECommentError(`GitHub API request failed: ${code}`);
  }
  if (!response || typeof response.ok !== 'boolean') {
    throw new OnDemandE2ECommentError('GitHub API returned an invalid response.');
  }
  if (!response.ok) {
    throw new OnDemandE2ECommentError(`GitHub API request failed with HTTP ${response.status}.`);
  }
  if (response.status === 204) return {};
  try {
    const text = await response.text();
    return text.trim() ? JSON.parse(text) : {};
  } catch {
    throw new OnDemandE2ECommentError('GitHub API returned malformed JSON.');
  }
}

async function listIssueComments({ fetchImpl, repo, prNumber, token, apiBaseUrl }) {
  const comments = [];
  for (let page = 1; page <= MAX_COMMENT_PAGES; page += 1) {
    const url = `${apiBaseUrl}/repos/${repo}/issues/${prNumber}/comments?per_page=100&page=${page}`;
    const data = await commentApiJson({ fetchImpl, url, token });
    if (!Array.isArray(data))
      throw new OnDemandE2ECommentError('GitHub comments response was malformed.');
    comments.push(...data);
    if (data.length < 100) break;
  }
  return comments;
}

export async function postStickyComment({
  repo,
  prNumber,
  token,
  result,
  fetchImpl = globalThis.fetch,
  apiBaseUrl = 'https://api.github.com',
  author = DEFAULT_COMMENT_AUTHOR,
} = {}) {
  if (typeof repo !== 'string' || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
    throw new OnDemandE2ECommentError('A valid owner/repo is required.');
  }
  const pr = Number(prNumber);
  if (!Number.isInteger(pr) || pr <= 0) {
    throw new OnDemandE2ECommentError('A positive PR number is required.');
  }
  if (typeof token !== 'string' || !token.trim()) {
    throw new OnDemandE2ECommentError('A GitHub token is required to update the sticky comment.');
  }
  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    throw new OnDemandE2ECommentError('A result object is required.');
  }
  const base = String(apiBaseUrl).replace(/\/+$/, '');
  const encodedRepo = repo.split('/').map(encodeURIComponent).join('/');
  const pull = await commentApiJson({
    fetchImpl,
    url: `${base}/repos/${encodedRepo}/pulls/${pr}`,
    token,
  });
  const currentHeadSha = String(pull?.head?.sha ?? '').trim();
  if (!currentHeadSha) {
    throw new OnDemandE2ECommentError('GitHub pull request response is missing the head SHA.');
  }
  const testedSha = String(result?.target?.sha || result?.sha || '').trim();
  const stale = Boolean(testedSha && testedSha.toLowerCase() !== currentHeadSha.toLowerCase());
  const updatedResult = stale
    ? { ...result, stale: true, currentHeadSha }
    : currentHeadSha
      ? { ...result, stale: false, currentHeadSha }
      : result;
  const body = buildCommentBody(updatedResult, { includeMarker: true });
  const comments = await listIssueComments({
    fetchImpl,
    repo: encodedRepo,
    prNumber: pr,
    token,
    apiBaseUrl: base,
  });
  const existing = comments.find(
    (comment) =>
      comment &&
      typeof comment.body === 'string' &&
      comment.body.includes(STICKY_MARKER) &&
      comment.user?.login === author
  );
  let response;
  let action;
  if (existing && existing.id !== undefined) {
    action = 'updated';
    response = await commentApiJson({
      fetchImpl,
      url: `${base}/repos/${encodedRepo}/issues/comments/${existing.id}`,
      token,
      method: 'PATCH',
      body: { body },
    });
  } else {
    action = 'created';
    response = await commentApiJson({
      fetchImpl,
      url: `${base}/repos/${encodedRepo}/issues/${pr}/comments`,
      token,
      method: 'POST',
      body: { body },
    });
  }
  return {
    action,
    id: response?.id ?? existing?.id ?? null,
    url: safeHttpUrl(response?.html_url || response?.url || existing?.html_url || existing?.url),
    body,
    stale,
    currentHeadSha,
    result: updatedResult,
  };
}

function parseArgs(argv) {
  const options = {
    command: null,
    repo: null,
    pr: null,
    resultFile: null,
    out: null,
    githubStepSummary: null,
    includeMarker: false,
    author: DEFAULT_COMMENT_AUTHOR,
    tokenEnv: 'GITHUB_TOKEN',
    help: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (!arg.startsWith('-') && !options.command) {
      options.command = arg;
    } else if (arg === '--repo') {
      options.repo = argv[++index] ?? '';
    } else if (arg === '--pr') {
      options.pr = argv[++index] ?? '';
    } else if (arg === '--result-file') {
      options.resultFile = argv[++index] ?? '';
    } else if (arg === '--out') {
      options.out = argv[++index] ?? null;
    } else if (arg === '--github-step-summary') {
      options.githubStepSummary = argv[++index] ?? null;
    } else if (arg === '--include-marker') {
      options.includeMarker = true;
    } else if (arg === '--author') {
      options.author = argv[++index] ?? DEFAULT_COMMENT_AUTHOR;
    } else if (arg === '--token-env') {
      options.tokenEnv = argv[++index] ?? 'GITHUB_TOKEN';
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return options;
}

function readResultFile(filePath) {
  if (!filePath) throw new Error('--result-file is required.');
  let text;
  try {
    text = fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    throw new Error(`Cannot read result file ${filePath}: ${error.message}`, { cause: error });
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`Result file ${filePath} is not valid JSON.`);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Result file must contain a JSON object.');
  }
  return parsed;
}

export const USAGE = `Usage:
  node scripts/ci/on-demand-e2e-comment.mjs render --result-file <file> [options]
  node scripts/ci/on-demand-e2e-comment.mjs post --repo <owner/repo> --pr <number> --result-file <file> [options]

Commands:
  render  Render the sanitized sticky comment body (no network).
  post    Create or update the one sticky PR comment for a PR number.

Options:
  --result-file <file>         Publish result JSON from publish-on-demand-demo.mjs
  --out <file>                 Write output to a file instead of stdout
  --github-step-summary <file> Append rendered Markdown to a job summary file
  --include-marker             Include the hidden sticky marker in render output
  --author <login>             Expected comment author (default github-actions[bot])
  --token-env <NAME>           Environment variable holding the GitHub token
  --help                       Show this help
`;

export async function runCli(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.help) return { exitCode: 0, output: USAGE };
  if (options.command !== 'render' && options.command !== 'post') {
    throw new Error('Command must be "render" or "post". Run --help for usage.');
  }
  const result = readResultFile(options.resultFile);
  if (options.command === 'render') {
    const body = buildCommentBody(result, { includeMarker: options.includeMarker });
    if (options.out) {
      fs.mkdirSync(path.dirname(path.resolve(options.out)), { recursive: true });
      fs.writeFileSync(path.resolve(options.out), body, 'utf8');
    }
    if (options.githubStepSummary) {
      fs.mkdirSync(path.dirname(path.resolve(options.githubStepSummary)), { recursive: true });
      fs.appendFileSync(path.resolve(options.githubStepSummary), body, 'utf8');
    }
    return {
      exitCode: 0,
      output: options.out || options.githubStepSummary ? '' : body,
    };
  }
  if (!options.repo) throw new Error('--repo is required for post.');
  if (!options.pr) throw new Error('--pr is required for post.');
  const token =
    process.env[options.tokenEnv] || process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
  const posted = await postStickyComment({
    repo: options.repo,
    prNumber: options.pr,
    token,
    result,
    author: options.author,
  });
  return {
    exitCode: 0,
    output: `${JSON.stringify(
      {
        action: posted.action,
        id: posted.id,
        url: posted.url,
        stale: posted.stale,
        currentHeadSha: posted.currentHeadSha,
      },
      null,
      2
    )}\n`,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  try {
    const outcome = await runCli(process.argv.slice(2));
    if (outcome.output) process.stdout.write(outcome.output);
    process.exitCode = outcome.exitCode;
  } catch (error) {
    process.stderr.write(`on-demand-e2e-comment: ${error?.message || 'unexpected error'}\n`);
    process.exitCode = 2;
  }
}
