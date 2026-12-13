import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'require-release-scratchpad-fragment.sh'
);

function run(branch, files, root) {
  try {
    execFileSync('bash', [script, '--branch', branch, '--root', root, '--files', '-'], {
      input: files.join('\n'),
      encoding: 'utf8',
    });
    return 0;
  } catch (error) {
    return error.status ?? 1;
  }
}

test('a guidance-only change passes', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'scratchpad-'));
  const code = run(
    'feature/example',
    ['.cursor/rules/example.mdc', 'scripts/publish/example.sh'],
    root
  );
  if (code !== 0) throw new Error(`expected 0, got ${code}`);
});

test('a shipped path with no fragment fails', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'scratchpad-'));
  const code = run('feature/example', ['apps/api/src/index.ts'], root);
  if (code !== 1) throw new Error(`expected 1, got ${code}`);
});

test('a test-only change passes', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'scratchpad-'));
  const code = run(
    'feature/example',
    ['apps/api/src/index.test.ts', 'apps/web/e2e/home.spec.ts'],
    root
  );
  if (code !== 0) throw new Error(`expected 0, got ${code}`);
});

test('a fragment that says there is no shipped change passes', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'scratchpad-'));
  const dir = path.join(root, 'release-notes/scratchpad');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'feature-example.md'), 'No shipped change.\n');
  const code = run(
    'feature/example',
    ['infra/k8s/base/app.yaml', 'packages/helpers/src/index.ts'],
    root
  );
  if (code !== 0) throw new Error(`expected 0, got ${code}`);
});

test('a protected branch passes', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'scratchpad-'));
  const code = run('develop', ['apps/api/src/index.ts'], root);
  if (code !== 0) throw new Error(`expected 0, got ${code}`);
});
