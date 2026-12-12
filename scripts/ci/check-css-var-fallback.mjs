/**
 * Fails when a stylesheet or source file passes a second argument to CSS var().
 * A second argument hides a missing custom property.
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SKIP = new Set([
  'node_modules',
  'dist',
  '.next',
  '.git',
  'org-shared',
  'coverage',
  '.turbo',
  'build',
  '.expo',
  'android',
  'ios',
]);
const EXT = new Set(['.scss', '.css', '.sass', '.ts', '.tsx', '.js', '.jsx', '.mjs']);
const FALLBACK = /var\(\s*--[^,)]+,/;

const hits = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') && entry.name !== '.storybook') {
      continue;
    }
    if (SKIP.has(entry.name)) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (!EXT.has(path.extname(entry.name))) {
      continue;
    }
    let text;
    try {
      text = fs.readFileSync(full, 'utf8');
    } catch (error) {
      if (error && error.code === 'ENOENT') {
        continue;
      }
      throw error;
    }
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i += 1) {
      if (FALLBACK.test(lines[i])) {
        hits.push(`${path.relative(ROOT, full)}:${i + 1}`);
      }
    }
  }
}

walk(ROOT);

if (hits.length > 0) {
  console.error('CSS var() fallbacks:');
  for (const hit of hits) {
    console.error(`  ${hit}`);
  }
  process.exit(1);
}

console.log('CSS var() fallbacks: none');
