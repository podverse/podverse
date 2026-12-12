/**
 * Each submodule path must be listed in the root .prettierignore, and must not be
 * listed in .gitignore. Prettier reads only those two ignore files.
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const modulesFile = path.join(ROOT, '.gitmodules');

if (!fs.existsSync(modulesFile)) {
  console.log('Submodule prettier ignore: no .gitmodules');
  process.exit(0);
}

const paths = [];
for (const line of fs.readFileSync(modulesFile, 'utf8').split('\n')) {
  const match = line.match(/^\s*path\s*=\s*(\S+)\s*$/);
  if (match) {
    paths.push(match[1].replace(/\/$/, ''));
  }
}

const prettierIgnore = fs.existsSync(path.join(ROOT, '.prettierignore'))
  ? fs.readFileSync(path.join(ROOT, '.prettierignore'), 'utf8').split('\n')
  : [];
const gitIgnore = fs.existsSync(path.join(ROOT, '.gitignore'))
  ? fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8').split('\n')
  : [];

const problems = [];

for (const submodulePath of paths) {
  const ignoredByPrettier = prettierIgnore.some((line) => {
    const trimmed = line.trim();
    return (
      trimmed === submodulePath ||
      trimmed === `${submodulePath}/` ||
      trimmed.startsWith(`${submodulePath}/`)
    );
  });
  if (!ignoredByPrettier) {
    problems.push(`${submodulePath} is missing from .prettierignore`);
  }
  const gitIgnored = gitIgnore.some((line) => {
    const trimmed = line.trim();
    return (
      trimmed === submodulePath ||
      trimmed === `${submodulePath}/` ||
      trimmed === `${submodulePath}/**`
    );
  });
  if (gitIgnored) {
    problems.push(`${submodulePath} is listed in .gitignore`);
  }
}

if (problems.length > 0) {
  console.error('Submodule prettier ignore:');
  for (const problem of problems) {
    console.error(`  ${problem}`);
  }
  process.exit(1);
}

console.log(`Submodule prettier ignore: ${paths.join(', ') || 'none'}`);
