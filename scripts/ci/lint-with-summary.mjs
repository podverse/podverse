/**
 * Runs i18n compile, workspace type-check, mobile type-check, workspace lint,
 * mobile lint, repo-root script lint, and prettier; streams output and prints a
 * summary of errors/warnings at the end. When Prettier fails, prints a unified
 * diff for each failed file so you can see what would change.
 *
 * Before type-check, every package named by `build:packages` is checked for a
 * build at least as new as its source. When any package build is older than its
 * source, both type-check steps are skipped, the packages are named, and the
 * run asks for `npm run build:packages`. `npm run lint:build:fix` installs any
 * missing or stale root and mobile deps, runs that build, then this script in fix
 * mode. ESLint and Prettier still run, and the run exits 1.
 *
 * An app `tsconfig.tsbuildinfo` that stores type errors is deleted before
 * type-check, so `tsc --noEmit` checks that app again instead of replaying them.
 *
 * i18n:compile runs before type-check because apps/web and apps/management-web type-check
 * import generated apps/<app>/i18n/compiled/*.json (gitignored).
 *
 * The guidance check reads always-on text and skills against the org-shared budget file.
 *
 * Usage: node scripts/ci/lint-with-summary.mjs [lint|lint:fix]
 * Default: lint (use lint:fix for fix mode)
 *
 * Mobile: `apps/mobile` is outside npm workspaces, so it is linted here via
 * root `eslint.config.mjs` (Tier D / RN override) — same as tools/scripts paths.
 * Mobile type-check runs as its own step (`type-check:mobile`) because the app
 * is not enrolled in workspace `type-check`.
 */

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { findStalePackageBuilds } from './package-build-freshness.mjs';
import { removeAppBuildInfoWithErrors } from './typecheck-build-info.mjs';

/** Non-workspace paths covered by root eslint.config.mjs (not workspace lint scripts). */
const REPO_SCRIPT_LINT_PATHS = ['tools/web', 'tools/management-web', 'scripts'];

/** Standalone mobile app (outside npm workspaces; root ESLint Tier D override). */
const MOBILE_LINT_PATHS = ['apps/mobile'];

const runWorkspacesArgs = (scriptName) => [
  'scripts/ci/run-workspaces.mjs',
  '--script',
  scriptName,
  '--all',
];

const mode = process.argv[2] === 'lint:fix' ? 'lint:fix' : 'lint';
const prettierScript = mode === 'lint:fix' ? 'prettier:write' : 'prettier:check';

const filterPrettierOutput = (output) =>
  output
    .split('\n')
    .filter((line) => !line.includes('(unchanged)'))
    .join('\n');

const eslintPathArgs = (paths) => [
  'eslint',
  ...paths,
  '--max-warnings',
  '0',
  ...(mode === 'lint:fix' ? ['--fix'] : []),
];

const guidanceScript = 'org-shared/agent-tools/guidance-inventory/check.mjs';

// /test runs the workflow from the default branch, and that checkout does not init
// submodules. The guidance check lives in org-shared, so fetch that commit here.
const ensureGuidanceScript = () => {
  if (fs.existsSync(guidanceScript)) {
    return;
  }
  console.log('Checking out org-shared for the guidance check.');
  const result = spawnSync('git', ['submodule', 'update', '--init', 'org-shared'], {
    stdio: 'inherit',
  });
  if (result.status !== 0 || !fs.existsSync(guidanceScript)) {
    console.error('The guidance check needs org-shared checked out.');
    process.exit(result.status === 0 ? 1 : (result.status ?? 1));
  }
};

const steps = [
  { name: 'guidance', cmd: 'node', args: [guidanceScript] },
  { name: 'css-var-fallback', cmd: 'node', args: ['scripts/ci/check-css-var-fallback.mjs'] },
  { name: 'prettier-submodules', cmd: 'node', args: ['scripts/ci/check-prettier-submodules.mjs'] },
  // Generated catalogs are gitignored; web/management-web type-check imports
  // apps/<app>/i18n/compiled/*.json, so compile before tsc (local + CI).
  { name: 'i18n:compile', cmd: 'npm', args: ['run', 'i18n:compile'] },
  {
    name: 'type-check',
    cmd: 'node',
    args: runWorkspacesArgs('type-check'),
    skipWhenPackagesStale: true,
  },
  {
    name: 'type-check:mobile',
    cmd: 'npm',
    args: ['run', 'type-check:mobile'],
    skipWhenPackagesStale: true,
  },
  { name: 'lint', cmd: 'node', args: runWorkspacesArgs(mode) },
  { name: 'lint:mobile', cmd: 'npx', args: eslintPathArgs(MOBILE_LINT_PATHS) },
  { name: 'lint:repo-scripts', cmd: 'npx', args: eslintPathArgs(REPO_SCRIPT_LINT_PATHS) },
  {
    name: 'prettier',
    cmd: 'npm',
    args: ['run', prettierScript],
    outputFilter: filterPrettierOutput,
  },
];

const runStep = (step) =>
  new Promise((resolve) => {
    const chunks = [];
    const capture = (data) => {
      const s = data.toString();
      const filtered = step.outputFilter ? step.outputFilter(s) : s;
      if (!filtered) {
        return;
      }
      chunks.push(filtered);
      process.stdout.write(filtered);
    };
    // PATH binaries (`npm`, `node`, `npx`). Arguments stay unexpanded.
    const child = spawn(step.cmd, step.args, {
      stdio: ['inherit', 'pipe', 'pipe'],
    });
    child.stdout.on('data', capture);
    child.stderr.on('data', capture);
    child.on('close', (code) => {
      resolve({ step: step.name, code, output: chunks.join('') });
    });
  });

function parsePrettierFailedFiles(prettierOutput) {
  const files = [];
  for (const line of prettierOutput.split('\n')) {
    const m = line.match(/^\[warn\]\s+(.+)$/);
    if (!m) continue;
    const candidate = m[1].trim();
    if (candidate.startsWith('Code style issues found') || candidate.startsWith('Run Prettier'))
      continue;
    files.push(candidate);
  }
  return files;
}

function getPrettierDiff(filePath) {
  const cwd = process.cwd();
  const absolutePath = path.isAbsolute(filePath) ? filePath : path.join(cwd, filePath);
  if (!fs.existsSync(absolutePath)) return null;
  const current = fs.readFileSync(absolutePath, 'utf8');
  const prettierResult = spawnSync('npx', ['prettier', '--stdin-filepath', filePath], {
    input: current,
    encoding: 'utf8',
    cwd,
  });
  const formatted = prettierResult.stdout;
  if (formatted === current) return null;
  const tmpDir = os.tmpdir();
  const base = path.basename(filePath);
  const currentTmp = path.join(tmpDir, `prettier-current-${base}`);
  const formattedTmp = path.join(tmpDir, `prettier-formatted-${base}`);
  try {
    fs.writeFileSync(currentTmp, current, 'utf8');
    fs.writeFileSync(formattedTmp, formatted, 'utf8');
    const diffResult = spawnSync('diff', ['-u', currentTmp, formattedTmp], {
      encoding: 'utf8',
      maxBuffer: 2 * 1024 * 1024,
    });
    let out = diffResult.stdout || '';
    if (out && !out.endsWith('\n')) out += '\n';
    return out
      .replace(`--- ${currentTmp}\n`, `--- ${filePath}\n`)
      .replace(`+++ ${formattedTmp}\n`, `+++ ${filePath}\n`);
  } finally {
    try {
      fs.unlinkSync(currentTmp);
      fs.unlinkSync(formattedTmp);
    } catch {
      // ignore
    }
  }
}

function summarize(output) {
  const summary = { tsErrors: 0, eslintErrors: 0, eslintWarnings: 0, prettierFiles: 0 };

  // TypeScript: "src/file.ts(10,5): error TS2..."
  const tsErrorMatches = output.match(/error\s+TS\d+/g);
  if (tsErrorMatches) summary.tsErrors += tsErrorMatches.length;

  // ESLint: "✖ N problems (E errors, W warnings)" or "N problems (E errors, W warnings)"
  const problemBlocks = output.matchAll(
    /(\d+)\s+problems?\s*\((\d+)\s+errors?,\s*(\d+)\s+warnings?\)/gi
  );
  for (const m of problemBlocks) {
    summary.eslintErrors += Number(m[2]);
    summary.eslintWarnings += Number(m[3]);
  }

  // Prettier: "Code style issues found in 5 files."
  const prettierMatch = output.match(/Code style issues found in (\d+) files?/i);
  if (prettierMatch) summary.prettierFiles = Number(prettierMatch[1]);

  return summary;
}

/** Output before run-workspaces.mjs reprints failed workspaces' tails, so nothing counts twice. */
const withoutWorkspaceSummaryTail = (output) => {
  const index = output.search(/^=== .+ summary ===$/m);
  return index === -1 ? output : output.slice(0, index);
};

const packageBuildReport = findStalePackageBuilds({ repoRoot: process.cwd() });
const packagesStale = packageBuildReport.warning === null && packageBuildReport.stale.length > 0;

if (packageBuildReport.warning !== null) {
  console.log(packageBuildReport.warning);
} else if (packagesStale) {
  console.log('--- Package builds are out of date ---');
  console.log("Type-check reads each package's dist/. These builds are older than their source:");
  for (const pkg of packageBuildReport.stale) {
    console.log(`  - ${pkg.dir} (${pkg.name}): ${pkg.reason}`);
  }
  console.log('Run `npm run build:packages`, then lint again. Type-check is skipped this run.');
}

ensureGuidanceScript();

for (const removed of removeAppBuildInfoWithErrors(process.cwd())) {
  console.log(`Removed ${removed}; it stored type errors from an earlier check.`);
}

const results = [];
for (const step of steps) {
  if (packagesStale && step.skipWhenPackagesStale === true) {
    results.push({ step: step.name, code: null, skipped: true, output: '' });
    continue;
  }
  const result = await runStep(step);
  results.push(result);
}

const resultByName = (name) => results.find((r) => r.step === name);

const allOutput = results.map((r) => withoutWorkspaceSummaryTail(r.output)).join('');
const summary = summarize(allOutput);
const i18nCompileFailed = resultByName('i18n:compile')?.code !== 0;
const typeCheckStepFailed = (name) => {
  const result = resultByName(name);
  return result?.skipped === true || result?.code !== 0;
};
const typeCheckFailed =
  typeCheckStepFailed('type-check') || typeCheckStepFailed('type-check:mobile');
const typeCheckSkipped =
  resultByName('type-check')?.skipped === true ||
  resultByName('type-check:mobile')?.skipped === true;
let typeCheckStatus = 'passed';
if (typeCheckSkipped) {
  typeCheckStatus = 'skipped';
} else if (typeCheckFailed) {
  typeCheckStatus = 'failed';
}
let packagesStatus = 'up to date';
if (packageBuildReport.warning !== null) {
  packagesStatus = 'not checked (tsc --build --dry failed)';
} else if (packageBuildReport.stale.length > 0) {
  const dirs = packageBuildReport.stale.map((pkg) => pkg.dir).join(', ');
  packagesStatus = `out of date (${dirs}) — run npm run build:packages`;
}
const workspaceLintFailed = resultByName('lint')?.code !== 0;
const mobileLintFailed = resultByName('lint:mobile')?.code !== 0;
const repoScriptsLintFailed = resultByName('lint:repo-scripts')?.code !== 0;
const prettierFailed = resultByName('prettier')?.code !== 0;
const guidanceFailed = resultByName('guidance')?.code !== 0;
const cssVarFailed = resultByName('css-var-fallback')?.code !== 0;
const prettierSubmodulesFailed = resultByName('prettier-submodules')?.code !== 0;
const lintFailed = workspaceLintFailed || mobileLintFailed || repoScriptsLintFailed;

console.log('\n--- Lint summary ---');
console.log(`i18n:compile: ${i18nCompileFailed ? 'failed' : 'passed'}`);
console.log(`Packages:   ${packagesStatus}`);
console.log(
  `Type-check: ${typeCheckStatus}${summary.tsErrors ? ` (${summary.tsErrors} TS error(s))` : ''}`
);
console.log(
  `Lint:      ${lintFailed ? 'failed' : 'passed'}${summary.eslintErrors || summary.eslintWarnings ? ` (${summary.eslintErrors} error(s), ${summary.eslintWarnings} warning(s))` : ''}`
);
console.log(
  `Prettier:  ${prettierFailed ? 'failed' : 'passed'}${summary.prettierFiles ? ` (${summary.prettierFiles} file(s) with issues)` : ''}`
);
console.log(`Guidance:  ${guidanceFailed ? 'failed' : 'passed'}`);
console.log(`CSS var(): ${cssVarFailed ? 'failed' : 'passed'}`);
console.log(`Submodules: ${prettierSubmodulesFailed ? 'failed' : 'passed'}`);

if (prettierFailed && summary.prettierFiles > 0) {
  const prettierOutput = resultByName('prettier')?.output ?? '';
  const failedFiles = parsePrettierFailedFiles(prettierOutput);
  if (failedFiles.length > 0) {
    console.log('\n--- Prettier (what would change) ---');
    for (const file of failedFiles) {
      const diff = getPrettierDiff(file);
      if (diff) {
        console.log(`\n${file}:`);
        console.log(diff);
      }
    }
  }
}

const anyFailed =
  guidanceFailed ||
  i18nCompileFailed ||
  typeCheckFailed ||
  lintFailed ||
  prettierFailed ||
  cssVarFailed ||
  prettierSubmodulesFailed;
process.exit(anyFailed ? 1 : 0);
