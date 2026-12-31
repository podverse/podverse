import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matchesGlob } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const configPath = fileURLToPath(new URL('../../apps/web/nodemon.json', import.meta.url));
const config = JSON.parse(readFileSync(configPath, 'utf8'));

const isIgnored = (relativePath) => {
  const patterns = Array.isArray(config.ignore) ? config.ignore : [];
  return patterns.some((pattern) => matchesGlob(relativePath, pattern));
};

test('apps/web nodemon ignores generated i18n/compiled and build outputs', () => {
  for (const generated of [
    'i18n/compiled/en-US.json',
    'i18n/compiled/ja.json',
    '.next/server/app/page.js',
    '.next/cache/webpack/pack.json',
    'node_modules/nodemon/package.json',
  ]) {
    assert.equal(isIgnored(generated), true, `${generated} should be ignored by nodemon`);
  }
});

test('apps/web nodemon still watches authored source files', () => {
  for (const source of [
    'src/i18n/request.ts',
    'src/config/publicClientConfig.ts',
    'package.json',
  ]) {
    assert.equal(isIgnored(source), false, `${source} should remain watched by nodemon`);
  }
});
