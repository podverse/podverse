#!/usr/bin/env node
// Resolve a on-demand E2E target (same-repo PR or branch) and narrow selector.
// This helper never reads provider credentials and only performs read-only GitHub API calls.
// It rejects fork PRs, unknown refs, and unsafe inputs before any secret-bearing job runs.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const CONTEXT_SCHEMA_VERSION = 1;
export const SELECTOR_MAX_LENGTH = 500;
export const ALLOWED_SELECTOR_TOKENS = new Set(['web', 'management-web', 'mobile']);
export const ALLOWED_PLAN_MODES = new Set(['plan', 'auto']);

const REPO_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const BRANCH_PATTERN = /^[A-Za-z0-9._/-]+$/;
const SHA_PATTERN = /^[0-9a-f]{40}$/i;
const TOKEN_PATTERN = /^[A-Za-z0-9._/-]+$/;
const MAX_PAGES = 30;

function rejected(reason, message) {
  return { ok: false, reason, message };
}

function asText(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function hasControlCharacter(text) {
  for (const char of text) {
    const code = char.codePointAt(0);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

export function parseSelectorInput(rawSelector) {
  if (typeof rawSelector !== 'string') {
    return rejected('invalid-selector', 'Selector input must be a string.');
  }
  const text = rawSelector.trim();
  if (!text) {
    return rejected(
      'empty-selector',
      'Selector input is required (use plan, auto, or an explicit selector).'
    );
  }
  if (text.length > SELECTOR_MAX_LENGTH) {
    return rejected(
      'selector-too-long',
      `Selector input exceeds ${SELECTOR_MAX_LENGTH} characters.`
    );
  }
  if (hasControlCharacter(text)) {
    return rejected('unsafe-selector', 'Selector input must not contain control characters.');
  }
  const tokens = text.split(/ +/);
  if (tokens.some((token) => token === '')) {
    return rejected('unsafe-selector', 'Selector input must use single spaces between tokens.');
  }
  const [head, ...rest] = tokens;
  if (ALLOWED_PLAN_MODES.has(head)) {
    if (rest.length > 0) {
      return rejected('unexpected-arguments', `${head} does not accept extra arguments.`);
    }
    return { ok: true, mode: head, tokens: [head] };
  }
  if (!ALLOWED_SELECTOR_TOKENS.has(head)) {
    return rejected(
      'unknown-command',
      'Selector must be plan, auto, or an explicit web, management-web, or mobile selector.'
    );
  }
  if (rest.length === 0) {
    return rejected('missing-selector', `Explicit ${head} selection needs at least one selector.`);
  }
  for (const token of rest) {
    if (
      !TOKEN_PATTERN.test(token) ||
      token.includes('..') ||
      token.startsWith('-') ||
      token.startsWith('/') ||
      token.endsWith('/')
    ) {
      return rejected('invalid-selector', `Unsafe selector token: ${token}`);
    }
  }
  return { ok: true, mode: 'explicit', tokens: [head, ...rest] };
}

export function validateSelectorInputs(rawSelector) {
  return parseSelectorInput(rawSelector);
}

function normalizeBranchName(rawRef) {
  if (typeof rawRef !== 'string') return null;
  const trimmed = rawRef.trim();
  if (!trimmed || trimmed.length > 200) return null;
  if (hasControlCharacter(trimmed)) return null;
  if (trimmed.startsWith('refs/heads/')) {
    return validateBranchName(trimmed.slice('refs/heads/'.length));
  }
  if (trimmed.startsWith('refs/')) return null;
  return validateBranchName(trimmed);
}

function validateBranchName(branch) {
  if (!branch || branch.length > 200) return null;
  if (!BRANCH_PATTERN.test(branch)) return null;
  if (
    branch.startsWith('/') ||
    branch.endsWith('/') ||
    branch.endsWith('.') ||
    branch.includes('//') ||
    branch.includes('..') ||
    branch.includes('@{')
  ) {
    return null;
  }
  const segments = branch.split('/');
  for (const segment of segments) {
    if (!segment || segment.startsWith('.') || segment.endsWith('.') || segment.endsWith('.lock')) {
      return null;
    }
  }
  return branch;
}

export function validateTargetInputs({ repo, pr, ref } = {}) {
  if (typeof repo !== 'string' || !REPO_PATTERN.test(repo.trim())) {
    return rejected('invalid-repository', 'Repository must be an owner/name string.');
  }
  const repository = repo.trim();
  const prText = String(pr ?? '').trim();
  const refText = String(ref ?? '').trim();
  if (prText && refText) {
    return rejected('ambiguous-target', 'Pass either a PR number or a same-repo ref, not both.');
  }
  if (!prText && !refText) {
    return rejected('missing-target', 'A same-repo PR number or ref is required.');
  }
  if (prText) {
    if (!/^[1-9][0-9]*$/.test(prText)) {
      return rejected('invalid-pr', 'PR input must be a positive pull request number.');
    }
    return {
      ok: true,
      repository,
      targetKind: 'pr',
      prNumber: Number(prText),
    };
  }
  const branch = normalizeBranchName(refText);
  if (!branch) {
    return rejected(
      'invalid-ref',
      'Ref input must be a same-repo branch name (not a tag, pull ref, or commit SHA).'
    );
  }
  return {
    ok: true,
    repository,
    targetKind: 'ref',
    branch,
  };
}

export class OnDemandE2EContextError extends Error {
  constructor(message) {
    super(message);
    this.name = 'OnDemandE2EContextError';
  }
}

async function fetchJson({ fetchImpl, url, token }) {
  if (typeof fetchImpl !== 'function') {
    throw new OnDemandE2EContextError('GitHub API fetch implementation is not available.');
  }
  let response;
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'User-Agent': 'podverse-on-demand-e2e',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });
  } catch (error) {
    const code = error?.cause?.code || error?.code || error?.name || 'network error';
    throw new OnDemandE2EContextError(`GitHub API request failed: ${code}`);
  }
  if (!response || typeof response.ok !== 'boolean') {
    throw new OnDemandE2EContextError('GitHub API returned an invalid response.');
  }
  if (!response.ok) {
    if (response.status === 404) {
      throw new OnDemandE2EContextError('GitHub resource was not found (HTTP 404).');
    }
    throw new OnDemandE2EContextError(`GitHub API request failed with HTTP ${response.status}.`);
  }
  try {
    return await response.json();
  } catch {
    throw new OnDemandE2EContextError('GitHub API returned malformed JSON.');
  }
}

function requireSha(value, label) {
  const sha = asText(value);
  if (!sha || !SHA_PATTERN.test(sha)) {
    throw new OnDemandE2EContextError(`GitHub API response is missing a valid ${label}.`);
  }
  return sha.toLowerCase();
}

function requireHeadRef(value) {
  const ref = asText(value);
  if (!ref) throw new OnDemandE2EContextError('GitHub API response is missing the head branch.');
  const branch = validateBranchName(ref);
  if (!branch)
    throw new OnDemandE2EContextError('GitHub API response returned an unsafe head branch.');
  return branch;
}

export async function resolveTarget({
  repo,
  pr,
  ref,
  defaultBranch,
  token,
  fetchImpl = globalThis.fetch,
  apiBaseUrl = 'https://api.github.com',
} = {}) {
  const input = validateTargetInputs({ repo, pr, ref });
  if (!input.ok) return input;
  if (!asText(token)) {
    return rejected('missing-token', 'A GitHub token is required to resolve the target.');
  }
  const repository = input.repository;
  const base = String(apiBaseUrl).replace(/\/+$/, '');
  const headersRepo = repository.split('/').map(encodeURIComponent).join('/');

  try {
    if (input.targetKind === 'pr') {
      const pull = await fetchJson({
        fetchImpl,
        token,
        url: `${base}/repos/${headersRepo}/pulls/${input.prNumber}`,
      });
      const headRepo = asText(pull?.head?.repo?.full_name);
      const baseRepo = asText(pull?.base?.repo?.full_name);
      if (!headRepo || headRepo.toLowerCase() !== repository.toLowerCase()) {
        return rejected(
          'fork-pr',
          `Pull request #${input.prNumber} is not from a same-repo branch; fork PRs are not eligible for on-demand E2E.`
        );
      }
      if (!baseRepo || baseRepo.toLowerCase() !== repository.toLowerCase()) {
        return rejected(
          'fork-pr',
          `Pull request #${input.prNumber} base repository is not ${repository}; on-demand E2E requires a same-repo PR.`
        );
      }
      const headSha = requireSha(pull?.head?.sha, 'head SHA');
      const baseSha = requireSha(pull?.base?.sha, 'base SHA');
      const headRef = requireHeadRef(pull?.head?.ref);
      const baseRef = asText(pull?.base?.ref);
      if (!baseRef || !validateBranchName(baseRef)) {
        throw new OnDemandE2EContextError('GitHub API response is missing a valid base branch.');
      }
      const number = Number.isInteger(pull?.number) ? pull.number : input.prNumber;
      return {
        ok: true,
        repository,
        targetKind: 'pr',
        prNumber: number,
        sameRepo: true,
        headSha,
        headRef,
        headRefFull: `refs/heads/${headRef}`,
        baseRef,
        baseSha,
        defaultBranch: defaultBranch || 'develop',
      };
    }

    const branch = input.branch;
    const encodedBranch = branch.split('/').map(encodeURIComponent).join('/');
    const refData = await fetchJson({
      fetchImpl,
      token,
      url: `${base}/repos/${headersRepo}/git/ref/heads/${encodedBranch}`,
    });
    if (asText(refData?.ref) !== `refs/heads/${branch}`) {
      return rejected('unknown-ref', `Branch ${branch} was not found in ${repository}.`);
    }
    if (asText(refData?.object?.type) !== 'commit') {
      return rejected('unknown-ref', `Ref ${branch} does not point to a commit.`);
    }
    const headSha = requireSha(refData?.object?.sha, 'branch SHA');
    const resolvedDefaultBranch = defaultBranch || 'develop';
    const safeDefaultBranch = validateBranchName(resolvedDefaultBranch);
    if (!safeDefaultBranch) {
      return rejected('invalid-default-branch', 'Default branch input is not a safe branch name.');
    }
    let baseSha = headSha;
    if (safeDefaultBranch !== branch) {
      const encodedDefault = safeDefaultBranch.split('/').map(encodeURIComponent).join('/');
      const baseData = await fetchJson({
        fetchImpl,
        token,
        url: `${base}/repos/${headersRepo}/git/ref/heads/${encodedDefault}`,
      });
      baseSha = requireSha(baseData?.object?.sha, 'default branch SHA');
    }
    return {
      ok: true,
      repository,
      targetKind: 'ref',
      prNumber: null,
      sameRepo: true,
      headSha,
      headRef: branch,
      headRefFull: `refs/heads/${branch}`,
      baseRef: safeDefaultBranch,
      baseSha,
      defaultBranch: safeDefaultBranch,
    };
  } catch (error) {
    if (error instanceof OnDemandE2EContextError) {
      if (/HTTP 404/.test(error.message)) {
        return rejected(
          input.targetKind === 'pr' ? 'unknown-pr' : 'unknown-ref',
          input.targetKind === 'pr'
            ? `Pull request #${input.prNumber} was not found in ${repository}.`
            : `Ref ${input.branch} was not found in ${repository}.`
        );
      }
      return rejected('api-error', error.message);
    }
    return rejected('api-error', 'GitHub API resolution failed.');
  }
}

export async function fetchChangedFiles({
  repo,
  target,
  token,
  fetchImpl = globalThis.fetch,
  apiBaseUrl = 'https://api.github.com',
}) {
  if (!target || target.ok !== true) {
    throw new OnDemandE2EContextError('Cannot fetch changed files without a resolved target.');
  }
  const base = String(apiBaseUrl).replace(/\/+$/, '');
  const headersRepo = repo.split('/').map(encodeURIComponent).join('/');
  if (target.targetKind === 'pr') {
    const files = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const data = await fetchJson({
        fetchImpl,
        token,
        url: `${base}/repos/${headersRepo}/pulls/${target.prNumber}/files?per_page=100&page=${page}`,
      });
      if (!Array.isArray(data)) {
        throw new OnDemandE2EContextError('GitHub pull request files response was malformed.');
      }
      for (const item of data) {
        const filename = asText(item?.filename);
        if (filename) files.push(filename);
      }
      if (data.length < 100) return [...new Set(files)].sort();
    }
    throw new OnDemandE2EContextError(
      `Pull request #${target.prNumber} changed more than ${MAX_PAGES * 100} files; use an explicit selector.`
    );
  }
  if (target.baseSha === target.headSha) return [];
  let data;
  try {
    data = await fetchJson({
      fetchImpl,
      token,
      url: `${base}/repos/${headersRepo}/compare/${target.baseSha}...${target.headSha}`,
    });
  } catch (error) {
    if (error instanceof OnDemandE2EContextError) {
      if (/HTTP 404/.test(error.message)) {
        throw new OnDemandE2EContextError('GitHub could not compare the base and head commits.');
      }
      throw error;
    }
    throw error;
  }
  if (!Array.isArray(data?.files)) {
    throw new OnDemandE2EContextError('GitHub compare response was malformed.');
  }
  if (data.files.length >= 300) {
    throw new OnDemandE2EContextError(
      'GitHub compare returned 300 or more changed files; use an explicit selector.'
    );
  }
  const files = data.files.map((item) => asText(item?.filename)).filter(Boolean);
  return [...new Set(files)].sort();
}

export function defaultRunSelector({ selectorCli, manifest, root, selector, changedFilesFile }) {
  const args = [selectorCli, '--manifest', manifest];
  if (selector.mode === 'explicit') {
    args.push('explicit', ...selector.tokens, '--root', root);
  } else {
    args.push(selector.mode, '--changed-files', changedFilesFile, '--root', root);
  }
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });
  return {
    status: result.status ?? 1,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    error: result.error ?? null,
  };
}

function writeFile(filePath, contents) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, contents, 'utf8');
}

function appendOutputs(filePath, outputs) {
  if (!filePath) return;
  const lines = [];
  for (const [key, value] of Object.entries(outputs)) {
    const safe = String(value ?? '')
      .replaceAll('\r', '')
      .replaceAll('\n', ' ');
    lines.push(`${key}=${safe}`);
  }
  fs.mkdirSync(path.dirname(path.resolve(filePath)), { recursive: true });
  fs.appendFileSync(filePath, `${lines.join('\n')}\n`, 'utf8');
}

function appendSummary(filePath, markdown) {
  if (!filePath) return;
  fs.mkdirSync(path.dirname(path.resolve(filePath)), { recursive: true });
  fs.appendFileSync(filePath, markdown, 'utf8');
}

function formatSelectionText(selection) {
  const lines = [];
  lines.push(
    `E2E ${selection.command ?? 'selection'}: ${selection.status}${selection.reason ? ` (${selection.reason})` : ''}`
  );
  if (selection.message) lines.push(selection.message);
  if (selection.unknownPaths?.length)
    lines.push(`Unmapped paths: ${selection.unknownPaths.join(', ')}`);
  if (selection.ambiguousAreas?.length) {
    lines.push(`Requires explicit selector: ${selection.ambiguousAreas.join(', ')}`);
  }
  if (selection.matchedAreas?.length)
    lines.push(`Matched areas: ${selection.matchedAreas.join(', ')}`);
  for (const entry of selection.suites ?? []) {
    const label = entry.platform ? `${entry.suite}/${entry.platform}` : entry.suite;
    lines.push(`- ${label}: ${entry.selectors.join(', ')}`);
  }
  if (selection.candidates?.length) {
    lines.push('Candidates (not executed):');
    for (const entry of selection.candidates) {
      const label = entry.platform ? `${entry.suite}/${entry.platform}` : entry.suite;
      lines.push(`- ${label}: ${entry.selectors.join(', ')}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

function outcomeFor({ selectorMode, selection }) {
  if (selection.status === 'rejected') {
    return {
      kind: 'rejected',
      reason: selection.reason || 'rejected',
      message: selection.message || '',
    };
  }
  if (selection.status === 'no-tests') {
    return { kind: 'no-tests', reason: selection.reason || 'no-tests', message: '' };
  }
  if (selection.status === 'needs-explicit') {
    return {
      kind: 'needs-explicit',
      reason: selection.reason || 'needs-explicit',
      message: selection.message || '',
    };
  }
  if (selectorMode === 'plan') {
    return { kind: 'plan', reason: 'plan', message: '' };
  }
  if (selection.status === 'selected') {
    return { kind: 'run', reason: 'selected', message: '' };
  }
  return {
    kind: 'rejected',
    reason: selection.reason || 'unknown',
    message: selection.message || 'Selector did not return a runnable selection.',
  };
}

function buildOutputs(result) {
  const { context, selection, selector, target } = result;
  const suites = Array.isArray(selection?.suites) ? selection.suites : [];
  const shouldRun = Boolean(
    context.ok && selection?.status === 'selected' && selector?.mode !== 'plan'
  );
  const targetKey =
    target?.targetKind === 'pr'
      ? `on-demand-${target.prNumber}`
      : `ref-${String(target?.headRef || 'unknown').replace(/[^A-Za-z0-9._-]+/g, '-')}`;
  return {
    context_ok: String(Boolean(context.ok)),
    same_repo: String(Boolean(target?.sameRepo)),
    target_kind: target?.targetKind || '',
    pr_number:
      target?.prNumber === null || target?.prNumber === undefined ? '' : String(target.prNumber),
    head_sha: target?.headSha || '',
    head_ref: target?.headRef || '',
    target_ref: target?.headRefFull || '',
    base_ref: target?.baseRef || '',
    base_sha: target?.baseSha || '',
    selector_mode: selector?.mode || '',
    selection_status: selection?.status || '',
    selection_reason: selection?.reason || '',
    should_run: String(shouldRun),
    plan_only: String(selector?.mode === 'plan'),
    run_web: String(
      shouldRun && suites.some((entry) => entry.suite === 'web' || entry.suite === 'management-web')
    ),
    run_mobile: String(shouldRun && suites.some((entry) => entry.suite === 'mobile')),
    target_key: targetKey,
  };
}

function contextFailure(reason, message) {
  return {
    context: {
      schemaVersion: CONTEXT_SCHEMA_VERSION,
      ok: false,
      status: 'rejected',
      reason,
      message,
    },
    target: null,
    selector: null,
    selection: {
      schemaVersion: 1,
      command: 'unknown',
      status: 'rejected',
      reason,
      message,
      suites: [],
    },
  };
}

export async function resolveOnDemandE2EContext({
  repo,
  pr,
  ref,
  selector: rawSelector,
  defaultBranch = 'develop',
  token,
  root = process.cwd(),
  manifest = 'scripts/testing/e2e-manifest.json',
  selectorCli = 'org-shared/scripts/testing/e2e-select.mjs',
  outputDir,
  fetchImpl = globalThis.fetch,
  apiBaseUrl = 'https://api.github.com',
  runSelector = defaultRunSelector,
} = {}) {
  const resolvedRoot = path.resolve(root);
  const manifestPath = path.isAbsolute(manifest) ? manifest : path.resolve(resolvedRoot, manifest);
  const selectorCliPath = path.isAbsolute(selectorCli)
    ? selectorCli
    : path.resolve(resolvedRoot, selectorCli);

  const target = await resolveTarget({
    repo,
    pr,
    ref,
    defaultBranch,
    token,
    fetchImpl,
    apiBaseUrl,
  });
  if (!target.ok) {
    const result = contextFailure(target.reason, target.message);
    result.context.repository = repo || '';
    result.context.inputs = { pr: pr || '', ref: ref || '', selector: rawSelector || '' };
    if (outputDir) {
      const dir = path.resolve(outputDir);
      writeFile(path.join(dir, 'context.json'), `${JSON.stringify(result.context, null, 2)}\n`);
      writeFile(path.join(dir, 'selection.json'), `${JSON.stringify(result.selection, null, 2)}\n`);
      result.files = {
        contextFile: path.join(dir, 'context.json'),
        selectionFile: path.join(dir, 'selection.json'),
      };
    }
    return {
      ...result,
      outputs: buildOutputs(result),
      exitCode: 1,
    };
  }

  const parsedSelector = parseSelectorInput(rawSelector);
  let selection;
  let changedFiles = [];
  let changedFilesFile = null;
  if (!parsedSelector.ok) {
    selection = {
      schemaVersion: 1,
      command: 'unknown',
      status: 'rejected',
      reason: parsedSelector.reason,
      message: parsedSelector.message,
      suites: [],
    };
  } else {
    if (parsedSelector.mode === 'plan' || parsedSelector.mode === 'auto') {
      try {
        changedFiles = await fetchChangedFiles({
          repo: target.repository,
          target,
          token,
          fetchImpl,
          apiBaseUrl,
        });
      } catch (error) {
        const message =
          error instanceof OnDemandE2EContextError
            ? error.message
            : 'GitHub changed-file lookup failed.';
        const result = contextFailure('changed-files-error', message);
        result.target = target;
        result.context.repository = target.repository;
        result.context.target = {
          kind: target.targetKind,
          prNumber: target.prNumber,
          headSha: target.headSha,
          headRef: target.headRef,
          baseRef: target.baseRef,
          baseSha: target.baseSha,
        };
        if (outputDir) {
          const dir = path.resolve(outputDir);
          writeFile(path.join(dir, 'context.json'), `${JSON.stringify(result.context, null, 2)}\n`);
          writeFile(
            path.join(dir, 'selection.json'),
            `${JSON.stringify(result.selection, null, 2)}\n`
          );
          result.files = {
            contextFile: path.join(dir, 'context.json'),
            selectionFile: path.join(dir, 'selection.json'),
          };
        }
        return { ...result, outputs: buildOutputs(result), exitCode: 1 };
      }
      if (outputDir) {
        const dir = path.resolve(outputDir);
        changedFilesFile = path.join(dir, 'changed-files.txt');
        writeFile(changedFilesFile, `${changedFiles.join('\n')}${changedFiles.length ? '\n' : ''}`);
      } else {
        changedFilesFile = path.join(
          fs.mkdtempSync(path.join(resolvedRoot, '.artifacts-on-demand-e2e-')),
          'changed-files.txt'
        );
        writeFile(changedFilesFile, `${changedFiles.join('\n')}${changedFiles.length ? '\n' : ''}`);
      }
    }
    if (parsedSelector.mode === 'explicit' && !outputDir) {
      changedFilesFile = '';
    }
    const run = runSelector({
      selectorCli: selectorCliPath,
      manifest: manifestPath,
      root: resolvedRoot,
      selector: parsedSelector,
      changedFilesFile,
    });
    if (run.error) {
      selection = {
        schemaVersion: 1,
        command: parsedSelector.mode,
        status: 'rejected',
        reason: 'selector-error',
        message: 'Selector CLI could not be started.',
        suites: [],
      };
    } else {
      try {
        selection = JSON.parse(run.stdout);
      } catch {
        selection = {
          schemaVersion: 1,
          command: parsedSelector.mode,
          status: 'rejected',
          reason: 'selector-error',
          message: (run.stderr || 'Selector CLI returned invalid JSON.').trim(),
          suites: [],
        };
      }
      if (run.status === 2 && selection?.status !== 'rejected') {
        selection = {
          schemaVersion: 1,
          command: parsedSelector.mode,
          status: 'rejected',
          reason: 'selector-usage-error',
          message: (run.stderr || 'Selector CLI rejected the input.').trim(),
          suites: [],
        };
      }
    }
  }

  const outcome = parsedSelector.ok
    ? outcomeFor({ selectorMode: parsedSelector.mode, selection })
    : { kind: 'rejected', reason: selection.reason, message: selection.message };

  const result = {
    context: {
      schemaVersion: CONTEXT_SCHEMA_VERSION,
      ok: true,
      repository: target.repository,
      target: {
        kind: target.targetKind,
        prNumber: target.prNumber,
        headSha: target.headSha,
        headRef: target.headRef,
        targetRef: target.headRefFull,
        baseRef: target.baseRef,
        baseSha: target.baseSha,
        sameRepo: true,
      },
      selectorInput: rawSelector,
      selectorMode: parsedSelector.ok ? parsedSelector.mode : 'rejected',
      outcome,
    },
    target,
    selector: parsedSelector.ok ? parsedSelector : null,
    selection,
    changedFiles,
  };

  if (outputDir) {
    const dir = path.resolve(outputDir);
    writeFile(path.join(dir, 'context.json'), `${JSON.stringify(result.context, null, 2)}\n`);
    writeFile(path.join(dir, 'selection.json'), `${JSON.stringify(selection, null, 2)}\n`);
    writeFile(path.join(dir, 'selection.md'), formatSelectionText(selection));
    writeFile(path.join(dir, 'outcome.json'), `${JSON.stringify(outcome, null, 2)}\n`);
    if (!changedFilesFile || !fs.existsSync(changedFilesFile)) {
      changedFilesFile = path.join(dir, 'changed-files.txt');
      writeFile(changedFilesFile, `${changedFiles.join('\n')}${changedFiles.length ? '\n' : ''}`);
    }
    result.files = {
      contextFile: path.join(dir, 'context.json'),
      selectionFile: path.join(dir, 'selection.json'),
      selectionTextFile: path.join(dir, 'selection.md'),
      outcomeFile: path.join(dir, 'outcome.json'),
      changedFilesFile,
    };
  } else if (changedFilesFile && changedFilesFile.startsWith(resolvedRoot)) {
    // Best-effort cleanup for a no-output CLI/test call with a temporary changed-files file.
    try {
      fs.rmSync(path.dirname(changedFilesFile), { recursive: true, force: true });
    } catch {
      // Ignore temp cleanup failures.
    }
  }

  return {
    ...result,
    outputs: buildOutputs(result),
    exitCode: 0,
  };
}

export function renderContextSummary(result) {
  const lines = ['## On-demand E2E resolution', ''];
  if (!result?.context?.ok) {
    lines.push(`- Result: **rejected** (\`${result?.context?.reason || 'rejected'}\`)`);
    if (result?.context?.message) lines.push(`- Reason: ${result.context.message}`);
    return `${lines.join('\n')}\n`;
  }
  const target = result.target || {};
  const selection = result.selection || {};
  const selectorMode = result.selector?.mode || 'invalid';
  lines.push(
    `- Target: \`${target.targetKind === 'pr' ? `PR #${target.prNumber}` : target.headRef}\``
  );
  lines.push(
    `- Commit: \`${target.headSha || 'unknown'}\` (base \`${target.baseRef || 'unknown'}\` @ \`${target.baseSha || 'unknown'}\`)`
  );
  lines.push(`- Selector input: \`${selectorMode}\``);
  lines.push(
    `- Selection: \`${selection.status || 'unknown'}\`${selection.reason ? ` (${selection.reason})` : ''}`
  );
  if (selection.message) lines.push(`- Message: ${selection.message}`);
  if (selection.suites?.length) {
    for (const entry of selection.suites) {
      const label = entry.platform ? `${entry.suite}/${entry.platform}` : entry.suite;
      lines.push(`- ${label}: ${entry.selectors.join(', ')}`);
    }
  }
  if (selection.candidates?.length) {
    lines.push('- Candidates (not executed):');
    for (const entry of selection.candidates) {
      const label = entry.platform ? `${entry.suite}/${entry.platform}` : entry.suite;
      lines.push(`  - ${label}: ${entry.selectors.join(', ')}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

function parseCliArgs(argv) {
  const options = {
    command: null,
    repo: null,
    pr: '',
    ref: '',
    selector: '',
    defaultBranch: 'develop',
    token: '',
    root: process.cwd(),
    manifest: 'scripts/testing/e2e-manifest.json',
    deviceCloudManifest: 'scripts/ci/device-cloud-manifest.json',
    selectorCli: 'org-shared/scripts/testing/e2e-select.mjs',
    outputDir: null,
    githubOutput: null,
    githubStepSummary: null,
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
    } else if (arg === '--ref') {
      options.ref = argv[++index] ?? '';
    } else if (arg === '--selector') {
      options.selector = argv[++index] ?? '';
    } else if (arg === '--default-branch') {
      options.defaultBranch = argv[++index] ?? 'develop';
    } else if (arg === '--token') {
      options.token = argv[++index] ?? '';
    } else if (arg === '--root') {
      options.root = argv[++index] ?? process.cwd();
    } else if (arg === '--manifest') {
      options.manifest = argv[++index] ?? '';
    } else if (arg === '--device-cloud-manifest') {
      options.deviceCloudManifest = argv[++index] ?? '';
    } else if (arg === '--selector-cli') {
      options.selectorCli = argv[++index] ?? '';
    } else if (arg === '--output-dir') {
      options.outputDir = argv[++index] ?? null;
    } else if (arg === '--github-output') {
      options.githubOutput = argv[++index] ?? null;
    } else if (arg === '--github-step-summary') {
      options.githubStepSummary = argv[++index] ?? null;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return options;
}

export const USAGE = `Usage:
  node scripts/ci/on-demand-e2e-context.mjs resolve [options]

Resolves a same-repo PR number or same-repo branch ref via the GitHub API and runs the
plan 08a selector CLI against scripts/testing/e2e-manifest.json. It never reads provider
credentials.

Options:
  --repo <owner/repo>             GitHub repository (required)
  --pr <number>                   Same-repo pull request number (or --ref)
  --ref <branch>                  Same-repo branch name (or --pr)
  --selector <plan|auto|explicit> Narrow selector input (default: plan)
  --default-branch <branch>       Default branch for ref comparisons (default: develop)
  --token <token>                 GitHub API token (required)
  --root <dir>                    Repository root (default cwd)
  --manifest <file>               Selector manifest path
  --selector-cli <file>           org-shared selector CLI path
  --output-dir <dir>              Write context.json, selection.json, outcome.json
  --github-output <file>          Append GitHub Actions step outputs
  --github-step-summary <file>    Append a concise resolution summary
  --help                          Show this help
`;

export async function runCli(argv = process.argv.slice(2)) {
  const options = parseCliArgs(argv);
  if (options.help) return { exitCode: 0, output: USAGE };
  if (options.command !== 'resolve') {
    throw new Error('Command must be "resolve". Run --help for usage.');
  }
  if (!options.repo) throw new Error('--repo <owner/repo> is required.');
  if (!options.outputDir) throw new Error('--output-dir <dir> is required.');
  const result = await resolveOnDemandE2EContext({
    repo: options.repo,
    pr: options.pr,
    ref: options.ref,
    selector: options.selector,
    defaultBranch: options.defaultBranch,
    token: options.token || process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '',
    root: options.root,
    manifest: options.manifest,
    selectorCli: options.selectorCli,
    outputDir: options.outputDir,
  });
  appendOutputs(options.githubOutput, result.outputs);
  appendSummary(options.githubStepSummary, renderContextSummary(result));
  return {
    exitCode: result.exitCode,
    output: `${JSON.stringify({ outputs: result.outputs, context: result.context }, null, 2)}\n`,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  try {
    const result = await runCli(process.argv.slice(2));
    if (result.output) process.stdout.write(result.output);
    process.exitCode = result.exitCode;
  } catch (error) {
    process.stderr.write(`on-demand-e2e-context: ${error?.message || 'unexpected error'}\n`);
    process.exitCode = 2;
  }
}
