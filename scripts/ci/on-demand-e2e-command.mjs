#!/usr/bin/env node
// Legacy parser and authorization helper from plan 08a for the retired /e2e PR-comment trigger.
// The 2026-12-25 operator decision uses manual workflow_dispatch only; plan 08b does not invoke
// this helper. Kept for historical unit coverage until a later cleanup decides to remove it.
// Never executes comment text.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const MAX_COMMENT_LENGTH = 500;
export const MAX_TOKENS = 16;
export const ALLOWED_REPO_PERMISSIONS = ['admin', 'maintain', 'write'];
export const MOBILE_PLATFORMS = ['ios', 'android'];

const FLOW_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SPEC_PATH_PATTERN =
  /^apps\/(web|management-web)\/e2e\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.spec\.ts$/;
const SUITE_BY_TOKEN = {
  web: 'web',
  'management-web': 'management-web',
};

function rejected(reason, message) {
  return { ok: false, reason, message };
}

function hasControlCharacter(text) {
  for (const char of text) {
    const code = char.codePointAt(0);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

function validateSpecPath(suite, spec) {
  if (!SPEC_PATH_PATTERN.test(spec) || spec.includes('//')) {
    return `Spec selector must be a repo-relative ${suite} e2e .spec.ts path: ${spec}`;
  }
  if (spec.split('/').some((segment) => segment === '.' || segment === '..')) {
    return `Spec selector must stay under its e2e directory: ${spec}`;
  }
  const expectedRoot = `apps/${suite}/e2e/`;
  if (!spec.startsWith(expectedRoot)) {
    return `Spec selector must be under ${expectedRoot}: ${spec}`;
  }
  return null;
}

export function parseOnDemandE2EComment(rawComment) {
  if (typeof rawComment !== 'string') {
    return rejected('invalid-input', 'Comment body must be a string.');
  }
  const trimmed = rawComment.trim();
  if (trimmed.length === 0) return rejected('empty', 'Comment is empty.');
  if (trimmed.length > MAX_COMMENT_LENGTH) {
    return rejected('too-long', `Comment exceeds ${MAX_COMMENT_LENGTH} characters.`);
  }
  if (hasControlCharacter(trimmed)) {
    return rejected('unsafe-characters', 'Comment must be one line with no control characters.');
  }
  const tokens = trimmed.split(/ +/);
  if (tokens[0] !== '/e2e') {
    return rejected('not-e2e', 'Comment is not an /e2e command.');
  }
  const args = tokens.slice(1);
  if (args.length === 0) {
    return rejected(
      'missing-command',
      'Use /e2e plan, /e2e auto, or /e2e web|management-web|mobile <narrow selector>.'
    );
  }
  if (tokens.length > MAX_TOKENS) {
    return rejected('too-many-tokens', `Command exceeds ${MAX_TOKENS} tokens.`);
  }

  if (args[0] === 'plan' || args[0] === 'auto') {
    if (args.length !== 1) {
      return rejected('unexpected-arguments', `/${args[0]} does not accept extra arguments.`);
    }
    return {
      ok: true,
      command: args[0],
      explicit: null,
      explicitTokens: null,
    };
  }

  if (args[0] === 'web' || args[0] === 'management-web') {
    const suite = SUITE_BY_TOKEN[args[0]];
    const selectors = args.slice(1);
    if (selectors.length === 0) {
      return rejected('missing-selector', `Suite ${suite} needs at least one spec path.`);
    }
    for (const selector of selectors) {
      const error = validateSpecPath(suite, selector);
      if (error) return rejected('invalid-selector', error);
    }
    const uniqueSelectors = [...new Set(selectors)];
    return {
      ok: true,
      command: 'explicit',
      explicit: { suite, platform: null, selectors: uniqueSelectors },
      explicitTokens: [args[0], ...uniqueSelectors],
    };
  }

  if (args[0] === 'mobile') {
    const platform = args[1];
    if (!platform || !MOBILE_PLATFORMS.includes(platform)) {
      return rejected(
        'invalid-platform',
        `Mobile selector needs a platform (${MOBILE_PLATFORMS.join(', ')}).`
      );
    }
    const flows = args.slice(2);
    if (flows.length === 0) {
      return rejected('missing-selector', 'Mobile selector needs at least one flow id.');
    }
    for (const flow of flows) {
      if (!FLOW_ID_PATTERN.test(flow)) {
        return rejected('invalid-selector', `Invalid mobile flow id: ${flow}`);
      }
    }
    const uniqueFlows = [...new Set(flows)];
    return {
      ok: true,
      command: 'explicit',
      explicit: { suite: 'mobile', platform, selectors: uniqueFlows },
      explicitTokens: ['mobile', platform, ...uniqueFlows],
    };
  }

  return rejected(
    'unknown-command',
    'Only /e2e plan, /e2e auto, or a narrow explicit web|management-web|mobile selector is allowed.'
  );
}

export function authorizeOnDemandE2E({ sameRepo, orgTeamActive, permission } = {}) {
  if (sameRepo !== true) {
    return {
      allowed: false,
      reason: 'fork-pr',
      message: 'On-demand /e2e runs require a same-repo PR branch.',
    };
  }
  if (orgTeamActive !== true) {
    return {
      allowed: false,
      reason: 'org-team-membership',
      message: 'Actor must be an active member of the configured Podverse org team or role.',
    };
  }
  if (!ALLOWED_REPO_PERMISSIONS.includes(permission)) {
    return {
      allowed: false,
      reason: 'repo-permission',
      message: `Actor repo permission must be ${ALLOWED_REPO_PERMISSIONS.join(', ')}.`,
    };
  }
  return {
    allowed: true,
    reason: 'authorized',
    message: 'Actor is an authorized Podverse org member with repo write access.',
  };
}

export function evaluateOnDemandE2EInvocation({
  commentBody,
  sameRepo,
  orgTeamActive,
  permission,
} = {}) {
  const parsed = parseOnDemandE2EComment(commentBody);
  if (!parsed.ok) {
    return { run: false, stage: 'parse', parsed, auth: null };
  }
  const auth = authorizeOnDemandE2E({ sameRepo, orgTeamActive, permission });
  if (!auth.allowed) {
    return { run: false, stage: 'authorize', parsed, auth };
  }
  return { run: true, stage: 'allowed', parsed, auth };
}

export function helpText() {
  return [
    'Usage: node scripts/ci/on-demand-e2e-command.mjs <parse|authorize|help> [options]',
    '',
    'Commands:',
    '  parse --comment <text> | --comment-file <path>',
    '  authorize --same-repo <true|false> --org-team-active <true|false>',
    '            --permission <admin|maintain|write|...> [--actor <login>]',
    '  help',
    '',
    'Comment grammar (whole trimmed comment):',
    '  /e2e plan',
    '  /e2e auto',
    '  /e2e web <apps/web/e2e/*.spec.ts> [spec...]',
    '  /e2e management-web <apps/management-web/e2e/*.spec.ts> [spec...]',
    '  /e2e mobile <ios|android> <flow-id> [flow-id...]',
    '',
    'Authorization requirements (enforced server-side before checkout or secrets):',
    '  - Same-repo PR branch only; fork PRs get no provider keys or test secrets.',
    '  - Actor is an active member of the configured Podverse org team or role.',
    `  - Actor has repo permission ${ALLOWED_REPO_PERMISSIONS.join(', ')}.`,
    '  - Unauthorized comments are ignored or rejected without running jobs.',
    '  - Comment text is parsed, never executed as shell.',
    '  - /e2e plan starts no stack, allocates no device, and calls no provider.',
    '',
    'Parse and authorization are separate steps. Call parse first, then authorize before',
    'checkout or secret access. Selector caps and manifest validation run in the selector CLI.',
  ].join('\n');
}

function parseBooleanFlag(name, value) {
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new Error(`${name} must be true or false.`);
}

function readCommentSource(comment, commentFile) {
  if (comment !== null && commentFile !== null) {
    throw new Error('Pass either --comment or --comment-file, not both.');
  }
  if (comment !== null) return comment;
  if (commentFile === null) {
    throw new Error('Pass --comment <text> or --comment-file <path>.');
  }
  return commentFile === '-' ? fs.readFileSync(0, 'utf8') : fs.readFileSync(commentFile, 'utf8');
}

export function runCli(argv) {
  if (argv.length === 0 || argv.includes('--help') || argv.includes('-h')) {
    return { exitCode: 0, output: `${helpText()}\n` };
  }
  const [command, ...rest] = argv;
  if (command === 'help') {
    if (rest.length > 0) throw new Error(`Unexpected argument: ${rest[0]}`);
    return { exitCode: 0, output: `${helpText()}\n` };
  }

  if (command === 'parse') {
    let comment = null;
    let commentFile = null;
    for (let i = 0; i < rest.length; i += 1) {
      const arg = rest[i];
      if (arg === '--comment') {
        comment = rest[++i] ?? '';
      } else if (arg === '--comment-file') {
        commentFile = rest[++i] ?? '';
      } else {
        throw new Error(`Unknown argument: ${arg}`);
      }
    }
    const result = parseOnDemandE2EComment(readCommentSource(comment, commentFile));
    return {
      exitCode: result.ok ? 0 : 1,
      output: `${JSON.stringify(result, null, 2)}\n`,
    };
  }

  if (command === 'authorize') {
    let sameRepo = false;
    let orgTeamActive = false;
    let permission = null;
    let actor = null;
    for (let i = 0; i < rest.length; i += 1) {
      const arg = rest[i];
      if (arg === '--same-repo') {
        sameRepo = parseBooleanFlag('--same-repo', rest[++i] ?? '');
      } else if (arg === '--org-team-active') {
        orgTeamActive = parseBooleanFlag('--org-team-active', rest[++i] ?? '');
      } else if (arg === '--permission') {
        permission = rest[++i] ?? '';
      } else if (arg === '--actor') {
        actor = rest[++i] ?? '';
      } else {
        throw new Error(`Unknown argument: ${arg}`);
      }
    }
    const result = authorizeOnDemandE2E({ sameRepo, orgTeamActive, permission });
    const output = actor ? { ...result, actor } : result;
    return {
      exitCode: result.allowed ? 0 : 1,
      output: `${JSON.stringify(output, null, 2)}\n`,
    };
  }

  throw new Error(`Unknown command: ${command}`);
}

function isMainModule() {
  if (!process.argv[1]) return false;
  return path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
}

if (isMainModule()) {
  try {
    const { exitCode, output } = runCli(process.argv.slice(2));
    process.stdout.write(output);
    process.exitCode = exitCode;
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 2;
  }
}
