/**
 * Composite `tsc --noEmit` replays semantic diagnostics stored in
 * `tsconfig.tsbuildinfo`, and it can exit 0 while emit is still pending.
 * Either state is an unfinished check. Delete that file so the following
 * `tsc --build` type-checks the project again.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * True when a parsed tsbuildinfo must not be reused as a finished type-check.
 * Stored semantic errors are replayed by `tsc --noEmit`. A pending emit never
 * finished the check.
 */
export function typecheckCacheIsUnreliable(buildInfo) {
  if (buildInfo === null || typeof buildInfo !== 'object' || Array.isArray(buildInfo)) {
    return true;
  }
  const pending = buildInfo.affectedFilesPendingEmit;
  if (Array.isArray(pending) && pending.length > 0) {
    return true;
  }
  const diagnostics = buildInfo.semanticDiagnosticsPerFile;
  if (diagnostics === undefined) {
    return false;
  }
  if (!Array.isArray(diagnostics)) {
    return true;
  }
  return diagnostics.some(
    (entry) => Array.isArray(entry) && Array.isArray(entry[1]) && entry[1].length > 0
  );
}

/**
 * Delete `buildInfoPath` when it is missing JSON or {@link typecheckCacheIsUnreliable}.
 * Returns true when the file was removed.
 */
export function resetUnreliableTypecheckCache(buildInfoPath) {
  if (!fs.existsSync(buildInfoPath)) {
    return false;
  }
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(buildInfoPath, 'utf8'));
  } catch {
    fs.rmSync(buildInfoPath);
    return true;
  }
  if (!typecheckCacheIsUnreliable(parsed)) {
    return false;
  }
  fs.rmSync(buildInfoPath);
  return true;
}

const isDirectRun =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  const buildInfoPath = path.join(process.cwd(), 'tsconfig.tsbuildinfo');
  if (resetUnreliableTypecheckCache(buildInfoPath)) {
    console.log('Removed unreliable type-check cache tsconfig.tsbuildinfo');
  }
}
