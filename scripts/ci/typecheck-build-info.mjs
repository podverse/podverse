/**
 * `tsc --noEmit` on an incremental project replays the semantic errors stored in
 * `tsconfig.tsbuildinfo` without checking those files again. A build info written
 * by another compiler or an older dependency can keep errors the source no
 * longer has. Deleting a build info that stores errors costs one full check and
 * only happens when the last check failed.
 */

import fs from 'node:fs';
import path from 'node:path';

/** True when a parsed build info stores at least one semantic error. */
export function buildInfoStoresErrors(buildInfo) {
  const diagnostics = buildInfo?.semanticDiagnosticsPerFile;
  if (!Array.isArray(diagnostics)) {
    return false;
  }
  return diagnostics.some(
    (entry) => Array.isArray(entry) && Array.isArray(entry[1]) && entry[1].length > 0
  );
}

/**
 * Delete each `apps/<app>/tsconfig.tsbuildinfo` that stores errors or is not JSON.
 * Package build info stays: `build:packages` owns it. Returns the deleted paths,
 * relative to `repoRoot`.
 */
export function removeAppBuildInfoWithErrors(repoRoot) {
  const appsDir = path.join(repoRoot, 'apps');
  let entries;
  try {
    entries = fs.readdirSync(appsDir, { withFileTypes: true });
  } catch {
    return [];
  }
  const removed = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }
    const buildInfoPath = path.join(appsDir, entry.name, 'tsconfig.tsbuildinfo');
    let text;
    try {
      text = fs.readFileSync(buildInfoPath, 'utf8');
    } catch {
      continue;
    }
    let stale;
    try {
      stale = buildInfoStoresErrors(JSON.parse(text));
    } catch {
      stale = true;
    }
    if (stale) {
      fs.rmSync(buildInfoPath, { force: true });
      removed.push(path.relative(repoRoot, buildInfoPath));
    }
  }
  return removed;
}
