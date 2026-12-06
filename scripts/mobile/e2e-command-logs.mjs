/**
 * Discover Maestro command logs for a slot directory.
 *
 * Two layouts:
 * - Legacy (flat): commands-(Flow Title).json
 * - Maestro 2.12+: <timestamp>/<Flow Title>/commands.json
 */

import fs from 'fs';
import path from 'path';

/**
 * @param {string} basename
 * @returns {boolean}
 */
export function isCommandLogBasename(basename) {
  if (basename === 'commands.json') {
    return true;
  }
  return basename.startsWith('commands-') && basename.endsWith('.json');
}

/**
 * Title for a command log relative to the slot root, or null when the path is not a recognized layout.
 * @param {string} rel Posix-style relative path under the slot
 * @returns {string | null}
 */
export function titleFromCommandLogRel(rel) {
  const normalized = rel.split(path.sep).join('/');
  const basename = path.posix.basename(normalized);
  const legacy = /^commands-\((.+)\)\.json$/.exec(basename);
  if (legacy !== null) {
    return legacy[1];
  }
  if (basename === 'commands.json') {
    const parent = path.posix.dirname(normalized);
    if (parent === '.' || parent === '') {
      return null;
    }
    return path.posix.basename(parent);
  }
  return null;
}

/**
 * Walk a slot tree (skips the generated `flows/` directory) and list recognized command logs.
 * @param {string} slotDir
 * @returns {Array<{ abs: string, rel: string, title: string, mtimeMs: number }>}
 */
export function listCommandLogs(slotDir) {
  /** @type {Array<{ abs: string, rel: string, title: string, mtimeMs: number }>} */
  const out = [];

  function walk(dir, baseRel) {
    if (!fs.existsSync(dir)) {
      return;
    }
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'flows') {
        continue;
      }
      const abs = path.join(dir, entry.name);
      const rel = baseRel === '' ? entry.name : `${baseRel}/${entry.name}`;
      if (entry.isDirectory()) {
        walk(abs, rel);
        continue;
      }
      if (!isCommandLogBasename(entry.name)) {
        continue;
      }
      const title = titleFromCommandLogRel(rel);
      if (title === null) {
        continue;
      }
      out.push({
        abs,
        rel: rel.split(path.sep).join('/'),
        title,
        mtimeMs: fs.statSync(abs).mtimeMs,
      });
    }
  }

  walk(slotDir, '');
  return out;
}

/**
 * True when the slot has Maestro artifacts but none of the known command-log layouts.
 * Used so a 0-flow hub can say the logs were not recognized instead of "nothing ran."
 * @param {string} slotDir
 * @returns {boolean}
 */
export function slotHasUnrecognizedMaestroOutput(slotDir) {
  if (!fs.existsSync(slotDir)) {
    return false;
  }
  if (listCommandLogs(slotDir).length > 0) {
    return false;
  }
  if (fs.existsSync(path.join(slotDir, 'maestro.html'))) {
    return true;
  }

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'flows') {
        continue;
      }
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (
          entry.name === 'screenshots' ||
          entry.name === 'takeScreenshot' ||
          entry.name === 'screen-hierarchy'
        ) {
          return true;
        }
        if (walk(abs)) {
          return true;
        }
        continue;
      }
      if (entry.name === 'commands.json' || entry.name.startsWith('commands-')) {
        return true;
      }
      if (entry.name === 'manifest.json' || entry.name.endsWith('.log')) {
        return true;
      }
    }
    return false;
  }

  return walk(slotDir);
}
