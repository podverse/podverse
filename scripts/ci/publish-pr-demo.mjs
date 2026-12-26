#!/usr/bin/env node
// Build a sanitized self-contained HTML demo/report bundle for a manual PR/branch E2E run,
// copy downloaded screenshots/videos, and optionally upload to a configured short-lived
// authenticated publisher. Falls back to Actions artifact links when no publisher is configured.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { redactText, redactValue } from '../../org-shared/scripts/testing/test-report/redact.mjs';

export const DEMO_SCHEMA_VERSION = 1;
export const MAX_DEMO_ASSET_BYTES = 100 * 1024 * 1024;
export const MAX_DEMO_ASSETS = 200;
export const DEMO_PUBLISHER_URL_ENV = 'PR_E2E_DEMO_PUBLISHER_URL';
export const DEMO_PUBLISHER_TOKEN_ENV = 'PR_E2E_DEMO_PUBLISHER_TOKEN';

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov']);
const SAFE_ASSET_EXTENSIONS = new Set([...IMAGE_EXTENSIONS, ...VIDEO_EXTENSIONS]);

export class PrDemoError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PrDemoError';
  }
}

function asText(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function safeHttpUrl(value) {
  const raw = asText(value);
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

function escapeHtml(value) {
  return redactText(String(value ?? ''))
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function stripControlCharacters(value) {
  let out = '';
  for (const char of String(value ?? '')) {
    const code = char.codePointAt(0);
    out += code < 0x20 || code === 0x7f ? ' ' : char;
  }
  return out;
}

function cleanLine(value, maxLength = 500) {
  const text = redactText(stripControlCharacters(value)).replace(/\s+/g, ' ').trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - 3)).trimEnd()}...`;
}

function readJsonFile(filePath, { optional = false } = {}) {
  if (!filePath) {
    if (optional) return null;
    throw new PrDemoError('A JSON input file is required.');
  }
  let text;
  try {
    text = fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    if (optional && error?.code === 'ENOENT') return null;
    throw new PrDemoError(`Cannot read JSON file: ${path.basename(filePath)}`);
  }
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not an object');
    }
    return parsed;
  } catch {
    throw new PrDemoError(`Invalid JSON object in ${path.basename(filePath)}`);
  }
}

function writeJsonFile(filePath, value) {
  fs.mkdirSync(path.dirname(path.resolve(filePath)), { recursive: true });
  fs.writeFileSync(path.resolve(filePath), `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function safeAssetBasename(name) {
  const cleaned = String(name)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'asset';
}

function assetKind(extension) {
  return IMAGE_EXTENSIONS.has(extension) ? 'image' : 'video';
}

function contentTypeFor(extension) {
  if (extension === '.png') return 'image/png';
  if (extension === '.jpg' || extension === '.jpeg') return 'image/jpeg';
  if (extension === '.webp') return 'image/webp';
  if (extension === '.gif') return 'image/gif';
  if (extension === '.mp4') return 'video/mp4';
  if (extension === '.webm') return 'video/webm';
  if (extension === '.mov') return 'video/quicktime';
  if (extension === '.html') return 'text/html; charset=utf-8';
  if (extension === '.json') return 'application/json';
  if (extension === '.md') return 'text/markdown; charset=utf-8';
  return 'application/octet-stream';
}

function walkFiles(rootDir, { skipSymlinks = true } = {}) {
  const files = [];
  if (!rootDir || !fs.existsSync(rootDir)) return files;
  const root = path.resolve(rootDir);
  const visit = (dir) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      let stat;
      try {
        stat = fs.lstatSync(fullPath);
      } catch {
        continue;
      }
      if (stat.isSymbolicLink() && skipSymlinks) continue;
      if (stat.isDirectory()) {
        visit(fullPath);
      } else if (stat.isFile()) {
        files.push({
          fullPath,
          relativePath: path.relative(root, fullPath).replaceAll('\\', '/'),
          stat,
        });
      }
    }
  };
  visit(root);
  return files;
}

export function copyDemoAssets({ runDir, outDir } = {}) {
  const assetsDir = path.join(path.resolve(outDir), 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });
  if (!runDir || !fs.existsSync(runDir)) return [];
  const root = path.resolve(runDir);
  const assets = [];
  for (const file of walkFiles(root)) {
    if (assets.length >= MAX_DEMO_ASSETS) break;
    const relative = file.relativePath;
    if (relative.startsWith('logs/') || relative.includes('/logs/')) continue;
    const extension = path.extname(file.fullPath).toLowerCase();
    if (!SAFE_ASSET_EXTENSIONS.has(extension)) continue;
    if (file.stat.size <= 0 || file.stat.size > MAX_DEMO_ASSET_BYTES) continue;
    if (!file.fullPath.startsWith(`${root}${path.sep}`)) continue;
    const fileName = `asset-${String(assets.length + 1).padStart(3, '0')}-${safeAssetBasename(
      path.basename(file.fullPath)
    )}`;
    const destination = path.join(assetsDir, fileName);
    fs.copyFileSync(file.fullPath, destination);
    assets.push({
      kind: assetKind(extension),
      path: `assets/${fileName}`,
      title: cleanLine(relative, 200),
      contentType: contentTypeFor(extension),
    });
  }
  return assets;
}

export function resolveSelectionDisplay({ selection, deviceCloudManifest = {} } = {}) {
  const suites = Array.isArray(selection?.suites) ? selection.suites : [];
  const resolved = [];
  for (const entry of suites) {
    if (!entry || typeof entry !== 'object') continue;
    if (entry.suite === 'mobile') {
      const platform = entry.platform || null;
      const deviceRef =
        deviceCloudManifest?.suites?.mobile?.platforms?.[platform]?.deviceRef || null;
      const deviceEntry = deviceRef ? deviceCloudManifest?.devices?.[deviceRef] : null;
      resolved.push({
        suite: 'mobile',
        suiteId: platform ? `mobile-${platform}` : 'mobile',
        platform,
        selectors: Array.isArray(entry.selectors) ? [...entry.selectors] : [],
        runner: 'device-cloud',
        provider: deviceEntry?.provider || null,
        deviceRef,
        device: deviceEntry?.device || null,
        browser: null,
      });
    } else {
      resolved.push({
        suite: entry.suite,
        suiteId: entry.suite,
        platform: null,
        selectors: Array.isArray(entry.selectors) ? [...entry.selectors] : [],
        runner: 'local-playwright',
        provider: null,
        deviceRef: null,
        device: null,
        browser: 'Chromium (local Playwright)',
      });
    }
  }
  return resolved;
}

function sumSuiteCounts(suites) {
  const totals = { total: 0, passed: 0, failed: 0, skipped: 0, quarantined: 0 };
  for (const suite of Array.isArray(suites) ? suites : []) {
    for (const key of Object.keys(totals)) {
      if (Number.isInteger(suite?.counts?.[key])) totals[key] += suite.counts[key];
    }
  }
  return totals;
}

function summaryDurationMs(summary) {
  const started = Date.parse(summary?.startedAt);
  const finished = Date.parse(summary?.finishedAt);
  if (Number.isFinite(started) && Number.isFinite(finished) && finished >= started) {
    return finished - started;
  }
  const suites = Array.isArray(summary?.suites) ? summary.suites : [];
  if (suites.length === 0) return null;
  return suites.reduce((total, suite) => total + (Number(suite?.durationMs) || 0), 0);
}

export function deriveOutcome({
  selection,
  context,
  summary,
  busy,
  runResult,
  gateResult,
  runErrorMessage = '',
} = {}) {
  if (summary) return { kind: 'run', reason: 'selected', message: '' };
  if (busy?.busy === true) {
    return {
      kind: 'busy',
      reason: 'cloud-busy',
      message: 'Another CI cloud E2E run was active; skipped with zero stack or provider calls.',
      activeRuns: Array.isArray(busy.activeRuns) ? busy.activeRuns : [],
    };
  }
  const status = selection?.status;
  if (status === 'no-tests') {
    return {
      kind: 'no-tests',
      reason: selection.reason || 'no-tests',
      message: selection.message || '',
    };
  }
  if (status === 'needs-explicit') {
    return {
      kind: 'needs-explicit',
      reason: selection.reason || 'needs-explicit',
      message: selection.message || '',
    };
  }
  if (status === 'rejected') {
    return {
      kind: 'rejected',
      reason: selection.reason || 'rejected',
      message: selection.message || context?.outcome?.message || '',
    };
  }
  if (selection?.status === 'selected' && context?.selectorMode === 'plan') {
    return { kind: 'plan', reason: 'plan', message: '' };
  }
  if (gateResult && gateResult !== 'success' && gateResult !== 'skipped') {
    return {
      kind: 'failed',
      reason: 'busy-check-failed',
      message: `Cloud E2E busy check failed (gate result: ${gateResult}); no provider call was made.`,
    };
  }
  if (runResult && runResult !== 'success' && runResult !== 'skipped') {
    const detail = cleanLine(runErrorMessage, 400);
    return {
      kind: 'failed',
      reason: 'run-failed',
      message: detail
        ? `Manual PR/branch E2E run job failed before producing a report: ${detail}`
        : `Manual PR/branch E2E run job failed before producing a report (run result: ${runResult}). See the workflow run logs.`,
    };
  }
  return {
    kind: 'failed',
    reason: 'missing-report',
    message: 'Manual PR/branch E2E run did not produce a normalized report summary.',
  };
}

export function buildReportResult({
  context = {},
  selection = {},
  summary = null,
  busy = null,
  runResult = '',
  gateResult = '',
  runErrorMessage = '',
  repo = '',
  prNumber = null,
  runId = '',
  runUrl = '',
  workflow = 'Manual PR/branch E2E',
  deviceCloudManifest = {},
  generatedAt = new Date().toISOString(),
} = {}) {
  const outcome = deriveOutcome({
    selection,
    context,
    summary,
    busy,
    runResult,
    gateResult,
    runErrorMessage,
  });
  const resolvedSuites = resolveSelectionDisplay({ selection, deviceCloudManifest });
  const target = context?.target || {};
  const candidatePr =
    prNumber === null || prNumber === undefined || String(prNumber).trim() === ''
      ? null
      : Number(prNumber);
  const pr = Number.isInteger(target.prNumber)
    ? target.prNumber
    : Number.isInteger(candidatePr)
      ? candidatePr
      : null;
  const sanitizedTarget = {
    kind: target.kind || null,
    prNumber: pr,
    sha: target.headSha || '',
    branch: target.headRef || '',
    ref: target.targetRef || '',
    baseRef: target.baseRef || '',
    baseSha: target.baseSha || '',
  };
  const safeRunUrl = safeHttpUrl(runUrl);
  const artifactUrl = safeRunUrl ? `${safeRunUrl}#artifacts` : '';
  const selectorMode = context?.selectorMode || selection?.command || 'unknown';
  const selector = redactValue({
    mode: selectorMode === 'unknown' && selection?.command ? selection.command : selectorMode,
    status: selection?.status || 'unknown',
    reason: selection?.reason || '',
    message: selection?.message || '',
  });
  const sanitizedSelection = redactValue(selection || {});
  const baseResult = {
    schemaVersion: DEMO_SCHEMA_VERSION,
    generatedAt,
    repo: asText(repo) || asText(context?.repository) || '',
    prNumber: pr,
    workflow,
    runId: String(runId || ''),
    runUrl: safeRunUrl,
    target: sanitizedTarget,
    selector,
    selection: sanitizedSelection,
    resolvedSuites: redactValue(resolvedSuites),
    devices: [
      ...new Set(
        resolvedSuites
          .map((entry) => entry.device)
          .filter((device) => typeof device === 'string' && device.trim())
      ),
    ],
    browsers: [
      ...new Set(
        resolvedSuites
          .map((entry) => entry.browser)
          .filter((browser) => typeof browser === 'string' && browser.trim())
      ),
    ],
    outcome: redactValue(outcome),
    status: 'unknown',
    counts: null,
    durationMs: null,
    suites: [],
    failures: [],
    links: {
      run: safeRunUrl,
      artifacts: artifactUrl,
      demo: '',
      demoPublished: false,
    },
    stale: false,
    staleReason: null,
    currentHeadSha: null,
  };

  if (summary && typeof summary === 'object') {
    const suites = Array.isArray(summary.suites) ? redactValue(summary.suites) : [];
    const failures = Array.isArray(summary.failures) ? redactValue(summary.failures) : [];
    return {
      ...baseResult,
      status: summary.status || 'unknown',
      counts: sumSuiteCounts(suites),
      durationMs: summaryDurationMs(summary),
      suites,
      failures,
    };
  }

  if (outcome.kind === 'failed') {
    const failure = {
      fingerprint: '',
      suiteId: 'pr-e2e',
      platform: 'linux',
      testName: 'Manual PR/branch E2E run',
      file: '',
      errorType: outcome.reason || 'infra',
      message: outcome.message,
      quarantined: false,
    };
    return {
      ...baseResult,
      status: 'failed',
      counts: { total: 1, passed: 0, failed: 1, skipped: 0, quarantined: 0 },
      durationMs: null,
      suites: [
        {
          id: 'pr-e2e',
          platform: 'linux',
          runner: 'github-actions',
          status: 'failed',
          counts: { total: 1, passed: 0, failed: 1, skipped: 0, quarantined: 0 },
          durationMs: 0,
          reports: [],
        },
      ],
      failures: [failure],
    };
  }

  const statusByKind = {
    busy: 'skipped',
    plan: 'plan',
    'no-tests': 'no-tests',
    'needs-explicit': 'needs-explicit',
    rejected: 'rejected',
  };
  return {
    ...baseResult,
    status: statusByKind[outcome.kind] || 'failed',
  };
}

function renderList(items) {
  if (!Array.isArray(items) || items.length === 0) return '<p class="muted">None.</p>';
  return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
}

function renderAssets(assets) {
  if (!Array.isArray(assets) || assets.length === 0) {
    return '<p class="muted">No screenshots or videos were attached.</p>';
  }
  const blocks = assets.map((asset) => {
    const safePath = escapeHtml(asset.path);
    const title = escapeHtml(asset.title || asset.path);
    if (asset.kind === 'image') {
      return `<figure><img src="${safePath}" alt="${title}" loading="lazy"><figcaption>${title}</figcaption></figure>`;
    }
    return `<figure><video controls preload="metadata" src="${safePath}"></video><figcaption>${title}</figcaption></figure>`;
  });
  return blocks.join('\n');
}

function renderSuiteTable(result) {
  const resolved = Array.isArray(result?.resolvedSuites) ? result.resolvedSuites : [];
  const summarySuites = Array.isArray(result?.suites) ? result.suites : [];
  if (resolved.length === 0 && summarySuites.length === 0) {
    return '<p class="muted">No suites were selected.</p>';
  }
  const rows = [];
  if (resolved.length > 0) {
    for (const entry of resolved) {
      const summarySuite = summarySuites.find(
        (suite) =>
          suite?.id === entry.suiteId &&
          (!suite.platform || !entry.platform || suite.platform === entry.platform)
      );
      const selectors = (entry.selectors || []).join(', ');
      rows.push(
        `<tr><td>${escapeHtml(entry.suiteId || entry.suite)}</td><td>${escapeHtml(entry.platform || '-')}</td><td>${escapeHtml(entry.device || entry.browser || entry.runner || '')}</td><td>${escapeHtml(summarySuite?.status || result.status || 'not run')}</td><td>${escapeHtml(selectors)}</td></tr>`
      );
    }
  } else {
    for (const suite of summarySuites) {
      rows.push(
        `<tr><td>${escapeHtml(suite.id)}</td><td>${escapeHtml(suite.platform || '-')}</td><td>${escapeHtml(suite.runner || '')}</td><td>${escapeHtml(suite.status || '')}</td><td>${escapeHtml((suite.reports || []).join(', '))}</td></tr>`
      );
    }
  }
  return `<table><thead><tr><th>Suite</th><th>Platform</th><th>Device / Runner</th><th>Status</th><th>Selectors / Reports</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

function renderFailures(result) {
  const failures = Array.isArray(result?.failures) ? result.failures : [];
  if (failures.length === 0) return '<p class="muted">No failures reported.</p>';
  const items = failures.map((failure) => {
    const fingerprint = failure.fingerprint ? ` · ${failure.fingerprint}` : '';
    return `<li><strong>${escapeHtml(failure.suiteId || 'unknown')}/${escapeHtml(failure.platform || 'unknown')}</strong> · ${escapeHtml(failure.testName || '(unnamed test)')}${failure.file ? ` in ${escapeHtml(failure.file)}` : ''} — ${escapeHtml(failure.errorType || 'error')}: ${escapeHtml(failure.message || '')}${escapeHtml(fingerprint)}</li>`;
  });
  return `<ul>${items.join('')}</ul>`;
}

function renderOutcomeDetails(result) {
  const outcome = result?.outcome || {};
  const parts = [];
  if (result?.stale === true) {
    parts.push(
      `<p class="warning"><strong>Stale result:</strong> the PR head moved from ${escapeHtml(result?.target?.sha || result?.testedSha || 'unknown')} to ${escapeHtml(result?.currentHeadSha || 'unknown')}.</p>`
    );
  }
  if (outcome.kind === 'busy') {
    const runs = Array.isArray(outcome.activeRuns) ? outcome.activeRuns : [];
    const links = runs.map((run) => {
      const url = safeHttpUrl(run?.url);
      const label = `${run?.workflow || 'workflow'} run ${run?.id || 'unknown'}`;
      return url
        ? `<a href="${escapeHtml(url)}" rel="noreferrer">${escapeHtml(label)}</a>`
        : escapeHtml(label);
    });
    parts.push(
      `<p><strong>Outcome:</strong> ${escapeHtml(outcome.message || 'Skipped as cloud-busy.')}</p>${renderList(links)}`
    );
  } else if (outcome.message) {
    parts.push(`<p><strong>Outcome:</strong> ${escapeHtml(outcome.message)}</p>`);
  }
  if (result?.selection?.message) {
    parts.push(`<p><strong>Selection note:</strong> ${escapeHtml(result.selection.message)}</p>`);
  }
  if (Array.isArray(result?.selection?.candidates) && result.selection.candidates.length > 0) {
    const candidates = result.selection.candidates.map((entry) => {
      const label = entry.platform ? `${entry.suite}/${entry.platform}` : entry.suite;
      return `${label}: ${(entry.selectors || []).join(', ')}`;
    });
    parts.push(`<h3>Candidates (not executed)</h3>${renderList(candidates)}`);
  }
  if (Array.isArray(result?.selection?.unknownPaths) && result.selection.unknownPaths.length > 0) {
    parts.push(`<h3>Unmapped paths</h3>${renderList(result.selection.unknownPaths)}`);
  }
  return parts.join('\n');
}

export function renderDemoHtml(result, { summaryMarkdown = '', assets = [] } = {}) {
  const counts = result?.counts;
  const countsText = counts
    ? `${counts.total} total · ${counts.passed} passed · ${counts.failed} failed · ${counts.skipped} skipped · ${counts.quarantined} quarantined`
    : 'n/a';
  const duration =
    typeof result?.durationMs === 'number' && Number.isFinite(result.durationMs)
      ? `${Math.round(result.durationMs)} ms`
      : 'n/a';
  const runUrl = safeHttpUrl(result?.links?.run || result?.runUrl);
  const artifactUrl = safeHttpUrl(result?.links?.artifacts);
  const demoUrl = safeHttpUrl(result?.links?.demo);
  const links = [];
  if (runUrl) links.push(`<a href="${escapeHtml(runUrl)}" rel="noreferrer">Workflow run</a>`);
  if (artifactUrl) {
    links.push(`<a href="${escapeHtml(artifactUrl)}" rel="noreferrer">Actions artifacts</a>`);
  }
  if (demoUrl && result?.links?.demoPublished === true) {
    links.push(`<a href="${escapeHtml(demoUrl)}" rel="noreferrer">Published demo</a>`);
  }
  const selectorLine = [
    `mode: ${escapeHtml(result?.selector?.mode || 'unknown')}`,
    `status: ${escapeHtml(result?.selector?.status || 'unknown')}`,
    result?.selector?.reason ? `reason: ${escapeHtml(result.selector.reason)}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'">
<title>Manual PR/branch E2E demo — ${escapeHtml(result?.status || 'unknown')}</title>
<style>
body{font-family:system-ui,-apple-system,sans-serif;margin:0;background:#0f1115;color:#e7e9ee;line-height:1.5}
main{max-width:1100px;margin:0 auto;padding:24px}
h1,h2,h3{line-height:1.2}
section{background:#171a21;border:1px solid #2a2f3a;border-radius:10px;padding:16px 20px;margin:16px 0}
table{border-collapse:collapse;width:100%;font-size:14px}
th,td{border:1px solid #2a2f3a;padding:6px 8px;text-align:left;vertical-align:top;word-break:break-word}
th{background:#202531}
.muted{color:#9aa4b2}
.warning{color:#ffd479}
a{color:#8ab4ff}
figure{margin:0 0 20px}
img,video{max-width:100%;max-height:720px;border-radius:8px;border:1px solid #2a2f3a}
figcaption{font-size:13px;color:#9aa4b2;word-break:break-word}
pre{white-space:pre-wrap;word-break:break-word;background:#101318;padding:12px;border-radius:8px}
.device{font-size:13px;color:#9aa4b2}
</style>
</head>
<body>
<main>
<h1>Manual PR/branch E2E — ${escapeHtml(result?.status || 'unknown')}</h1>
<p class="device">Sanitized fixture-only demo bundle. Secrets and tokens are redacted; reports and logs are untrusted data.</p>
<section>
<h2>Run</h2>
<ul>
<li><strong>Repository:</strong> ${escapeHtml(result?.repo || 'unknown')}${result?.prNumber ? ` · PR #${escapeHtml(result.prNumber)}` : ''}</li>
<li><strong>Commit:</strong> ${escapeHtml(result?.target?.sha || 'unknown')}${result?.target?.branch ? ` on ${escapeHtml(result.target.branch)}` : ''}${result?.target?.baseRef ? ` (base ${escapeHtml(result.target.baseRef)})` : ''}</li>
<li><strong>Workflow:</strong> ${escapeHtml(result?.workflow || 'Manual PR/branch E2E')} · run ${escapeHtml(result?.runId || 'unknown')}</li>
<li><strong>Selection:</strong> ${selectorLine}</li>
<li><strong>Counts:</strong> ${escapeHtml(countsText)}</li>
<li><strong>Duration:</strong> ${escapeHtml(duration)}</li>
<li><strong>Devices:</strong> ${escapeHtml((result?.devices || []).join(', ') || 'none')}</li>
<li><strong>Browsers:</strong> ${escapeHtml((result?.browsers || []).join(', ') || 'none')}</li>
<li><strong>Links:</strong> ${links.join(' · ') || 'none'}</li>
</ul>
${renderOutcomeDetails(result)}
</section>
<section id="suites">
<h2>Suites</h2>
${renderSuiteTable(result)}
</section>
<section id="failures">
<h2>Failures</h2>
${renderFailures(result)}
</section>
<section>
<h2>Screenshots and videos</h2>
${renderAssets(assets)}
</section>
${
  summaryMarkdown
    ? `<section><h2>Normalized summary</h2><details><summary>Show summary</summary><pre>${escapeHtml(summaryMarkdown)}</pre></details></section>`
    : ''
}
</main>
</body>
</html>
`;
}

function collectBundleFiles(outDir) {
  const root = path.resolve(outDir);
  const files = walkFiles(root)
    .filter(
      (file) => !file.relativePath.endsWith('/result.json') && file.relativePath !== 'result.json'
    )
    .filter(
      (file) => !file.relativePath.startsWith('logs/') && !file.relativePath.includes('/logs/')
    );
  return files.map((file) => ({
    ...file,
    contentType: contentTypeFor(path.extname(file.fullPath).toLowerCase()),
  }));
}

export async function publishDemoBundle({
  outDir,
  publisherUrl,
  token,
  fetchImpl = globalThis.fetch,
} = {}) {
  const url = safeHttpUrl(publisherUrl);
  if (!url) return { published: false, reason: 'not-configured', url: '' };
  if (!asText(token)) {
    return {
      published: false,
      reason: 'missing-token',
      error: 'Demo publisher URL is configured but no publisher token is available.',
      url: '',
    };
  }
  if (typeof fetchImpl !== 'function') {
    return {
      published: false,
      reason: 'fetch-unavailable',
      error: 'Fetch is unavailable.',
      url: '',
    };
  }
  try {
    const files = collectBundleFiles(outDir);
    const form = new FormData();
    const manifest = {
      schemaVersion: DEMO_SCHEMA_VERSION,
      files: files.map((file) => ({
        path: file.relativePath,
        size: file.stat.size,
        contentType: file.contentType,
      })),
    };
    form.append(
      'manifest',
      new Blob([JSON.stringify(manifest)], { type: 'application/json' }),
      'manifest.json'
    );
    for (const file of files) {
      const data = fs.readFileSync(file.fullPath);
      form.append('file', new Blob([data], { type: file.contentType }), file.relativePath);
    }
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      body: form,
    });
    if (!response || typeof response.ok !== 'boolean') {
      return {
        published: false,
        reason: 'invalid-response',
        error: 'Demo publisher returned an invalid response.',
        url: '',
      };
    }
    if (!response.ok) {
      return {
        published: false,
        reason: 'http-error',
        error: `Demo publisher upload failed with HTTP ${response.status}.`,
        url: '',
      };
    }
    let payload = {};
    try {
      if (typeof response.text === 'function') {
        const text = await response.text();
        payload = text.trim() ? JSON.parse(text) : {};
      } else if (typeof response.json === 'function') {
        payload = await response.json();
      }
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new Error('not an object');
      }
    } catch {
      return {
        published: false,
        reason: 'invalid-response',
        error: 'Demo publisher returned malformed JSON.',
        url: '',
      };
    }
    const publishedUrl = safeHttpUrl(payload?.url || payload?.demoUrl || payload?.location);
    if (!publishedUrl) {
      return {
        published: false,
        reason: 'missing-url',
        error: 'Demo publisher response did not include an http(s) URL.',
        url: '',
      };
    }
    return { published: true, reason: 'published', url: publishedUrl };
  } catch (error) {
    const code = error?.cause?.code || error?.code || error?.name || 'upload error';
    return {
      published: false,
      reason: 'network-error',
      error: `Demo publisher upload failed: ${code}`,
      url: '',
    };
  }
}

export async function createPrDemoReport({
  contextFile,
  selectionFile,
  summaryFile,
  summaryMarkdownFile,
  busyFile,
  runDir,
  outDir,
  deviceCloudManifestFile,
  repo = '',
  prNumber = null,
  runId = '',
  runUrl = '',
  workflow = 'Manual PR/branch E2E',
  runResult = '',
  gateResult = '',
  publisherUrl = process.env[DEMO_PUBLISHER_URL_ENV] || '',
  publisherToken = process.env[DEMO_PUBLISHER_TOKEN_ENV] || '',
  fetchImpl = globalThis.fetch,
  generatedAt = new Date().toISOString(),
} = {}) {
  if (!outDir) throw new PrDemoError('An output directory is required.');
  const context = readJsonFile(contextFile);
  const selection = readJsonFile(selectionFile);
  const summary = readJsonFile(summaryFile, { optional: true });
  const busy = readJsonFile(busyFile, { optional: true });
  const deviceCloudManifest = readJsonFile(deviceCloudManifestFile, { optional: true }) || {};
  let summaryMarkdown = '';
  if (summaryMarkdownFile && fs.existsSync(summaryMarkdownFile)) {
    try {
      summaryMarkdown = redactText(fs.readFileSync(summaryMarkdownFile, 'utf8'));
    } catch {
      summaryMarkdown = '';
    }
  } else if (summary && typeof summary === 'object') {
    summaryMarkdown = redactText(JSON.stringify(summary, null, 2));
  }
  const resolvedOutDir = path.resolve(outDir);
  fs.mkdirSync(resolvedOutDir, { recursive: true });
  let runErrorMessage = '';
  if (runDir) {
    const errorFile = path.join(path.resolve(runDir), 'error.txt');
    if (fs.existsSync(errorFile)) {
      try {
        runErrorMessage = cleanLine(fs.readFileSync(errorFile, 'utf8'), 400);
      } catch {
        runErrorMessage = '';
      }
    }
  }
  const assets = copyDemoAssets({ runDir, outDir: resolvedOutDir });
  const result = buildReportResult({
    context,
    selection,
    summary,
    busy,
    runResult,
    gateResult,
    runErrorMessage,
    repo,
    prNumber,
    runId,
    runUrl,
    workflow,
    deviceCloudManifest,
    generatedAt,
  });
  if (summary) {
    writeJsonFile(path.join(resolvedOutDir, 'test-run-summary.json'), redactValue(summary));
  }
  if (summaryMarkdown) {
    fs.writeFileSync(path.join(resolvedOutDir, 'test-run-summary.md'), summaryMarkdown, 'utf8');
  }
  const initialAssets = assets.map((asset) => ({
    kind: asset.kind,
    path: asset.path,
    title: asset.title,
  }));
  const initialResult = {
    ...result,
    assets: initialAssets,
  };
  fs.writeFileSync(
    path.join(resolvedOutDir, 'index.html'),
    renderDemoHtml(initialResult, { summaryMarkdown, assets }),
    'utf8'
  );
  const publish = await publishDemoBundle({
    outDir: resolvedOutDir,
    publisherUrl,
    token: publisherToken,
    fetchImpl,
  });
  const artifactUrl = result.links.artifacts;
  const demoUrl = publish.published ? publish.url : artifactUrl;
  const finalResult = {
    ...result,
    links: {
      ...result.links,
      demo: demoUrl,
      demoPublished: publish.published,
      publisherFallbackReason: publish.published ? null : publish.reason || null,
    },
    assets: initialAssets,
  };
  fs.writeFileSync(
    path.join(resolvedOutDir, 'index.html'),
    renderDemoHtml(finalResult, { summaryMarkdown, assets }),
    'utf8'
  );
  writeJsonFile(path.join(resolvedOutDir, 'result.json'), finalResult);
  const manifest = {
    schemaVersion: DEMO_SCHEMA_VERSION,
    generatedAt,
    result: 'result.json',
    demo: 'index.html',
    summary: summary ? 'test-run-summary.json' : null,
    summaryMarkdown: summaryMarkdown ? 'test-run-summary.md' : null,
    assets: finalResult.assets,
  };
  writeJsonFile(path.join(resolvedOutDir, 'manifest.json'), manifest);
  return { result: finalResult, publish, assets };
}

function parseArgs(argv) {
  const options = {
    contextFile: null,
    selectionFile: null,
    summaryFile: null,
    summaryMarkdownFile: null,
    busyFile: null,
    runDir: null,
    outDir: null,
    deviceCloudManifestFile: 'scripts/ci/device-cloud-manifest.json',
    repo: '',
    prNumber: null,
    runId: '',
    runUrl: '',
    workflow: 'Manual PR/branch E2E',
    runResult: '',
    gateResult: '',
    publisherUrl: process.env[DEMO_PUBLISHER_URL_ENV] || '',
    publisherToken: process.env[DEMO_PUBLISHER_TOKEN_ENV] || '',
    help: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--context-file') options.contextFile = argv[++index] ?? '';
    else if (arg === '--selection-file') options.selectionFile = argv[++index] ?? '';
    else if (arg === '--summary-file') options.summaryFile = argv[++index] ?? null;
    else if (arg === '--summary-markdown-file') options.summaryMarkdownFile = argv[++index] ?? null;
    else if (arg === '--busy-file') options.busyFile = argv[++index] ?? null;
    else if (arg === '--run-dir') options.runDir = argv[++index] ?? null;
    else if (arg === '--out-dir') options.outDir = argv[++index] ?? '';
    else if (arg === '--device-cloud-manifest')
      options.deviceCloudManifestFile = argv[++index] ?? '';
    else if (arg === '--repo') options.repo = argv[++index] ?? '';
    else if (arg === '--pr-number') options.prNumber = argv[++index] ?? null;
    else if (arg === '--run-id') options.runId = argv[++index] ?? '';
    else if (arg === '--run-url') options.runUrl = argv[++index] ?? '';
    else if (arg === '--workflow') options.workflow = argv[++index] ?? 'Manual PR/branch E2E';
    else if (arg === '--run-result') options.runResult = argv[++index] ?? '';
    else if (arg === '--gate-result') options.gateResult = argv[++index] ?? '';
    else if (arg === '--publisher-url') options.publisherUrl = argv[++index] ?? '';
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return options;
}

export const USAGE = `Usage:
  node scripts/ci/publish-pr-demo.mjs --context-file <file> --selection-file <file> --out-dir <dir> [options]

Builds a sanitized self-contained HTML demo bundle, copies downloaded screenshots/videos,
writes result.json, and optionally uploads to a configured short-lived publisher
(${DEMO_PUBLISHER_URL_ENV} + ${DEMO_PUBLISHER_TOKEN_ENV}). Without a publisher it links the
Actions artifact fallback.

Options:
  --context-file <file>           context.json from pr-e2e-context.mjs
  --selection-file <file>         selection.json from pr-e2e-context.mjs
  --summary-file <file>           test-run-summary.json (optional for plan/no-tests/busy)
  --summary-markdown-file <file>  test-run-summary.md (optional)
  --busy-file <file>              device-cloud check-busy JSON (optional)
  --run-dir <dir>                 Raw run artifacts with screenshots/videos (optional)
  --out-dir <dir>                 Output directory for demo/index.html/result.json
  --device-cloud-manifest <file>  Device-cloud manifest (default scripts/ci/device-cloud-manifest.json)
  --repo <owner/repo>
  --pr-number <number>
  --run-id <id>
  --run-url <url>
  --workflow <name>
  --run-result <result>           GitHub needs.run.result (optional)
  --gate-result <result>          GitHub needs.gate.result (optional)
  --publisher-url <url>           Optional publisher endpoint (default env ${DEMO_PUBLISHER_URL_ENV})
  --help                          Show this help
`;

export async function runCli(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.help) return { exitCode: 0, output: USAGE };
  if (!options.contextFile || !options.selectionFile || !options.outDir) {
    throw new Error('--context-file, --selection-file, and --out-dir are required.');
  }
  const outcome = await createPrDemoReport(options);
  const summary = {
    status: outcome.result.status,
    outcome: outcome.result.outcome,
    links: outcome.result.links,
    publish: outcome.publish,
    counts: outcome.result.counts,
    assets: outcome.assets.length,
  };
  return { exitCode: 0, output: `${JSON.stringify(summary, null, 2)}\n` };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  try {
    const outcome = await runCli(process.argv.slice(2));
    if (outcome.output) process.stdout.write(outcome.output);
    process.exitCode = outcome.exitCode;
  } catch (error) {
    process.stderr.write(`publish-pr-demo: ${error?.message || 'unexpected error'}\n`);
    process.exitCode = 2;
  }
}
